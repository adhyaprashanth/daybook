import { useEffect, useRef } from 'react';

export type PondTheme = 'night' | 'day' | 'rose';

interface KoiInstance {
  x: number;
  y: number;
  angle: number;
  baseSpeed: number;
  boost: number;
  length: number;
  spriteKey: 'kohaku' | 'gold' | 'sanke' | 'pink' | 'sky';
  phase: number;
  turnRate: number;
}

interface Ripple {
  x: number;
  y: number;
  birth: number;
  strength: number;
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

const LILY_PLACEMENTS = [
  { x: 0.05, y: 0.06, size: 135, rot: 0.3, type: 'lotus' as const },
  { x: 0.14, y: 0.72, size: 170, rot: -0.5, type: 'lily' as const },
  { x: 0.34, y: 0.85, size: 145, rot: 1.1, type: 'lily' as const },
  { x: 0.88, y: 0.64, size: 165, rot: -0.2, type: 'lotus' as const },
  { x: 0.80, y: 0.56, size: 135, rot: 1.8, type: 'lily' as const },
  { x: 0.96, y: 0.24, size: 140, rot: 2.3, type: 'lotus' as const },
];

const WATER_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const WATER_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uFloor;
uniform vec2 uRes;
uniform float uTime;
uniform int uTheme;      // 0=night, 1=day, 2=rose
uniform int uPrevTheme;
uniform float uWipe;     // 0..1
uniform vec2 uWipeOrigin;
uniform vec4 uRipples[6]; // xy = uv, z = age, w = strength

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float voronoiCaustic(vec2 uv, float t) {
  vec2 g = floor(uv);
  vec2 f = fract(uv);
  float minDist = 1.0;
  float secondDist = 1.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 lattice = vec2(float(x), float(y));
      float h = hash21(g + lattice);
      vec2 offset = 0.5 + 0.42 * sin(t * 0.85 + 6.2831 * vec2(h, fract(h * 17.3)));
      float d = length(lattice + offset - f);
      if (d < minDist) {
        secondDist = minDist;
        minDist = d;
      } else if (d < secondDist) {
        secondDist = d;
      }
    }
  }
  float edge = clamp(1.0 - (secondDist - minDist) * 2.8, 0.0, 1.0);
  return pow(edge, 2.2);
}

