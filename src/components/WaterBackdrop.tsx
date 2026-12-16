import { useEffect, useRef } from 'react';

export type PondTheme = 'night' | 'day' | 'rose';
type KoiKey = 'kohaku' | 'gold' | 'sanke' | 'pink' | 'sky' | 'tancho' | 'platinum';

interface KoiInstance {
  x: number;
  y: number;
  angle: number;
  speed: number;
  length: number;
  spriteKey: KoiKey;
  phase: number;
  curve: number; // gentle constant arc, no erratic wobbling
  depth: number; // 0.0 = right at surface, 1.0 = deep underwater
  surfaceHero: boolean; // true = weaves across hero headline only
}

interface Ripple {
  x: number;
  y: number;
  birth: number;
  strength: number;
}

interface TrailNode {
  x: number;
  y: number;
  birth: number;
  nx: number;
  ny: number;
}

interface LoosePetal {
  x: number;
  y: number;
  rot: number;
  vx: number;
  vy: number;
  vr: number;
  scale: number;
}

interface PadOffset {
  ox: number;
  oy: number;
  vx: number;
  vy: number;
}

const LILY_PLACEMENTS = [
  { x: 0.04, y: 0.20, size: 118, rot: 0.3, type: 'lotus' as const },
  { x: 0.07, y: 0.74, size: 155, rot: -0.5, type: 'lily' as const },
  { x: 0.29, y: 0.88, size: 135, rot: 1.1, type: 'lily' as const },
  { x: 0.87, y: 0.65, size: 155, rot: -0.2, type: 'lotus' as const },
  { x: 0.80, y: 0.56, size: 125, rot: 1.8, type: 'lily' as const },
  { x: 0.96, y: 0.36, size: 128, rot: 2.3, type: 'lotus' as const },
];

const WATER_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// Renders soft pond floor + water color into the underwater FBO
const FLOOR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uFloor;
uniform vec2 uRes;
uniform int uTheme;      // 0=night, 1=day, 2=rose
uniform int uPrevTheme;
uniform float uWipe;
uniform vec2 uWipeOrigin;

vec3 shadeFloor(int theme, vec3 floorCol, vec2 uv) {
  float distCenter = length((uv - 0.5) * vec2(1.0, uRes.y / uRes.x));
  if (theme == 1) {
    // Calm milky celadon-jade day pond
    vec3 base = mix(vec3(0.75, 0.87, 0.82), floorCol * 0.88, 0.25);
    return mix(base, vec3(0.58, 0.76, 0.71), smoothstep(0.22, 0.88, distCenter));
  } else if (theme == 2) {
    // Rose quartz secret pond
    vec3 base = mix(vec3(0.24, 0.13, 0.18), floorCol * vec3(0.40, 0.22, 0.30), 0.30);
    return base * (1.0 - smoothstep(0.28, 0.86, distCenter) * 0.45);
  } else {
    // Deep serene teal night pond
    vec3 base = mix(vec3(0.11, 0.24, 0.25), floorCol * vec3(0.22, 0.38, 0.38), 0.28);
    return base * (1.0 - smoothstep(0.26, 0.88, distCenter) * 0.48);
  }
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 floorUv = (uv - 0.5) * vec2(min(1.0, aspect), min(1.0, 1.0 / aspect)) + 0.5;
  vec3 floorCol = texture(uFloor, clamp(floorUv, 0.0, 1.0)).rgb;

  vec3 col = shadeFloor(uTheme, floorCol, uv);
  if (uWipe < 1.0) {
    vec3 prevCol = shadeFloor(uPrevTheme, floorCol, uv);
    float d = length((uv - uWipeOrigin) * vec2(aspect, 1.0));
    float edge = uWipe * max(aspect, 1.0) * 1.45;
    float mask = smoothstep(edge - 0.04, edge + 0.04, d);
    col = mix(col, prevCol, mask);
  }
  fragColor = vec4(col, 1.0);
}`;

// Composites the underwater FBO with realistic wave-refraction ripples, subtle liquid sheen, and crescent moon reflection
const SURFACE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uScene;
uniform vec2 uRes;
uniform float uTime;
uniform int uTheme;
uniform vec4 uRipples[6]; // xy = uv (top-down), z = age, w = strength
uniform vec4 uTrail[8];   // xy = uv, z = age, w = packed normal angle (or 0 if inactive)
uniform vec2 uTrailDir[8];

float rippleHeight(vec2 uv, float aspect) {
  float h = 0.0;
  // Ambient flowing LINE ripples (long gentle diagonal water wave lines, like Vivian's recording)
  float d1 = uv.x * 0.72 + uv.y * 0.68 + sin(uv.y * 4.2 + uTime * 0.35) * 0.08;
  float d2 = uv.x * 0.45 - uv.y * 0.88 + cos(uv.x * 3.8 - uTime * 0.28) * 0.07;
  h += sin(d1 * 18.0 - uTime * 1.15) * 0.0024;
  h += sin(d2 * 13.0 + uTime * 0.92) * 0.0018;

  // Detached propagating LINE ripples triggered after moving a distance (never drags circles!)
  for (int i = 0; i < 8; i++) {
    vec4 tn = uTrail[i];
    if (tn.w > 0.0 && tn.z < 1.8) {
      vec2 dir = uTrailDir[i];
      vec2 perp = vec2(-dir.y, dir.x);
      // Wave stretches ALONG the cursor movement direction (dir) with crisp parallel ripple crests across (perp)
      vec2 frontPos = tn.xy + dir * (tn.z * 0.06);
      vec2 rel = (uv - frontPos) * vec2(aspect, 1.0);
      float along = dot(rel, dir);
      float across = dot(rel, perp);
      float life = max(0.0, 1.0 - tn.z / 1.8);
      float halfLen = 0.13 + tn.z * 0.05;
      if (abs(across) < 0.065 && abs(along) < halfLen) {
        float crestEnv = exp(-across * across * 950.0);
        float lenFade = exp(-(along * along) / max(0.002, halfLen * halfLen * 0.45));
        float wave = sin(across * 115.0 - tn.z * 3.5);
        h += wave * crestEnv * lenFade * life * tn.w * 0.015;
      }
    }
  }

  // Circle ripples ONLY from user taps/clicks
  for (int i = 0; i < 6; i++) {
    vec4 r = uRipples[i];
    if (r.w > 0.0) {
      vec2 dVec = (uv - r.xy) * vec2(aspect, 1.0);
      float dist = length(dVec);
      float front = r.z * 0.24;
      float trail = dist - front;
      if (dist < front + 0.05) {
        float fade = exp(-abs(trail) * 8.5) * max(0.0, 1.0 - r.z * 0.34) * smoothstep(0.0, 0.03, dist);
        h += sin(trail * 92.0) * fade * r.w * 0.018;
      }
    }
  }
  return h;
}

void main() {
  vec2 uvTop = vec2(vUv.x, 1.0 - vUv.y);
  float aspect = uRes.x / max(1.0, uRes.y);
  float eps = 0.003;

  float hC = rippleHeight(uvTop, aspect);
  float hX = rippleHeight(uvTop + vec2(eps, 0.0), aspect);
  float hY = rippleHeight(uvTop + vec2(0.0, eps), aspect);
  vec2 grad = vec2(hX - hC, hY - hC) / eps;

  // Refract underwater FBO (koi + floor)
  vec2 refractedUv = clamp(vUv + vec2(grad.x, -grad.y) * 0.036, 0.0, 1.0);
  vec3 col = texture(uScene, refractedUv).rgb;

  // Delicate ambient LINE ripples across the surface (matching 00:00-00:08 & 00:13-00:16 of recording)
  float wCoord1 = (uvTop.x * 0.68 + uvTop.y * 0.72) * 16.0 + sin(uvTop.y * 5.0 + uTime * 0.4) * 1.1;
  float wCoord2 = (uvTop.x * 0.42 - uvTop.y * 0.90) * 12.0 + cos(uvTop.x * 4.5 - uTime * 0.32) * 0.9;
  float lineWave1 = pow(max(0.0, sin(wCoord1 - uTime * 1.05)), 12.0);
  float lineWave2 = pow(max(0.0, sin(wCoord2 + uTime * 0.85)), 14.0);
  float lineRipples = lineWave1 * 0.075 + lineWave2 * 0.055;
  col += (uTheme == 1 ? vec3(0.98, 1.0, 0.99) : vec3(0.74, 0.92, 0.88)) * lineRipples;

  // Specular highlights on wave & tap ripple crests
  vec2 lightDir = normalize(vec2(-0.55, -0.75));
  float spec = pow(max(0.0, dot(normalize(vec3(-grad * 4.5, 1.0)), normalize(vec3(lightDir, 0.7)))), 36.0);
  float gradMag = length(grad);
  col += vec3(0.92, 0.98, 0.97) * spec * clamp(gradMag * 3.0, 0.0, 0.50);

  // Subtle Moon / Sun reflection in water (soft, translucent, rippled like Vivian's recording)
  vec2 mUv = (uvTop + vec2(grad.x, grad.y) * 0.022 - vec2(0.80, 0.24)) * vec2(aspect, 1.0);
  float waveBreak = sin(mUv.y * 165.0 + uTime * 2.4) * 0.0042 + cos(mUv.x * 90.0 - uTime * 1.6) * 0.0015;
  mUv.x += waveBreak;
  float rippleSlice = 0.75 + 0.25 * sin(mUv.y * 190.0 + uTime * 2.6);

  if (uTheme != 1) {
    // Subtle translucent wavy Crescent Moon reflection
    float outerM = smoothstep(0.034, 0.019, length(mUv));
    float innerM = smoothstep(0.028, 0.016, length(mUv - vec2(-0.011, -0.006)));
    float crescent = clamp(outerM - innerM, 0.0, 1.0) * rippleSlice;
    float glow = exp(-dot(mUv, mUv) * 260.0) * 0.09;
    col += vec3(0.82, 0.94, 0.92) * (crescent * 0.44 + glow);
  } else {
    // Subtle diffused sunlit reflection in day mode (soft glow, no hard disc!)
    float sunSoft = exp(-dot(mUv, mUv) * 320.0) * 0.30 * rippleSlice;
    float sunHalo = exp(-dot(mUv, mUv) * 95.0) * 0.14;
    col += vec3(1.0, 0.99, 0.94) * (sunSoft + sunHalo);
  }

  fragColor = vec4(col, 1.0);
}`;