vec3 shadePond(int theme, vec3 floorCol, vec2 uv, float caustic, float orb) {
  float distCenter = length((uv - 0.5) * vec2(1.0, uRes.y / uRes.x));
  if (theme == 1) {
    // Milky jade day pond
    vec3 base = mix(vec3(0.86, 0.96, 0.92), floorCol * 1.15, 0.38);
    base = mix(base, vec3(0.64, 0.85, 0.78), smoothstep(0.25, 0.85, distCenter));
    base += vec3(0.95, 1.0, 0.97) * caustic * 0.30;
    base += vec3(1.0, 1.0, 0.96) * orb * 0.45;
    return base;
  } else if (theme == 2) {
    // Rose quartz secret pond
    vec3 base = mix(vec3(0.24, 0.13, 0.18), floorCol * vec3(0.45, 0.25, 0.34), 0.42);
    base *= 1.0 - smoothstep(0.28, 0.85, distCenter) * 0.48;
    base += vec3(1.0, 0.82, 0.90) * caustic * 0.24;
    base += vec3(1.0, 0.88, 0.94) * orb * 0.26;
    return base;
  } else {
    // Deep teal night pond
    vec3 base = mix(vec3(0.11, 0.24, 0.25), floorCol * vec3(0.26, 0.44, 0.44), 0.40);
    base *= 1.0 - smoothstep(0.26, 0.86, distCenter) * 0.52;
    base += vec3(0.75, 0.95, 0.92) * caustic * 0.22;
    base += vec3(0.84, 0.97, 0.95) * orb * 0.22;
    return base;
  }
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float aspect = uRes.x / max(1.0, uRes.y);

  // Subtle ambient water wave distortion
  vec2 wave = vec2(
    sin(uv.y * 14.0 + uTime * 1.1) * 0.0022,
    cos(uv.x * 12.0 - uTime * 0.9) * 0.0022
  );

  // Interactive expanding ripple refraction
  float rippleHighlight = 0.0;
  for (int i = 0; i < 6; i++) {
    vec4 r = uRipples[i];
    if (r.w > 0.0) {
      vec2 dVec = (uv - r.xy) * vec2(aspect, 1.0);
      float dist = length(dVec);
      float radius = r.z * 0.38;
      float ring = exp(-pow((dist - radius) * 28.0, 2.0)) * max(0.0, 1.0 - r.z * 0.55) * r.w;
      wave += normalize(dVec + 0.0001) * ring * 0.012;
      rippleHighlight += ring * 0.32;
    }
  }

  // Cover-fit floor UV (zoom in on wide/tall viewports so UV stays inside 0..1)
  vec2 floorUv = (uv - 0.5) * vec2(min(1.0, aspect), min(1.0, 1.0 / aspect)) + 0.5 + wave;
  vec3 floorCol = texture(uFloor, clamp(floorUv, 0.0, 1.0)).rgb;

  // Dual-layer Voronoi caustics
  vec2 cUv = (uv + wave * 2.0) * vec2(aspect, 1.0) * 4.2;
  float c1 = voronoiCaustic(cUv, uTime);
  float c2 = voronoiCaustic(cUv * 1.45 + 3.1, -uTime * 0.75);
  float caustic = clamp(c1 * 0.65 + c2 * 0.55, 0.0, 1.0);

  // Moon / sun reflection at top-right
  float orbDist = length((uv - vec2(0.74, 0.16)) * vec2(aspect, 1.0));
  float orb = exp(-orbDist * orbDist * 18.0);

  vec3 col = shadePond(uTheme, floorCol, uv, caustic, orb);

  if (uWipe < 1.0) {
    vec3 prevCol = shadePond(uPrevTheme, floorCol, uv, caustic, orb);
    float d = length((uv - uWipeOrigin) * vec2(aspect, 1.0));
    float edge = uWipe * max(aspect, 1.0) * 1.45;
    float mask = smoothstep(edge - 0.04, edge + 0.04, d);
    col = mix(col, prevCol, mask);
  }

  col += vec3(0.92, 0.99, 0.98) * rippleHighlight;
  fragColor = vec4(col, 1.0);
}`;

const SPRITE_VS = `#version 300 es
in vec2 aUv; // 0..1 across quad

uniform vec2 uRes;
uniform vec2 uPos;     // pixel coords
uniform vec2 uSize;    // pixel width, height
uniform float uAngle;  // radians
uniform float uTime;
uniform float uPhase;
uniform float uBendAmp;
uniform vec2 uOffset;  // shadow offset in pixels

out vec2 vUv;

void main() {
  vUv = aUv;
  // Local coords: nose at x = -0.35 * uSize.x, tail at x = +0.65 * uSize.x
  float u = aUv.x;
  float xLocal = (u - 0.35) * uSize.x;
  float sway = sin(uTime * 4.5 + uPhase - u * 4.0) * uSize.y * uBendAmp * pow(u, 1.35);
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
uniform float uShadow; // 1.0 = shadow pass, 0.0 = normal
uniform float uOpacity;

void main() {
  vec4 tex = texture(uTex, vUv);
  if (tex.a < 0.01) discard;
  if (uShadow > 0.5) {
    fragColor = vec4(0.03, 0.09, 0.08, tex.a * 0.24);
  } else {
    fragColor = vec4(tex.rgb, tex.a * uOpacity);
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
  c.width = 24;
  c.height = 24;
  const g = c.getContext('2d');
  if (!g) return c;
  g.translate(12, 12);
  const grad = g.createLinearGradient(0, -8, 0, 8);
  grad.addColorStop(0, '#f3b7cb');
  grad.addColorStop(1, '#fcebf1');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, -8);
  g.bezierCurveTo(6, -2, 5, 5, 0, 8);
  g.bezierCurveTo(-5, 5, -6, -2, 0, -8);
  g.fill();
  return c;
}

interface WaterBackdropProps {
  theme: PondTheme;
  onToggleTheme: () => void;
  onRoseSecret: () => void;
}

export function WaterBackdrop({ theme, onToggleTheme, onRoseSecret }: WaterBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef<PondTheme>(theme);
  const toggleRef = useRef(onToggleTheme);
  const roseRef = useRef(onRoseSecret);

  themeRef.current = theme;
  toggleRef.current = onToggleTheme;
  roseRef.current = onRoseSecret;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true });
    if (!gl) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const waterProg = createProgram(gl, WATER_VS, WATER_FS);
    const spriteProg = createProgram(gl, SPRITE_VS, SPRITE_FS);
    if (!waterProg || !spriteProg) return;

    // Fullscreen quad VAO
    const quadVao = gl.createVertexArray();
    const quadBuf = gl.createBuffer();
    gl.bindVertexArray(quadVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const waterPosLoc = gl.getAttribLocation(waterProg, 'aPos');
    gl.enableVertexAttribArray(waterPosLoc);
    gl.vertexAttribPointer(waterPosLoc, 2, gl.FLOAT, false, 0, 0);

    // 40x8 subdivided bending mesh for smooth S-curving koi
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
      loadImg('/pond/lotus-pad.webp'),
      loadImg('/pond/lily-pad.webp'),
    ]).then(([floorImg, kohakuImg, goldImg, sankeImg, pinkImg, skyImg, lotusPadImg, lilyPadImg]) => {
      if (disposed) return;

      const floorTex = createTextureFromImage(gl, floorImg);
      const textures = {
        kohaku: { tex: createTextureFromImage(gl, kohakuImg), w: kohakuImg.naturalWidth || 480, h: kohakuImg.naturalHeight || 240 },
        gold: { tex: createTextureFromImage(gl, goldImg), w: goldImg.naturalWidth || 480, h: goldImg.naturalHeight || 240 },
        sanke: { tex: createTextureFromImage(gl, sankeImg), w: sankeImg.naturalWidth || 480, h: sankeImg.naturalHeight || 240 },
        pink: { tex: createTextureFromImage(gl, pinkImg), w: pinkImg.naturalWidth || 480, h: pinkImg.naturalHeight || 240 },
        sky: { tex: createTextureFromImage(gl, skyImg), w: skyImg.naturalWidth || 480, h: skyImg.naturalHeight || 240 },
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
        canvas.width = Math.round(vw * dpr);
        canvas.height = Math.round(vh * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
      };
      resize();

      const koiList: KoiInstance[] = [
        { x: 0.28, y: 0.16, angle: 0.25, baseSpeed: 0.015, boost: 0, length: 185, spriteKey: 'pink', phase: 0.2, turnRate: 0.14 },
        { x: 0.68, y: 0.18, angle: 2.85, baseSpeed: 0.014, boost: 0, length: 175, spriteKey: 'sky', phase: 1.4, turnRate: -0.13 },
        { x: 0.60, y: 0.30, angle: -2.6, baseSpeed: 0.016, boost: 0, length: 180, spriteKey: 'kohaku', phase: 2.8, turnRate: 0.15 },
        { x: 0.14, y: 0.48, angle: -1.1, baseSpeed: 0.014, boost: 0, length: 185, spriteKey: 'sanke', phase: 4.1, turnRate: -0.14 },
        { x: 0.28, y: 0.76, angle: -0.35, baseSpeed: 0.013, boost: 0, length: 176, spriteKey: 'gold', phase: 5.0, turnRate: 0.12 },
        { x: 0.76, y: 0.66, angle: 1.55, baseSpeed: 0.015, boost: 0, length: 182, spriteKey: 'kohaku', phase: 0.9, turnRate: -0.14 },
        { x: 0.56, y: 0.60, angle: -0.22, baseSpeed: 0.014, boost: 0, length: 165, spriteKey: 'pink', phase: 3.3, turnRate: 0.13 },
        { x: 0.44, y: 0.24, angle: 2.35, baseSpeed: 0.015, boost: 0, length: 160, spriteKey: 'sanke', phase: 2.1, turnRate: -0.15 },
      ];

      const petals: LoosePetal[] = [
        { x: 0.22, y: 0.36, rot: 0.4, vx: 0.003, vy: 0.002, vr: 0.15, scale: 1.0 },
        { x: 0.36, y: 0.25, rot: 1.2, vx: -0.002, vy: 0.003, vr: -0.1, scale: 0.85 },
        { x: 0.50, y: 0.67, rot: 2.1, vx: 0.002, vy: -0.002, vr: 0.12, scale: 1.05 },
        { x: 0.66, y: 0.66, rot: 0.8, vx: -0.003, vy: 0.002, vr: -0.14, scale: 0.9 },
        { x: 0.86, y: 0.55, rot: 1.9, vx: -0.002, vy: -0.002, vr: 0.1, scale: 0.85 },
      ];

      const ripples: Ripple[] = [];
      const pointer = { x: 0.5, y: 0.5, active: false };
      let lastRippleAt = 0;
      let lotusTaps = 0;

      const themeToInt = (t: PondTheme) => (t === 'day' ? 1 : t === 'rose' ? 2 : 0);
      let activeTheme = themeRef.current;
      let prevTheme = activeTheme;
      let wipeProgress = 1.0;
      let wipeOrigin: [number, number] = [0.74, 0.16];

      const onPointerMove = (e: PointerEvent) => {
        pointer.x = e.clientX / Math.max(1, vw);
        pointer.y = e.clientY / Math.max(1, vh);
        pointer.active = true;

        const now = performance.now();
        if (now - lastRippleAt > 220) {
          lastRippleAt = now;
          ripples.push({ x: pointer.x, y: pointer.y, birth: now * 0.001, strength: 0.45 });
          if (ripples.length > 6) ripples.shift();
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        const target = e.target as HTMLElement | null;
        if (target && target.closest('button, input, select, textarea, a, .sheet-card, .date-bar, .stat-tile, .heatmap-card, .modal-panel')) {
          return;
        }

        const px = e.clientX / Math.max(1, vw);
        const py = e.clientY / Math.max(1, vh);

        if (Math.hypot(px - 0.74, py - 0.16) < 0.12) {
          wipeOrigin = [px, py];
          toggleRef.current();
        }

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

        ripples.push({ x: px, y: py, birth: performance.now() * 0.001, strength: 1.0 });
        if (ripples.length > 6) ripples.shift();

        for (const koi of koiList) {
          const dx = koi.x - px;
          const dy = koi.y - py;
          const dist = Math.hypot(dx, dy);
          if (dist < 0.34) {
            koi.angle = Math.atan2(dy, dx);
            koi.boost = 0.052;
          }
        }
      };

      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });

      const start = performance.now();
      let lastTime = start;

      const uWaterFloor = gl.getUniformLocation(waterProg, 'uFloor');
      const uWaterRes = gl.getUniformLocation(waterProg, 'uRes');
      const uWaterTime = gl.getUniformLocation(waterProg, 'uTime');
      const uWaterTheme = gl.getUniformLocation(waterProg, 'uTheme');
      const uWaterPrevTheme = gl.getUniformLocation(waterProg, 'uPrevTheme');
      const uWaterWipe = gl.getUniformLocation(waterProg, 'uWipe');
      const uWaterWipeOrigin = gl.getUniformLocation(waterProg, 'uWipeOrigin');
      const uWaterRipples = gl.getUniformLocation(waterProg, 'uRipples');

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

        // 1. Water & pebble floor pass
        gl.disable(gl.BLEND);
        gl.useProgram(waterProg);
        gl.bindVertexArray(quadVao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, floorTex);
        gl.uniform1i(uWaterFloor, 0);
        gl.uniform2f(uWaterRes, vw, vh);
        gl.uniform1f(uWaterTime, t);
        gl.uniform1i(uWaterTheme, themeToInt(activeTheme));
        gl.uniform1i(uWaterPrevTheme, themeToInt(prevTheme));
        gl.uniform1f(uWaterWipe, wipeProgress);
        gl.uniform2f(uWaterWipeOrigin, wipeOrigin[0], wipeOrigin[1]);

        const rippleArr = new Float32Array(24);
        for (let i = 0; i < ripples.length && i < 6; i++) {
          const r = ripples[i];
          const age = nowSec - r.birth;
          rippleArr[i * 4] = r.x;
          rippleArr[i * 4 + 1] = r.y;
          rippleArr[i * 4 + 2] = age;
          rippleArr[i * 4 + 3] = age < 1.8 ? r.strength : 0.0;
        }
        gl.uniform4fv(uWaterRipples, rippleArr);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // 2. Sprites pass (Bending Koi + Lily Pads + Lotus + Petals)
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(spriteProg);
        gl.bindVertexArray(meshVao);
        gl.uniform2f(uSpRes, vw, vh);
        gl.uniform1f(uSpTime, t);
        gl.uniform1i(uSpTex, 0);

        const drawMeshSprite = (
          tex: WebGLTexture | null,
          px: number,
          py: number,
          w: number,
          h: number,
          angle: number,
          phase: number,
          bendAmp: number,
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

          if (withShadow) {
            gl.uniform2f(uSpOffset, 10, 16);
            gl.uniform1f(uSpShadow, 1.0);
            gl.uniform1f(uSpOpacity, 1.0);
            gl.drawElements(gl.TRIANGLES, meshIndices.length, gl.UNSIGNED_SHORT, 0);
          }

          gl.uniform2f(uSpOffset, 0, 0);
          gl.uniform1f(uSpShadow, 0.0);
          gl.uniform1f(uSpOpacity, opacity);
          gl.drawElements(gl.TRIANGLES, meshIndices.length, gl.UNSIGNED_SHORT, 0);
        };

        // Update & draw smooth GPU-bent butterfly koi
        for (const koi of koiList) {
          if (!reducedMotion) {
            koi.angle += Math.sin(t * 0.35 + koi.phase) * koi.turnRate * dt;
            if (pointer.active && koi.boost <= 0.005) {
              const dx = pointer.x - koi.x;
              const dy = pointer.y - koi.y;
              const dist = Math.hypot(dx, dy);
              if (dist > 0.06 && dist < 0.42) {
                const targetAngle = Math.atan2(dy, dx);
                const diff = Math.atan2(Math.sin(targetAngle - koi.angle), Math.cos(targetAngle - koi.angle));
                koi.angle += diff * dt * 0.38;
              }
            }
            const spd = koi.baseSpeed + koi.boost;
            koi.boost = Math.max(0, koi.boost - dt * 0.045);
            koi.x += Math.cos(koi.angle) * spd * dt;
            koi.y += Math.sin(koi.angle) * spd * dt;
            if (koi.x < -0.14) koi.x = 1.14;
            if (koi.x > 1.14) koi.x = -0.14;
            if (koi.y < -0.14) koi.y = 1.14;
            if (koi.y > 1.14) koi.y = -0.14;
          }

          const sp = textures[koi.spriteKey];
          const w = koi.length;
          const h = (sp.h / sp.w) * w;
          drawMeshSprite(sp.tex, koi.x * vw, koi.y * vh, w, h, koi.angle + Math.PI, koi.phase, 0.14, true, 0.94);
        }

        // Loose floating petals
        for (const p of petals) {
          if (!reducedMotion) {
            p.x = (p.x + p.vx * dt + 1) % 1;
            p.y = (p.y + p.vy * dt + 1) % 1;
            p.rot += p.vr * dt;
          }
          drawMeshSprite(petalTex, p.x * vw, p.y * vh, 18 * p.scale, 18 * p.scale, p.rot, 0, 0, false, 0.92);
        }

        // Lily pads & lotus blooms
        for (const pad of LILY_PLACEMENTS) {
          const sp = pad.type === 'lotus' ? textures.lotus : textures.lily;
          const px = pad.x * vw + Math.sin(t * 0.5 + pad.x * 10) * 3;
          const py = pad.y * vh + Math.cos(t * 0.42 + pad.y * 10) * 2.5;
          const w = pad.size;
          const h = (sp.h / sp.w) * w;
          drawMeshSprite(sp.tex, px, py, w, h, pad.rot, 0, 0, true, 1.0);
        }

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

  return <canvas ref={canvasRef} className="water-backdrop" aria-hidden="true" />;
}