const SPRITE_VS = `#version 300 es
in vec2 aUv;

uniform vec2 uRes;
uniform vec2 uPos;
uniform vec2 uSize;
uniform float uAngle;
uniform float uTime;
uniform float uPhase;
uniform float uBendAmp;
uniform vec2 uOffset;

out vec2 vUv;

void main() {
  vUv = aUv;
  float u = aUv.x;
  float xLocal = (u - 0.35) * uSize.x;
  float sway = sin(uTime * 3.8 + uPhase - u * 3.8) * uSize.y * uBendAmp * pow(u, 1.35);
  float yLocal = (aUv.y - 0.5) * uSize.y + sway;

  float cs = cos(uAngle);
  float sn = sin(uAngle);
  vec2 world = uPos + uOffset + vec2(xLocal * cs - yLocal * sn, xLocal * sn + yLocal * cs);

  vec2 clip = (world / uRes) * 2.0 - 1.0;
  clip.y = -clip.y;
  gl_Position = vec4(clip, 0.0, 1.0);
}`;

const SPRITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform float uShadow;
uniform float uOpacity;
uniform float uDepth;
uniform vec3 uWaterTint;

void main() {
  vec4 tex = texture(uTex, vUv);
  if (tex.a < 0.01) discard;
  if (uShadow > 0.5) {
    fragColor = vec4(0.03, 0.09, 0.08, tex.a * (0.20 - uDepth * 0.08));
  } else {
    // Submerge deeper koi naturally into the pond water color
    vec3 submerged = mix(tex.rgb, uWaterTint, uDepth * 0.52);
    fragColor = vec4(submerged, tex.a * uOpacity * (1.0 - uDepth * 0.22));
  }
}`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function createProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const p = gl.createProgram();
  if (!p) return null;
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    gl.deleteProgram(p);
    return null;
  }
  return p;
}

function createTextureFromImage(gl: WebGL2RenderingContext, img: HTMLImageElement): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

function createPetalCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 28;
  c.height = 28;
  const g = c.getContext('2d');
  if (!g) return c;
  g.translate(14, 14);
  const grad = g.createLinearGradient(0, -9, 0, 9);
  grad.addColorStop(0, '#f3b2c8');
  grad.addColorStop(0.6, '#f9d8e4');
  grad.addColorStop(1, '#fff5f8');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, -9);
  g.bezierCurveTo(6.5, -2.5, 5.5, 5.5, 0, 9);
  g.bezierCurveTo(-5.5, 5.5, -6.5, -2.5, 0, -9);
  g.fill();
  return c;
}

interface WaterBackdropProps {
  theme: PondTheme;
  onToggleTheme: () => void;
  onRoseSecret: () => void;
}

export function WaterBackdrop({ theme, onToggleTheme, onRoseSecret }: WaterBackdropProps) {
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef<PondTheme>(theme);
  const toggleRef = useRef(onToggleTheme);
  const roseRef = useRef(onRoseSecret);

  themeRef.current = theme;
  toggleRef.current = onToggleTheme;
  roseRef.current = onRoseSecret;

  useEffect(() => {
    const bgCanvas = bgCanvasRef.current;
    const fgCanvas = fgCanvasRef.current;
    if (!bgCanvas || !fgCanvas) return;

    const gl = bgCanvas.getContext('webgl2', { alpha: false, antialias: true });
    const fgCtx = fgCanvas.getContext('2d');
    if (!gl || !fgCtx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const floorProg = createProgram(gl, WATER_VS, FLOOR_FS);
    const surfaceProg = createProgram(gl, WATER_VS, SURFACE_FS);
    const spriteProg = createProgram(gl, SPRITE_VS, SPRITE_FS);
    if (!floorProg || !surfaceProg || !spriteProg) return;

    const quadVao = gl.createVertexArray();
    const quadBuf = gl.createBuffer();
    gl.bindVertexArray(quadVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const floorPosLoc = gl.getAttribLocation(floorProg, 'aPos');
    gl.enableVertexAttribArray(floorPosLoc);
    gl.vertexAttribPointer(floorPosLoc, 2, gl.FLOAT, false, 0, 0);

    const cols = 40;
    const rows = 8;
    const meshVerts: number[] = [];
    const meshIndices: number[] = [];
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        meshVerts.push(c / cols, r / rows);
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i0 = r * (cols + 1) + c;
        const i1 = i0 + 1;
        const i2 = i0 + (cols + 1);
        const i3 = i2 + 1;
        meshIndices.push(i0, i1, i2, i1, i3, i2);
      }
    }

    const meshVao = gl.createVertexArray();
    const meshVbo = gl.createBuffer();
    const meshIbo = gl.createBuffer();
    gl.bindVertexArray(meshVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, meshVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(meshVerts), gl.STATIC_DRAW);
    const spriteUvLoc = gl.getAttribLocation(spriteProg, 'aUv');
    gl.enableVertexAttribArray(spriteUvLoc);
    gl.vertexAttribPointer(spriteUvLoc, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, meshIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(meshIndices), gl.STATIC_DRAW);

    // Offscreen FBO for 2-pass water refraction
    const fbo = gl.createFramebuffer();
    const sceneTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const loadImg = (src: string) =>
      new Promise<HTMLImageElement>((resolve) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => resolve(im);
        im.src = src;
      });

    let disposed = false;
    let rafId = 0;

    Promise.all([
      loadImg('/pond/pond-floor.webp'),
      loadImg('/pond/koi-kohaku.webp'),
      loadImg('/pond/koi-gold.webp'),
      loadImg('/pond/koi-sanke.webp'),
      loadImg('/pond/koi-pink.webp'),
      loadImg('/pond/koi-sky.webp'),
      loadImg('/pond/koi-tancho.webp'),
      loadImg('/pond/koi-platinum.webp'),
      loadImg('/pond/lotus-pad.webp'),
      loadImg('/pond/lily-pad.webp'),
    ]).then(([floorImg, kohakuImg, goldImg, sankeImg, pinkImg, skyImg, tanchoImg, platImg, lotusPadImg, lilyPadImg]) => {
      if (disposed) return;

      const floorTex = createTextureFromImage(gl, floorImg);
      const htmlSprites: Record<KoiKey, HTMLImageElement> = {
        kohaku: kohakuImg,
        gold: goldImg,
        sanke: sankeImg,
        pink: pinkImg,
        sky: skyImg,
        tancho: tanchoImg,
        platinum: platImg,
      };
      const textures = {
        kohaku: { tex: createTextureFromImage(gl, kohakuImg), w: kohakuImg.naturalWidth || 480, h: kohakuImg.naturalHeight || 240 },
        gold: { tex: createTextureFromImage(gl, goldImg), w: goldImg.naturalWidth || 480, h: goldImg.naturalHeight || 240 },
        sanke: { tex: createTextureFromImage(gl, sankeImg), w: sankeImg.naturalWidth || 480, h: sankeImg.naturalHeight || 240 },
        pink: { tex: createTextureFromImage(gl, pinkImg), w: pinkImg.naturalWidth || 480, h: pinkImg.naturalHeight || 240 },
        sky: { tex: createTextureFromImage(gl, skyImg), w: skyImg.naturalWidth || 480, h: skyImg.naturalHeight || 240 },
        tancho: { tex: createTextureFromImage(gl, tanchoImg), w: tanchoImg.naturalWidth || 480, h: tanchoImg.naturalHeight || 240 },
        platinum: { tex: createTextureFromImage(gl, platImg), w: platImg.naturalWidth || 480, h: platImg.naturalHeight || 240 },
        lotus: { tex: createTextureFromImage(gl, lotusPadImg), w: lotusPadImg.naturalWidth || 320, h: lotusPadImg.naturalHeight || 310 },
        lily: { tex: createTextureFromImage(gl, lilyPadImg), w: lilyPadImg.naturalWidth || 330, h: lilyPadImg.naturalHeight || 330 },
      };

      const petalCanvas = createPetalCanvas();
      const petalTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, petalTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, petalCanvas);

      let vw = window.innerWidth;
      let vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const resize = () => {
        vw = window.innerWidth;
        vh = window.innerHeight;
        bgCanvas.width = Math.round(vw * dpr);
        bgCanvas.height = Math.round(vh * dpr);
        fgCanvas.width = Math.round(vw * dpr);
        fgCanvas.height = Math.round(vh * dpr);

        gl.bindTexture(gl.TEXTURE_2D, sceneTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, bgCanvas.width, bgCanvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTex, 0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      };
      resize();

      // All 7 koi varieties on different depth levels (0.0=surface, 0.85=deep)
      // Calm, steady curving paths across the pond & hero headline (no random direction switches!)
      const koiList: KoiInstance[] = [
        // Deep koi (tinted softly into water, calm slow curves)
        { x: 0.30, y: 0.28, angle: 0.22, speed: 0.012, length: 165, spriteKey: 'pink', phase: 0.2, curve: 0.04, depth: 0.72, surfaceHero: false },
        { x: 0.68, y: 0.26, angle: 2.85, speed: 0.011, length: 160, spriteKey: 'sky', phase: 1.5, curve: -0.04, depth: 0.78, surfaceHero: false },
        { x: 0.22, y: 0.78, angle: -0.35, speed: 0.012, length: 162, spriteKey: 'platinum', phase: 3.1, curve: -0.035, depth: 0.65, surfaceHero: false },
        // Mid-depth koi
        { x: 0.50, y: 0.36, angle: 2.55, speed: 0.013, length: 168, spriteKey: 'tancho', phase: 2.0, curve: 0.045, depth: 0.42, surfaceHero: false },
        { x: 0.32, y: 0.66, angle: -0.55, speed: 0.013, length: 174, spriteKey: 'gold', phase: 4.4, curve: -0.04, depth: 0.35, surfaceHero: false },
        { x: 0.16, y: 0.44, angle: -0.55, speed: 0.013, length: 180, spriteKey: 'sanke', phase: 3.8, curve: 0.035, depth: 0.30, surfaceHero: false },
        // Surface koi (crisp, vivid, weaving cleanly through the hero headline letters)
        { x: 0.42, y: 0.48, angle: -0.35, speed: 0.014, length: 178, spriteKey: 'kohaku', phase: 0.9, curve: -0.04, depth: 0.08, surfaceHero: true },
        { x: 0.64, y: 0.56, angle: -2.45, speed: 0.014, length: 172, spriteKey: 'tancho', phase: 2.7, curve: 0.04, depth: 0.12, surfaceHero: true },
        { x: 0.85, y: 0.42, angle: 2.35, speed: 0.012, length: 170, spriteKey: 'kohaku', phase: 4.9, curve: -0.035, depth: 0.18, surfaceHero: false },
      ];

      // 8 delicate floating lotus petals
      const petals: LoosePetal[] = [
        { x: 0.20, y: 0.36, rot: 0.4, vx: 0.0022, vy: 0.0014, vr: 0.12, scale: 1.0 },
        { x: 0.36, y: 0.25, rot: 1.2, vx: -0.0018, vy: 0.0020, vr: -0.09, scale: 0.85 },
        { x: 0.50, y: 0.67, rot: 2.1, vx: 0.0018, vy: -0.0014, vr: 0.10, scale: 1.05 },
        { x: 0.66, y: 0.66, rot: 0.8, vx: -0.0020, vy: 0.0015, vr: -0.11, scale: 0.9 },
        { x: 0.84, y: 0.52, rot: 1.9, vx: -0.0015, vy: -0.0015, vr: 0.08, scale: 0.85 },
        { x: 0.12, y: 0.58, rot: 2.7, vx: 0.0016, vy: -0.0012, vr: 0.10, scale: 0.9 },
        { x: 0.42, y: 0.82, rot: 0.3, vx: 0.0014, vy: -0.0018, vr: -0.08, scale: 0.82 },
        { x: 0.72, y: 0.28, rot: 1.5, vx: -0.0016, vy: 0.0014, vr: 0.09, scale: 0.92 },
      ];

      const ripples: Ripple[] = [];
      const trail: TrailNode[] = [];
      const padOffsets: PadOffset[] = LILY_PLACEMENTS.map(() => ({ ox: 0, oy: 0, vx: 0, vy: 0 }));
      const wake = { x: 0.5, y: 0.5, vx: 0, vy: 0, lastTrailX: 0.5, lastTrailY: 0.5, lastTrailAt: 0 };
      let lotusTaps = 0;

      const themeToInt = (t: PondTheme) => (t === 'day' ? 1 : t === 'rose' ? 2 : 0);
      let activeTheme = themeRef.current;
      let prevTheme = activeTheme;
      let wipeProgress = 1.0;
      let wipeOrigin: [number, number] = [0.80, 0.24];

      const onPointerMove = (e: PointerEvent) => {
        const px = e.clientX / Math.max(1, vw);
        const py = e.clientY / Math.max(1, vh);
        const dx = px - wake.x;
        const dy = py - wake.y;
        wake.vx = dx * 0.45 + wake.vx * 0.55;
        wake.vy = dy * 0.45 + wake.vy * 0.55;
        wake.x = px;
        wake.y = py;

        const now = performance.now();
        const stepDist = Math.hypot(px - wake.lastTrailX, py - wake.lastTrailY);
        // Only spawn a detached straight line-wave after travelling a real distance + brief cooldown
        if (stepDist > 0.085 && now - wake.lastTrailAt > 280) {
          const tx = px - wake.lastTrailX;
          const ty = py - wake.lastTrailY;
          const len = Math.max(0.0001, Math.hypot(tx, ty));
          trail.push({
            x: px,
            y: py,
            birth: now * 0.001,
            nx: tx / len,
            ny: ty / len,
          });
          if (trail.length > 8) trail.shift();
          wake.lastTrailX = px;
          wake.lastTrailY = py;
          wake.lastTrailAt = now;
        }

        // Gently push nearby floating petals along cursor current
        for (const p of petals) {
          const pdx = p.x - px;
          const pdy = p.y - py;
          const dist = Math.hypot(pdx, pdy);
          if (dist > 0.001 && dist < 0.14) {
            const push = (1 - dist / 0.14) * 0.0006;
            p.vx += (pdx / dist) * push + wake.vx * 0.008;
            p.vy += (pdy / dist) * push + wake.vy * 0.008;
          }
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        const target = e.target as HTMLElement | null;
        if (target && target.closest('button, input, select, textarea, a, .sheet-card, .date-bar, .stat-tile, .heatmap-card, .modal-panel')) {
          return;
        }

        const px = e.clientX / Math.max(1, vw);
        const py = e.clientY / Math.max(1, vh);

        // Clicking the Crescent Moon / Sun reflection in top-right water toggles Day <-> Night
        if (Math.hypot(px - 0.80, py - 0.24) < 0.09) {
          wipeOrigin = [px, py];
          toggleRef.current();
        }

        // Tapping a lotus 5 times turns the pond Rose Quartz
        for (const pad of LILY_PLACEMENTS) {
          if (pad.type === 'lotus' && Math.hypot(px - pad.x, py - pad.y) < 0.09) {
            lotusTaps += 1;
            if (lotusTaps >= 5) {
              lotusTaps = 0;
              wipeOrigin = [px, py];
              roseRef.current();
            }
            break;
          }
        }

        // Nudge nearby lily pads & petals outward from the tap ripple wave
        for (let i = 0; i < LILY_PLACEMENTS.length; i++) {
          const pad = LILY_PLACEMENTS[i];
          const dx = pad.x - px;
          const dy = pad.y - py;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.001 && dist < 0.26) {
            const impulse = (1 - dist / 0.26) * 18;
            padOffsets[i].vx += (dx / dist) * impulse;
            padOffsets[i].vy += (dy / dist) * impulse;
          }
        }
        for (const p of petals) {
          const dx = p.x - px;
          const dy = p.y - py;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.001 && dist < 0.28) {
            const impulse = (1 - dist / 0.28) * 0.015;
            p.vx += (dx / dist) * impulse;
            p.vy += (dy / dist) * impulse;
          }
        }

        // Circle ripples ONLY appear when user taps/clicks!
        ripples.push({ x: px, y: py, birth: performance.now() * 0.001, strength: 1.0 });
        if (ripples.length > 6) ripples.shift();
      };

      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });

      const start = performance.now();
      let lastTime = start;

      const uFlFloor = gl.getUniformLocation(floorProg, 'uFloor');
      const uFlRes = gl.getUniformLocation(floorProg, 'uRes');
      const uFlTheme = gl.getUniformLocation(floorProg, 'uTheme');
      const uFlPrev = gl.getUniformLocation(floorProg, 'uPrevTheme');
      const uFlWipe = gl.getUniformLocation(floorProg, 'uWipe');
      const uFlOrigin = gl.getUniformLocation(floorProg, 'uWipeOrigin');

      const uSfScene = gl.getUniformLocation(surfaceProg, 'uScene');
      const uSfRes = gl.getUniformLocation(surfaceProg, 'uRes');
      const uSfTime = gl.getUniformLocation(surfaceProg, 'uTime');
      const uSfTheme = gl.getUniformLocation(surfaceProg, 'uTheme');
      const uSfRipples = gl.getUniformLocation(surfaceProg, 'uRipples');
      const uSfTrail = gl.getUniformLocation(surfaceProg, 'uTrail');
      const uSfTrailDir = gl.getUniformLocation(surfaceProg, 'uTrailDir');

      const uSpRes = gl.getUniformLocation(spriteProg, 'uRes');
      const uSpPos = gl.getUniformLocation(spriteProg, 'uPos');
      const uSpSize = gl.getUniformLocation(spriteProg, 'uSize');
      const uSpAngle = gl.getUniformLocation(spriteProg, 'uAngle');
      const uSpTime = gl.getUniformLocation(spriteProg, 'uTime');
      const uSpPhase = gl.getUniformLocation(spriteProg, 'uPhase');
      const uSpBend = gl.getUniformLocation(spriteProg, 'uBendAmp');
      const uSpOffset = gl.getUniformLocation(spriteProg, 'uOffset');
      const uSpTex = gl.getUniformLocation(spriteProg, 'uTex');
      const uSpShadow = gl.getUniformLocation(spriteProg, 'uShadow');
      const uSpOpacity = gl.getUniformLocation(spriteProg, 'uOpacity');
      const uSpDepth = gl.getUniformLocation(spriteProg, 'uDepth');
      const uSpTint = gl.getUniformLocation(spriteProg, 'uWaterTint');

      const render = (now: number) => {
        if (disposed) return;
        const dt = Math.min(0.05, (now - lastTime) * 0.001);
        lastTime = now;
        const t = (now - start) * 0.001;
        const nowSec = now * 0.001;

        if (themeRef.current !== activeTheme) {
          prevTheme = activeTheme;
          activeTheme = themeRef.current;
          wipeProgress = 0.0;
        }
        if (wipeProgress < 1.0) {
          wipeProgress = Math.min(1.0, wipeProgress + dt * 1.15);
        }

        // Decay cursor wake smoothly & update lily pad spring physics
        wake.vx *= Math.pow(0.08, dt);
        wake.vy *= Math.pow(0.08, dt);

        for (const po of padOffsets) {
          po.ox += po.vx * dt;
          po.oy += po.vy * dt;
          po.vx -= po.ox * 14.0 * dt;
          po.vy -= po.oy * 14.0 * dt;
          const damp = Math.pow(0.15, dt);
          po.vx *= damp;
          po.vy *= damp;
        }

        // Smooth, steady koi swimming along sweeping arcs (no abrupt direction changes!)
        if (!reducedMotion) {
          for (const koi of koiList) {
            koi.angle += koi.curve * dt;
            koi.x += Math.cos(koi.angle) * koi.speed * dt;
            koi.y += Math.sin(koi.angle) * koi.speed * dt;
            if (koi.x < -0.15) koi.x = 1.15;
            if (koi.x > 1.15) koi.x = -0.15;
            if (koi.y < -0.15) koi.y = 1.15;
            if (koi.y > 1.15) koi.y = -0.15;
          }
        }

        const waterTint: [number, number, number] =
          activeTheme === 'day'
            ? [0.70, 0.84, 0.79]
            : activeTheme === 'rose'
              ? [0.24, 0.13, 0.18]
              : [0.10, 0.23, 0.24];

        // ---- PASS 1: Render Pond Floor + Deep/Mid Koi into offscreen FBO ----
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, bgCanvas.width, bgCanvas.height);
        gl.disable(gl.BLEND);
        gl.useProgram(floorProg);
        gl.bindVertexArray(quadVao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, floorTex);
        gl.uniform1i(uFlFloor, 0);
        gl.uniform2f(uFlRes, vw, vh);
        gl.uniform1i(uFlTheme, themeToInt(activeTheme));
        gl.uniform1i(uFlPrev, themeToInt(prevTheme));
        gl.uniform1f(uFlWipe, wipeProgress);
        gl.uniform2f(uFlOrigin, wipeOrigin[0], wipeOrigin[1]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(spriteProg);
        gl.bindVertexArray(meshVao);
        gl.uniform2f(uSpRes, vw, vh);
        gl.uniform1f(uSpTime, t);
        gl.uniform1i(uSpTex, 0);
        gl.uniform3f(uSpTint, waterTint[0], waterTint[1], waterTint[2]);

        const drawMeshSprite = (
          tex: WebGLTexture | null,
          px: number,
          py: number,
          w: number,
          h: number,
          angle: number,
          phase: number,
          bendAmp: number,
          depth: number,
          withShadow: boolean,
          opacity: number,
        ) => {
          if (!tex) return;
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.uniform2f(uSpPos, px, py);
          gl.uniform2f(uSpSize, w, h);
          gl.uniform1f(uSpAngle, angle);
          gl.uniform1f(uSpPhase, phase);
          gl.uniform1f(uSpBend, bendAmp);
          gl.uniform1f(uSpDepth, depth);

          if (withShadow) {
            const shadowDist = 10 + depth * 12;
            gl.uniform2f(uSpOffset, shadowDist * 0.65, shadowDist);
            gl.uniform1f(uSpShadow, 1.0);
            gl.uniform1f(uSpOpacity, 1.0);
            gl.drawElements(gl.TRIANGLES, meshIndices.length, gl.UNSIGNED_SHORT, 0);
          }

          gl.uniform2f(uSpOffset, 0, 0);
          gl.uniform1f(uSpShadow, 0.0);
          gl.uniform1f(uSpOpacity, opacity);
          gl.drawElements(gl.TRIANGLES, meshIndices.length, gl.UNSIGNED_SHORT, 0);
        };

        // Draw deep & mid koi sorted deepest -> shallowest inside the underwater FBO so ripples refract them!
        const mobileScale = vw < 560 ? 0.62 : 1.0;
        const sortedKoi = [...koiList].sort((a, b) => b.depth - a.depth);
        for (const koi of sortedKoi) {
          if (koi.surfaceHero) continue;
          const sp = textures[koi.spriteKey];
          const w = koi.length * mobileScale * (1.0 - koi.depth * 0.14);
          const h = (sp.h / sp.w) * w;
          drawMeshSprite(sp.tex, koi.x * vw, koi.y * vh, w, h, koi.angle + Math.PI, koi.phase, 0.14, koi.depth, true, 0.94);
        }

        // ---- PASS 2: Refract Underwater FBO + Draw Water Surface Ripples & Crescent Moon ----
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, bgCanvas.width, bgCanvas.height);
        gl.disable(gl.BLEND);
        gl.useProgram(surfaceProg);
        gl.bindVertexArray(quadVao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, sceneTex);
        gl.uniform1i(uSfScene, 0);
        gl.uniform2f(uSfRes, vw, vh);
        gl.uniform1f(uSfTime, t);
        gl.uniform1i(uSfTheme, themeToInt(activeTheme));

        const rippleArr = new Float32Array(24);
        for (let i = 0; i < ripples.length && i < 6; i++) {
          const r = ripples[i];
          const age = nowSec - r.birth;
          rippleArr[i * 4] = r.x;
          rippleArr[i * 4 + 1] = r.y;
          rippleArr[i * 4 + 2] = age;
          rippleArr[i * 4 + 3] = age < 3.0 ? r.strength : 0.0;
        }
        const trailArr = new Float32Array(32);
        const trailDirArr = new Float32Array(16);
        for (let i = 0; i < trail.length && i < 8; i++) {
          const tn = trail[i];
          const age = nowSec - tn.birth;
          trailArr[i * 4] = tn.x;
          trailArr[i * 4 + 1] = tn.y;
          trailArr[i * 4 + 2] = age;
          trailArr[i * 4 + 3] = age < 1.8 ? 1.0 : 0.0;
          trailDirArr[i * 2] = tn.nx;
          trailDirArr[i * 2 + 1] = tn.ny;
        }
        gl.uniform4fv(uSfRipples, rippleArr);
        gl.uniform4fv(uSfTrail, trailArr);
        gl.uniform2fv(uSfTrailDir, trailDirArr);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // ---- PASS 3: Surface Petals (in WebGL, below foreground hero weave) ----
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(spriteProg);
        gl.bindVertexArray(meshVao);
        gl.uniform2f(uSpRes, vw, vh);
        gl.uniform1f(uSpTime, t);
        gl.uniform1i(uSpTex, 0);

        for (const p of petals) {
          if (!reducedMotion) {
            // Gently damp extra velocity back toward calm ambient drift
            p.vx = p.vx * 0.992 + 0.0005 * Math.cos(t * 0.3 + p.rot) * dt;
            p.vy = p.vy * 0.992 + 0.0004 * Math.sin(t * 0.25 + p.rot) * dt;
            p.x = (p.x + p.vx * dt + 1) % 1;
            p.y = (p.y + p.vy * dt + 1) % 1;
            p.rot += p.vr * dt;
          }
          const petalScale = vw < 560 ? 0.72 : 1.0;
          drawMeshSprite(petalTex, p.x * vw, p.y * vh, 17 * p.scale * petalScale, 17 * p.scale * petalScale, p.rot, 0, 0, 0, true, 0.92);
        }

        // ---- PASS 4: Surface Koi weaving over hero letters, FOLLOWED BY Lily Pads & Lotuses ON TOP so NO fish ever goes onto a lily pad ----
        const fgScale = vw < 560 ? 0.62 : 1.0;
        const padScale = vw < 560 ? 0.56 : 1.0;
        fgCtx.clearRect(0, 0, fgCanvas.width, fgCanvas.height);
        fgCtx.save();
        fgCtx.scale(dpr, dpr);
        for (const koi of koiList) {
          if (!koi.surfaceHero) continue;
          const img = htmlSprites[koi.spriteKey];
          if (!img.complete || img.naturalWidth === 0) continue;
          const targetW = koi.length * fgScale;
          const targetH = (img.naturalHeight / img.naturalWidth) * targetW;
          const slices = 28;
          const srcSliceW = img.naturalWidth / slices;
          const dstSliceW = targetW / slices;
          fgCtx.save();
          fgCtx.translate(koi.x * vw, koi.y * vh);
          fgCtx.rotate(koi.angle + Math.PI);
          fgCtx.globalAlpha = 0.92;
          for (let i = 0; i < slices; i++) {
            const u = i / (slices - 1);
            const sway = Math.sin(t * 3.8 + koi.phase - u * 3.8) * targetH * 0.14 * Math.pow(u, 1.35);
            fgCtx.drawImage(
              img,
              i * srcSliceW,
              0,
              srcSliceW + 0.5,
              img.naturalHeight,
              -targetW * 0.35 + i * dstSliceW,
              -targetH * 0.5 + sway,
              dstSliceW + 0.9,
              targetH,
            );
          }
          fgCtx.restore();
        }

        // Draw Lily Pads & Lotuses LAST so EVERY koi swims strictly underneath them!
        for (let i = 0; i < LILY_PLACEMENTS.length; i++) {
          const pad = LILY_PLACEMENTS[i];
          const po = padOffsets[i];
          const sprite = pad.type === 'lotus' ? lotusPadImg : lilyPadImg;
          if (!sprite.complete || sprite.naturalWidth === 0) continue;

          const px = pad.x * vw + Math.sin(t * 0.45 + pad.x * 10) * 2.5 + po.ox;
          const py = pad.y * vh + Math.cos(t * 0.38 + pad.y * 10) * 2.0 + po.oy;
          const w = pad.size * padScale;
          const h = (sprite.naturalHeight / sprite.naturalWidth) * w;

          fgCtx.save();
          fgCtx.translate(px, py);
          fgCtx.rotate(pad.rot);
          fgCtx.fillStyle = 'rgba(6, 18, 15, 0.28)';
          fgCtx.beginPath();
          fgCtx.arc(6, 10, w * 0.43, 0, Math.PI * 2);
          fgCtx.fill();
          fgCtx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
          fgCtx.restore();
        }
        fgCtx.restore();

        if (!reducedMotion) {
          rafId = requestAnimationFrame(render);
        }
      };

      const onVisibilityChange = () => {
        if (!document.hidden && !reducedMotion) {
          lastTime = performance.now();
          rafId = requestAnimationFrame(render);
        } else if (document.hidden && rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      };

      document.addEventListener('visibilitychange', onVisibilityChange);
      render(start);

      return () => {
        if (rafId) cancelAnimationFrame(rafId);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerDown);
      };
    });

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <>
      <canvas ref={bgCanvasRef} className="water-backdrop" aria-hidden="true" />
      <canvas ref={fgCanvasRef} className="water-foreground" aria-hidden="true" />
    </>
  );
}
