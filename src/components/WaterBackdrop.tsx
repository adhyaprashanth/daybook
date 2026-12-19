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

interface FoodPellet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  born: number;
  seed: number;
  eatProgress: number; // 0 = intact, 1 = completely nibbled away
  nibbledAt: number;
  eaten: boolean;
}

const LILY_PLACEMENTS = [
  { x: 0.04, y: 0.20, size: 118, rot: 0.3, type: 'lotus' as const },
  { x: 0.07, y: 0.74, size: 155, rot: -0.5, type: 'lily' as const },
  { x: 0.29, y: 0.88, size: 135, rot: 1.1, type: 'lily' as const },
  { x: 0.87, y: 0.65, size: 155, rot: -0.2, type: 'lotus' as const },
  { x: 0.80, y: 0.56, size: 125, rot: 1.8, type: 'lily' as const },
  { x: 0.96, y: 0.36, size: 128, rot: 2.3, type: 'lotus' as const },
];

const ORB_X = 0.80;
const ORB_Y = 0.23;

const QUAD_VS = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// 2D damped wave heightfield PDE (ping-pong simulation)
// Supports float RGBA16F (fast native linear) and packed 16-bit RGBA8 fallback
const WAVE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uPrev;
uniform vec2 uTexel;
uniform float uAspect;
uniform int uUseFloat;
uniform float uDamping;

// Continuous cursor wake segment (bottom-up UV)
uniform vec2 uSegA;
uniform vec2 uSegB;
uniform float uSegStrength;
uniform float uSegRadius;

// Crisp tap / click impulse (bottom-up UV)
uniform vec2 uDropPos;
uniform float uDropStrength;
uniform float uDropRadius;

// Subtle surface koi wake (bottom-up UV)
uniform vec2 uKoiWake[2];
uniform float uKoiWakeStr;

vec2 decodeState(vec4 c) {
  if (uUseFloat == 1) {
    return c.rg;
  }
  float hCurr = (c.r + c.g / 255.0 - 0.5) * 2.0;
  float hPrev = (c.b + c.a / 255.0 - 0.5) * 2.0;
  return vec2(hCurr, hPrev);
}

vec4 encodeState(float hCurr, float hPrev) {
  if (uUseFloat == 1) {
    return vec4(hCurr, hPrev, 0.0, 1.0);
  }
  float uc = clamp(hCurr * 0.5 + 0.5, 0.0, 1.0);
  float up = clamp(hPrev * 0.5 + 0.5, 0.0, 1.0);
  float hcHi = floor(uc * 255.0) / 255.0;
  float hcLo = fract(uc * 255.0);
  float hpHi = floor(up * 255.0) / 255.0;
  float hpLo = fract(up * 255.0);
  return vec4(hcHi, hcLo, hpHi, hpLo);
}

float distToSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec2 center = decodeState(texture(uPrev, vUv));
  float hC = center.x;
  float hPrev = center.y;

  float hL = decodeState(texture(uPrev, vUv - vec2(uTexel.x, 0.0))).x;
  float hR = decodeState(texture(uPrev, vUv + vec2(uTexel.x, 0.0))).x;
  float hD = decodeState(texture(uPrev, vUv - vec2(0.0, uTexel.y))).x;
  float hU = decodeState(texture(uPrev, vUv + vec2(0.0, uTexel.y))).x;

  // Unconditionally stable 2D discrete wave equation (alpha = 0.38 < 0.5)
  float laplacian = (hL + hR + hD + hU) - 4.0 * hC;
  float next = (2.0 * hC - hPrev + 0.38 * laplacian) * uDamping;

  vec2 p = vec2(vUv.x * uAspect, vUv.y);

  // Continuous cursor wake trough along pointer segment (zero discrete dots!)
  if (abs(uSegStrength) > 0.0001) {
    vec2 a = vec2(uSegA.x * uAspect, uSegA.y);
    vec2 b = vec2(uSegB.x * uAspect, uSegB.y);
    float d = distToSegment(p, a, b);
    next += exp(-(d * d) / (uSegRadius * uSegRadius)) * uSegStrength;
  }

  // Crisp tap / click splash producing glossy concentric multi-ring waves
  if (abs(uDropStrength) > 0.0001) {
    vec2 dp = vec2(uDropPos.x * uAspect, uDropPos.y);
    float d = length(p - dp);
    next += exp(-(d * d) / (uDropRadius * uDropRadius)) * uDropStrength;
  }

  // Ultra-gentle wake trailing surface koi
  if (abs(uKoiWakeStr) > 0.0001) {
    for (int i = 0; i < 2; i++) {
      vec2 kp = vec2(uKoiWake[i].x * uAspect, uKoiWake[i].y);
      float d = length(p - kp);
      next += exp(-(d * d) / (0.017 * 0.017)) * uKoiWakeStr;
    }
  }

  // Softly absorb wave energy near borders to prevent harsh edge reflections
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  next *= smoothstep(0.0, 0.045, edge);
  next = clamp(next, -0.95, 0.95);

  fragColor = encodeState(next, hC);
}`;

// Underwater FBO: softly blurred pond floor pebbles + procedural Voronoi sunlight caustics + sunbeams + theme wipe
const FLOOR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uFloor;
uniform vec2 uRes;
uniform float uTime;
uniform int uTheme;      // 0=night, 1=day, 2=rose
uniform int uPrevTheme;
uniform float uWipe;
uniform vec2 uWipeOrigin;

vec2 hash22(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}

// Organic cellular Voronoi caustic ridge network
float causticNet(vec2 p, float t) {
  vec2 n = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      o = 0.5 + 0.42 * sin(t * 0.58 + 6.28318 * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  float edge = sqrt(d2) - sqrt(d1);
  return smoothstep(0.22, 0.0, edge);
}

vec3 shadeFloor(int theme, vec3 floorCol, vec2 uv, float aspect, float caustics) {
  vec2 centered = (uv - 0.5) * vec2(aspect, 1.0);
  float distCenter = length(centered);
  vec2 sunVec = (uv - vec2(${ORB_X.toFixed(2)}, ${ORB_Y.toFixed(2)})) * vec2(aspect, 1.0);
  float sunPool = exp(-dot(sunVec, sunVec) * 2.1);

  if (theme == 1) {
    // Luminous sunlit celadon-jade day pond (matching Video_Project.mp4 00:00-00:09)
    vec3 warmPebble = mix(vec3(0.82, 0.90, 0.84), floorCol * vec3(1.06, 1.08, 1.02), 0.72);
    vec3 base = mix(vec3(0.75, 0.89, 0.84), warmPebble, 0.44);
    base = mix(base, vec3(0.55, 0.75, 0.70), smoothstep(0.32, 1.08, distCenter));
    base += vec3(0.12, 0.13, 0.07) * sunPool;

    // Softly curved ivory-cream sunlight caustics
    base += vec3(0.98, 1.0, 0.95) * caustics * (0.11 + 0.08 * sunPool);

    // Subtle diagonal volumetric sunbeams streaming softly down-left from the sun
    float beamAxis = (uv.x * aspect) * 0.74 + uv.y * 0.67;
    float ray1 = exp(-pow(beamAxis - 0.92, 2.0) * 14.0);
    float ray2 = exp(-pow(beamAxis - 1.24, 2.0) * 18.0);
    float rayFade = smoothstep(1.05, 0.05, uv.y) * smoothstep(0.0, 0.95, uv.x + 0.25);
    base += vec3(1.0, 0.99, 0.92) * (ray1 * 0.07 + ray2 * 0.045) * rayFade;
    return clamp(base, 0.0, 1.0);
  } else if (theme == 2) {
    // Rose quartz secret twilight pond
    vec3 base = mix(vec3(0.20, 0.11, 0.15), floorCol * vec3(0.30, 0.16, 0.22), 0.34);
    base = mix(base, vec3(0.10, 0.05, 0.08), smoothstep(0.30, 1.02, distCenter));
    base += vec3(0.45, 0.26, 0.34) * sunPool * 0.20;
    base += vec3(0.95, 0.78, 0.85) * caustics * 0.065;
    return clamp(base, 0.0, 1.0);
  } else {
    // Deep moody pine-slate night pond (matching Video_Project.mp4 00:11-00:16)
    vec3 darkPebble = floorCol * vec3(0.14, 0.25, 0.25);
    vec3 base = mix(vec3(0.062, 0.155, 0.162), darkPebble, 0.38);
    base = mix(base, vec3(0.028, 0.078, 0.088), smoothstep(0.28, 1.05, distCenter));
    base += vec3(0.09, 0.18, 0.18) * sunPool * 0.45;

    // Whisper-soft organic moonlit caustic wisps
    base += vec3(0.58, 0.80, 0.78) * caustics * (0.032 + 0.038 * sunPool);
    return clamp(base, 0.0, 1.0);
  }
}

void main() {
  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
  float aspect = uRes.x / max(1.0, uRes.y);

  // Seamless centered aspect-preserving cover fit (zero rectangular tile seam!)
  vec2 cover = aspect >= 1.0 ? vec2(1.0, 1.0 / aspect) : vec2(aspect, 1.0);
  vec2 floorUv = clamp((uv - 0.5) * cover + 0.5, 0.0, 1.0);
  vec3 floorCol = texture(uFloor, floorUv).rgb;

  // Domain-warped cellular caustics so ridges curve fluidly like real water
  vec2 cBase = uv * vec2(aspect, 1.0);
  vec2 warp = vec2(
    sin(cBase.y * 4.2 + uTime * 0.42) * 0.065 + cos(cBase.x * 2.8 - uTime * 0.32) * 0.04,
    cos(cBase.x * 3.9 - uTime * 0.36) * 0.065 + sin(cBase.y * 2.5 + uTime * 0.28) * 0.04
  );
  vec2 cPos = cBase + warp;
  float c1 = causticNet(cPos * 3.4 + vec2(uTime * 0.042, -uTime * 0.025), uTime * 0.72);
  float c2 = causticNet(cPos * 5.6 - vec2(uTime * 0.032, uTime * 0.038) + 2.7, uTime * 0.58);
  float caustics = smoothstep(0.08, 0.92, c1 * 0.65 + c2 * 0.35);

  vec3 col = shadeFloor(uTheme, floorCol, uv, aspect, caustics);

  // Circular ripple transition wipe expanding from click origin with bright crest edge
  if (uWipe < 1.0) {
    vec3 prevCol = shadeFloor(uPrevTheme, floorCol, uv, aspect, caustics);
    float d = length((uv - uWipeOrigin) * vec2(aspect, 1.0));
    float edge = uWipe * max(aspect, 1.0) * 1.48;
    float mask = smoothstep(edge - 0.025, edge + 0.025, d);
    col = mix(col, prevCol, mask);
    float ringGlow = exp(-pow((d - edge) * 34.0, 2.0)) * (1.0 - uWipe * 0.45);
    col += vec3(0.92, 0.98, 0.97) * ringGlow * 0.38;
  }

  fragColor = vec4(col, 1.0);
}`;

// Composites the underwater FBO with wave-sim normal refraction, glassy specular glints, and rippled sun/moon
const SURFACE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uScene;
uniform sampler2D uWave;
uniform vec2 uWaveSize;
uniform vec2 uRes;
uniform float uTime;
uniform int uTheme;
uniform int uUseFloat;

float decodeH(vec4 c) {
  if (uUseFloat == 1) return c.r;
  return (c.r + c.g / 255.0 - 0.5) * 2.0;
}

float sampleWaveH(vec2 uv) {
  if (uUseFloat == 1) {
    return texture(uWave, uv).r;
  }
  // Manual bilinear filter for packed 16-bit RGBA8 height
  vec2 p = uv * uWaveSize - 0.5;
  vec2 f = fract(p);
  vec2 base = (floor(p) + 0.5) / uWaveSize;
  vec2 tx = 1.0 / uWaveSize;
  float h00 = decodeH(texture(uWave, base));
  float h10 = decodeH(texture(uWave, base + vec2(tx.x, 0.0)));
  float h01 = decodeH(texture(uWave, base + vec2(0.0, tx.y)));
  float h11 = decodeH(texture(uWave, base + tx));
  return mix(mix(h00, h10, f.x), mix(h01, h11, f.x), f.y);
}

// Very soft ambient liquid breathing (never straight stripes)
float ambientSwell(vec2 uv, float t) {
  float a = sin(uv.x * 7.2 + sin(uv.y * 4.5 + t * 0.35) * 0.9 - t * 0.55);
  float b = cos(uv.y * 6.4 + cos(uv.x * 4.2 - t * 0.28) * 0.8 + t * 0.48);
  return (a + b) * 0.0045;
}

void main() {
  vec2 uvTop = vec2(vUv.x, 1.0 - vUv.y);
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 texel = 1.0 / uWaveSize;

  float hL = sampleWaveH(vUv - vec2(texel.x, 0.0));
  float hR = sampleWaveH(vUv + vec2(texel.x, 0.0));
  float hD = sampleWaveH(vUv - vec2(0.0, texel.y));
  float hU = sampleWaveH(vUv + vec2(0.0, texel.y));

  // Gradient from the 2D wave PDE simulation (bottom-up UV)
  vec2 simGrad = vec2(hR - hL, hU - hD);

  // Add subtle gentle breathing gradient so calm water still shimmers softly
  float eps = 0.012;
  vec2 ambP = uvTop * vec2(aspect, 1.0);
  float aC = ambientSwell(ambP, uTime);
  float aX = ambientSwell(ambP + vec2(eps, 0.0), uTime);
  float aY = ambientSwell(ambP + vec2(0.0, eps), uTime);
  vec2 ambGrad = vec2((aX - aC) / eps, -(aY - aC) / eps) * 0.08;

  vec2 grad = simGrad * 3.4 + ambGrad;
  float slope = length(simGrad);

  // Refract underwater FBO (pond floor + caustics + koi)
  vec2 refractedUv = clamp(vUv + grad * 0.022, 0.0, 1.0);
  vec3 col = texture(uScene, refractedUv).rgb;

  // Razor-fine silky liquid-glass normals for thinner ripple threads (matching Video_Project.mp4)
  vec3 N = normalize(vec3(-grad.x * 4.4, -grad.y * 4.4, 1.0));
  vec3 V = vec3(0.0, 0.0, 1.0);
  vec3 L1 = normalize(vec3(0.45, 0.58, 0.68));
  vec3 H1 = normalize(L1 + V);
  vec3 L2 = normalize(vec3(-0.55, -0.35, 0.76));
  vec3 H2 = normalize(L2 + V);

  float specSharp = pow(max(0.0, dot(N, H1)), 220.0);
  float specFill = pow(max(0.0, dot(N, H2)), 95.0);
  float rimSheen = pow(max(0.0, 1.0 - N.z), 2.3);

  float crestMask = clamp(slope * 24.0 + length(ambGrad) * 1.8, 0.0, 1.0);
  if (uTheme == 1) {
    // Thin sunlit warm-white glassy ripple threads
    col += vec3(1.0, 1.0, 0.96) * (specSharp * 0.78 + specFill * 0.22) * crestMask;
    col -= vec3(0.06, 0.09, 0.08) * clamp(-dot(simGrad, vec2(0.45, 0.58)) * 2.2, 0.0, 0.22);
  } else {
    // Thin silver-pearl moonlit ripple threads against dark troughs
    col += vec3(0.88, 0.97, 0.96) * (specSharp * 0.95 + specFill * 0.26 + rimSheen * 0.20) * crestMask;
    col *= 1.0 - clamp(-dot(simGrad, vec2(0.45, 0.58)) * 2.6, 0.0, 0.30);
  }

  // Subtle Moon / Sun reflection warped dynamically by real wave normals
  vec2 mUv = (uvTop - vec2(${ORB_X.toFixed(2)}, ${ORB_Y.toFixed(2)})) * vec2(aspect, 1.0);
  mUv += vec2(grad.x, -grad.y) * 0.032;
  float rippleSlice = 0.80 + 0.20 * sin(mUv.y * 190.0 + uTime * 2.2);

  if (uTheme != 1) {
    // Delicate tilted crescent moon reflection (matching Video_Project.mp4 00:11-00:16)
    float ang = -0.35;
    float cs = cos(ang);
    float sn = sin(ang);
    vec2 rUv = vec2(mUv.x * cs - mUv.y * sn, mUv.x * sn + mUv.y * cs);
    rUv.x += sin(rUv.y * 145.0 + uTime * 2.0) * 0.0022;
    float outerM = smoothstep(0.036, 0.025, length(rUv));
    float innerM = smoothstep(0.030, 0.020, length(rUv - vec2(-0.012, -0.004)));
    float crescent = clamp(outerM - innerM, 0.0, 1.0) * rippleSlice;
    float halo = exp(-dot(mUv, mUv) * 190.0) * 0.095;
    col += vec3(0.85, 0.95, 0.94) * (crescent * 0.54 + halo);
  } else {
    // Luminous warm sunlit reflection & soft radial glow (matching Video_Project.mp4 00:00-00:09)
    float sunCore = exp(-dot(mUv, mUv) * 780.0) * 0.52 * rippleSlice;
    float sunGlow = exp(-dot(mUv, mUv) * 72.0) * 0.20;
    col += vec3(1.0, 0.99, 0.93) * (sunCore + sunGlow);
  }

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const SPRITE_VS = `#version 300 es
layout(location = 0) in vec2 aUv;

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
    fragColor = vec4(0.02, 0.07, 0.07, tex.a * (0.22 - uDepth * 0.08));
  } else {
    vec3 submerged = mix(tex.rgb, uWaterTint, uDepth * 0.50);
    fragColor = vec4(submerged, tex.a * uOpacity * (1.0 - uDepth * 0.20));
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

function createTextureFromImage(
  gl: WebGL2RenderingContext,
  img: HTMLImageElement,
  repeat = false,
): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

function createWaveTarget(
  gl: WebGL2RenderingContext,
  w: number,
  h: number,
  useFloat: boolean,
): { fbo: WebGLFramebuffer; tex: WebGLTexture } | null {
  const fbo = gl.createFramebuffer();
  const tex = gl.createTexture();
  if (!fbo || !tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, useFloat ? gl.LINEAR : gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, useFloat ? gl.LINEAR : gl.NEAREST);
  if (useFloat) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  } else {
    // Initialize packed 16-bit RGBA8 heightfield to exact zero (0.5 -> 0x80, 0x00)
    const init = new Uint8Array(w * h * 4);
    for (let i = 0; i < init.length; i += 4) {
      init[i] = 128;
      init[i + 1] = 0;
      init[i + 2] = 128;
      init[i + 3] = 0;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, init);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  if (ok && useFloat) {
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!ok) {
    gl.deleteFramebuffer(fbo);
    gl.deleteTexture(tex);
    return null;
  }
  return { fbo, tex };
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
  onFeedKoi: () => void;
}

export function WaterBackdrop({ theme, onToggleTheme, onRoseSecret, onFeedKoi }: WaterBackdropProps) {
  const bgCanvasRef = useRef<HTMLCanvasElement>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef<PondTheme>(theme);
  const toggleRef = useRef(onToggleTheme);
  const roseRef = useRef(onRoseSecret);
  const feedRef = useRef(onFeedKoi);

  themeRef.current = theme;
  toggleRef.current = onToggleTheme;
  roseRef.current = onRoseSecret;
  feedRef.current = onFeedKoi;

  useEffect(() => {
    const bgCanvas = bgCanvasRef.current;
    const fgCanvas = fgCanvasRef.current;
    if (!bgCanvas || !fgCanvas) return;

    const gl = bgCanvas.getContext('webgl2', { alpha: false, antialias: true });
    const fgCtx = fgCanvas.getContext('2d');
    if (!gl || !fgCtx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasFloatExt = !!(
      gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')
    );

    const waveProg = createProgram(gl, QUAD_VS, WAVE_FS);
    const floorProg = createProgram(gl, QUAD_VS, FLOOR_FS);
    const surfaceProg = createProgram(gl, QUAD_VS, SURFACE_FS);
    const spriteProg = createProgram(gl, SPRITE_VS, SPRITE_FS);
    if (!waveProg || !floorProg || !surfaceProg || !spriteProg) return;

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

    // Offscreen underwater scene FBO for 2-pass refraction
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

      // Seamless aspect-preserving cover fit (no tile edge seams)
      const floorTex = createTextureFromImage(gl, floorImg, false);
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

      // Ping-pong 2D wave simulation targets (384px for finer, thinner silk ripples)
      let simW = 384;
      let simH = 240;
      let useFloat = hasFloatExt;
      let waveA: { fbo: WebGLFramebuffer; tex: WebGLTexture } | null = null;
      let waveB: { fbo: WebGLFramebuffer; tex: WebGLTexture } | null = null;
      let ping = 0;

      const rebuildWaveTargets = () => {
        if (waveA) {
          gl.deleteFramebuffer(waveA.fbo);
          gl.deleteTexture(waveA.tex);
        }
        if (waveB) {
          gl.deleteFramebuffer(waveB.fbo);
          gl.deleteTexture(waveB.tex);
        }
        const aspect = vw / Math.max(1, vh);
        if (aspect >= 1) {
          simW = 384;
          simH = Math.max(144, Math.round(384 / aspect));
        } else {
          simH = 384;
          simW = Math.max(144, Math.round(384 * aspect));
        }
        waveA = createWaveTarget(gl, simW, simH, useFloat);
        waveB = createWaveTarget(gl, simW, simH, useFloat);
        if (!waveA || !waveB) {
          if (waveA) {
            gl.deleteFramebuffer(waveA.fbo);
            gl.deleteTexture(waveA.tex);
          }
          if (waveB) {
            gl.deleteFramebuffer(waveB.fbo);
            gl.deleteTexture(waveB.tex);
          }
          useFloat = false;
          waveA = createWaveTarget(gl, simW, simH, false);
          waveB = createWaveTarget(gl, simW, simH, false);
        }
        ping = 0;
      };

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

        rebuildWaveTargets();
      };
      resize();

      // All 7 koi varieties across 3 depth levels (0.0=surface, 0.85=deep)
      const koiList: KoiInstance[] = [
        { x: 0.30, y: 0.28, angle: 0.22, speed: 0.012, length: 165, spriteKey: 'pink', phase: 0.2, curve: 0.04, depth: 0.72, surfaceHero: false },
        { x: 0.68, y: 0.26, angle: 2.85, speed: 0.011, length: 160, spriteKey: 'sky', phase: 1.5, curve: -0.04, depth: 0.78, surfaceHero: false },
        { x: 0.22, y: 0.78, angle: -0.35, speed: 0.012, length: 162, spriteKey: 'platinum', phase: 3.1, curve: -0.035, depth: 0.65, surfaceHero: false },
        { x: 0.50, y: 0.36, angle: 2.55, speed: 0.013, length: 168, spriteKey: 'tancho', phase: 2.0, curve: 0.045, depth: 0.42, surfaceHero: false },
        { x: 0.32, y: 0.66, angle: -0.55, speed: 0.013, length: 174, spriteKey: 'gold', phase: 4.4, curve: -0.04, depth: 0.35, surfaceHero: false },
        { x: 0.16, y: 0.44, angle: -0.55, speed: 0.013, length: 180, spriteKey: 'sanke', phase: 3.8, curve: 0.035, depth: 0.30, surfaceHero: false },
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

      const padOffsets: PadOffset[] = LILY_PLACEMENTS.map(() => ({ ox: 0, oy: 0, vx: 0, vy: 0 }));

      // Continuous pointer wake segment (queued per animation frame)
      const wake = {
        initialized: false,
        x: 0.5,
        y: 0.5,
        prevX: 0.5,
        prevY: 0.5,
        vx: 0,
        vy: 0,
        pendingSeg: false,
        segAX: 0.5,
        segAY: 0.5,
        segBX: 0.5,
        segBY: 0.5,
        segStr: 0,
      };

      const pendingDrop = { active: false, x: 0.5, y: 0.5, strength: -0.78, radius: 0.0085 };
      const pellets: FoodPellet[] = [];
      const koiNoticeAt = new Map<KoiInstance, number>();
      const koiPauseUntil = new Map<KoiInstance, number>();
      let lastFedAt = 0;
      let lotusTaps = 0;
      let lastTapAt = 0;
      let lastTapX = 0;
      let lastTapY = 0;
      let holdTimer = 0;
      let holdStartX = 0;
      let holdStartY = 0;

      const spawnFood = (cx: number, cy: number) => {
        const nowSec = performance.now() * 0.001;
        lastFedAt = nowSec;
        // Stagger notice delays so koi discover the food leisurely & naturally (not all at once!)
        koiList.forEach((k, idx) => {
          koiNoticeAt.set(k, nowSec + 0.35 + (idx % 3) * 0.38 + Math.random() * 0.25);
        });
        const count = 7;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + Math.random() * 0.6;
          const dist = 0.008 + Math.random() * 0.028;
          pellets.push({
            x: Math.min(0.95, Math.max(0.05, cx + Math.cos(ang) * dist)),
            y: Math.min(0.94, Math.max(0.08, cy + Math.sin(ang) * dist)),
            vx: Math.cos(ang) * (0.003 + Math.random() * 0.003),
            vy: Math.sin(ang) * (0.003 + Math.random() * 0.003),
            radius: 3.1 + Math.random() * 1.7,
            born: nowSec,
            seed: Math.random() * 10,
            eatProgress: 0,
            nibbledAt: -10,
            eaten: false,
          });
        }
        // Keep pellet pool reasonable even after playful repeated feeding
        if (pellets.length > 28) {
          pellets.splice(0, pellets.length - 28);
        }
        pendingDrop.active = true;
        pendingDrop.x = cx;
        pendingDrop.y = cy;
        pendingDrop.strength = -0.68;
        pendingDrop.radius = 0.009;
        feedRef.current();
      };

      const clearHold = () => {
        if (holdTimer) {
          window.clearTimeout(holdTimer);
          holdTimer = 0;
        }
      };

      const themeToInt = (t: PondTheme) => (t === 'day' ? 1 : t === 'rose' ? 2 : 0);
      let activeTheme = themeRef.current;
      let prevTheme = activeTheme;
      let wipeProgress = 1.0;
      let wipeOrigin: [number, number] = [ORB_X, ORB_Y];

      const onPointerMove = (e: PointerEvent) => {
        const px = e.clientX / Math.max(1, vw);
        const py = e.clientY / Math.max(1, vh);
        if (!wake.initialized) {
          wake.initialized = true;
          wake.x = px;
          wake.y = py;
          wake.prevX = px;
          wake.prevY = py;
          return;
        }
        const dx = px - wake.x;
        const dy = py - wake.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 0.0015 && dist < 0.25) {
          if (!wake.pendingSeg) {
            wake.segAX = wake.x;
            wake.segAY = wake.y;
          }
          wake.segBX = px;
          wake.segBY = py;
          const totalDist = Math.hypot(px - wake.segAX, py - wake.segAY);
          // Negative press pushes water down cleanly like a finger trailing across a pond
          wake.segStr = -Math.min(0.24, Math.max(0.055, totalDist * 2.8));
          wake.pendingSeg = true;
        }

        wake.vx = dx * 0.45 + wake.vx * 0.55;
        wake.vy = dy * 0.45 + wake.vy * 0.55;
        wake.prevX = wake.x;
        wake.prevY = wake.y;
        wake.x = px;
        wake.y = py;

        // Cancel press-and-hold feed if pointer moved meaningfully
        if (holdTimer && Math.hypot(px - holdStartX, py - holdStartY) > 0.03) {
          clearHold();
        }

        // Gently push nearby floating petals & fish food pellets along cursor current
        for (const p of petals) {
          const pdx = p.x - px;
          const pdy = p.y - py;
          const pd = Math.hypot(pdx, pdy);
          if (pd > 0.001 && pd < 0.14) {
            const push = (1 - pd / 0.14) * 0.0006;
            p.vx += (pdx / pd) * push + wake.vx * 0.008;
            p.vy += (pdy / pd) * push + wake.vy * 0.008;
          }
        }
        for (const fp of pellets) {
          const pdx = fp.x - px;
          const pdy = fp.y - py;
          const pd = Math.hypot(pdx, pdy);
          if (pd > 0.001 && pd < 0.11) {
            const push = (1 - pd / 0.11) * 0.0008;
            fp.vx += (pdx / pd) * push + wake.vx * 0.010;
            fp.vy += (pdy / pd) * push + wake.vy * 0.010;
          }
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        const target = e.target as HTMLElement | null;
        const isOrbHint = !!(target && target.closest('.pond-orb-hint'));
        if (
          !isOrbHint &&
          target &&
          target.closest('button, input, select, textarea, a, .sheet-card, .date-bar, .stat-tile, .heatmap-card, .modal-panel')
        ) {
          return;
        }

        const px = e.clientX / Math.max(1, vw);
        const py = e.clientY / Math.max(1, vh);
        const nowMs = performance.now();
        const isNearOrb = isOrbHint || Math.hypot(px - ORB_X, py - ORB_Y) < 0.09;

        // Clicking the Crescent Moon / Sun reflection triggers the circular wipe + ripple
        if (isNearOrb) {
          wipeOrigin = [px, py];
          if (!isOrbHint) {
            toggleRef.current();
          }
        }

        // Natural koi feeding: double-tap / double-click OR press-and-hold on open pond water (no button!)
        if (!isNearOrb) {
          if (nowMs - lastTapAt < 360 && Math.hypot(px - lastTapX, py - lastTapY) < 0.085) {
            clearHold();
            lastTapAt = 0;
            spawnFood(px, py);
            return;
          }
          lastTapAt = nowMs;
          lastTapX = px;
          lastTapY = py;
          holdStartX = px;
          holdStartY = py;
          clearHold();
          holdTimer = window.setTimeout(() => {
            holdTimer = 0;
            spawnFood(px, py);
          }, 450);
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

        // Nudge nearby lily pads & petals outward from the tap wave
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

        // Crisp pinpoint water drop impulse for taps/clicks -> thin multi-ring glassy ripples!
        pendingDrop.active = true;
        pendingDrop.x = px;
        pendingDrop.y = py;
        pendingDrop.strength = -0.78;
        pendingDrop.radius = 0.0085;
      };

      const onPointerLeave = () => {
        wake.initialized = false;
        wake.pendingSeg = false;
        clearHold();
      };

      const onPointerUp = () => {
        clearHold();
      };

      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
      window.addEventListener('pointerup', onPointerUp, { passive: true });
      window.addEventListener('pointercancel', onPointerUp, { passive: true });
      window.addEventListener('pointerleave', onPointerLeave, { passive: true });

      const start = performance.now();
      let lastTime = start;

      // Uniform locations: waveProg
      const uWvPrev = gl.getUniformLocation(waveProg, 'uPrev');
      const uWvTexel = gl.getUniformLocation(waveProg, 'uTexel');
      const uWvAspect = gl.getUniformLocation(waveProg, 'uAspect');
      const uWvUseFloat = gl.getUniformLocation(waveProg, 'uUseFloat');
      const uWvDamp = gl.getUniformLocation(waveProg, 'uDamping');
      const uWvSegA = gl.getUniformLocation(waveProg, 'uSegA');
      const uWvSegB = gl.getUniformLocation(waveProg, 'uSegB');
      const uWvSegStr = gl.getUniformLocation(waveProg, 'uSegStrength');
      const uWvSegRad = gl.getUniformLocation(waveProg, 'uSegRadius');
      const uWvDropPos = gl.getUniformLocation(waveProg, 'uDropPos');
      const uWvDropStr = gl.getUniformLocation(waveProg, 'uDropStrength');
      const uWvDropRad = gl.getUniformLocation(waveProg, 'uDropRadius');
      const uWvKoiWake = gl.getUniformLocation(waveProg, 'uKoiWake');
      const uWvKoiStr = gl.getUniformLocation(waveProg, 'uKoiWakeStr');

      // Uniform locations: floorProg
      const uFlFloor = gl.getUniformLocation(floorProg, 'uFloor');
      const uFlRes = gl.getUniformLocation(floorProg, 'uRes');
      const uFlTime = gl.getUniformLocation(floorProg, 'uTime');
      const uFlTheme = gl.getUniformLocation(floorProg, 'uTheme');
      const uFlPrev = gl.getUniformLocation(floorProg, 'uPrevTheme');
      const uFlWipe = gl.getUniformLocation(floorProg, 'uWipe');
      const uFlOrigin = gl.getUniformLocation(floorProg, 'uWipeOrigin');

      // Uniform locations: surfaceProg
      const uSfScene = gl.getUniformLocation(surfaceProg, 'uScene');
      const uSfWave = gl.getUniformLocation(surfaceProg, 'uWave');
      const uSfWaveSize = gl.getUniformLocation(surfaceProg, 'uWaveSize');
      const uSfRes = gl.getUniformLocation(surfaceProg, 'uRes');
      const uSfTime = gl.getUniformLocation(surfaceProg, 'uTime');
      const uSfTheme = gl.getUniformLocation(surfaceProg, 'uTheme');
      const uSfUseFloat = gl.getUniformLocation(surfaceProg, 'uUseFloat');

      // Uniform locations: spriteProg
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

      let simAccum = 0;

      const render = (now: number) => {
        if (disposed) return;
        const dt = Math.min(0.05, (now - lastTime) * 0.001);
        lastTime = now;
        const t = (now - start) * 0.001;

        if (themeRef.current !== activeTheme) {
          prevTheme = activeTheme;
          activeTheme = themeRef.current;
          wipeProgress = 0.0;
        }
        if (wipeProgress < 1.0) {
          wipeProgress = Math.min(1.0, wipeProgress + dt * 1.15);
        }

        // Smooth decay & lily pad spring physics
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

        // Update floating fish food pellets & calm koi swimming (only food attracts koi!)
        const nowSec = now * 0.001;
        for (let i = pellets.length - 1; i >= 0; i--) {
          const fp = pellets[i];
          if (fp.eaten || nowSec - fp.born > 28) {
            pellets.splice(i, 1);
            continue;
          }
          if (!reducedMotion) {
            fp.vx *= Math.pow(0.18, dt);
            fp.vy *= Math.pow(0.18, dt);
            fp.x = Math.min(0.96, Math.max(0.04, fp.x + fp.vx * dt + Math.sin(t * 0.8 + fp.seed) * 0.0005 * dt));
            fp.y = Math.min(0.95, Math.max(0.06, fp.y + fp.vy * dt + Math.cos(t * 0.7 + fp.seed) * 0.0004 * dt));
          }
        }

        const attractedSet = new Set<KoiInstance>();
        if (pellets.length > 0 && !reducedMotion) {
          // Pick up to 3 closest koi to gently curve toward floating food
          const cx = pellets.reduce((s, p) => s + p.x, 0) / pellets.length;
          const cy = pellets.reduce((s, p) => s + p.y, 0) / pellets.length;
          const ranked = [...koiList].sort(
            (a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy),
          );
          for (let i = 0; i < Math.min(3, ranked.length); i++) {
            attractedSet.add(ranked[i]);
          }
        }

        if (!reducedMotion) {
          for (const koi of koiList) {
            let speedMult = 1.0;
            const noticed = nowSec >= (koiNoticeAt.get(koi) ?? lastFedAt);
            const paused = nowSec < (koiPauseUntil.get(koi) ?? 0);
            if (attractedSet.has(koi) && pellets.length > 0 && noticed) {
              // Steer leisurely toward nearest floating pellet with graceful curving turns
              let nearest: FoodPellet | null = null;
              let bestDist = Infinity;
              for (const fp of pellets) {
                if (fp.eaten) continue;
                const d = Math.hypot(fp.x - koi.x, fp.y - koi.y);
                if (d < bestDist) {
                  bestDist = d;
                  nearest = fp;
                }
              }
              if (nearest) {
                if (paused) {
                  // Gentle coasting pause right after nibbling a pellet
                  koi.angle += koi.curve * 0.6 * dt;
                  speedMult = 0.58;
                } else {
                  const desired = Math.atan2(nearest.y - koi.y, nearest.x - koi.x);
                  const diff = ((desired - koi.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
                  const maxTurn = 0.88 * dt;
                  koi.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));

                  // Slow smoothly as snout approaches pellet to inspect & nibble gently
                  const snoutX = koi.x + Math.cos(koi.angle) * ((koi.length * 0.24) / Math.max(1, vw));
                  const snoutY = koi.y + Math.sin(koi.angle) * ((koi.length * 0.24) / Math.max(1, vh));
                  const snoutDist = Math.hypot(nearest.x - snoutX, nearest.y - snoutY);

                  if (snoutDist < 0.030) {
                    // Gradual nibbling: pellet shrinks slowly over ~0.65s instead of vanishing instantly
                    speedMult = 0.42;
                    nearest.eatProgress = Math.min(1, nearest.eatProgress + dt * 1.55);
                    if (nowSec - nearest.nibbledAt > 0.35 && !pendingDrop.active) {
                      nearest.nibbledAt = nowSec;
                      pendingDrop.active = true;
                      pendingDrop.x = nearest.x;
                      pendingDrop.y = nearest.y;
                      pendingDrop.strength = -0.28;
                      pendingDrop.radius = 0.008;
                    }
                    if (nearest.eatProgress >= 1) {
                      nearest.eaten = true;
                      koiPauseUntil.set(koi, nowSec + 0.72);
                    }
                  } else if (snoutDist < 0.075) {
                    speedMult = 0.72;
                  } else {
                    speedMult = 1.24;
                  }
                }
              }
            } else {
              koi.angle += koi.curve * dt;
            }
            koi.x += Math.cos(koi.angle) * koi.speed * speedMult * dt;
            koi.y += Math.sin(koi.angle) * koi.speed * speedMult * dt;
            if (koi.x < -0.15) koi.x = 1.15;
            if (koi.x > 1.15) koi.x = -0.15;
            if (koi.y < -0.15) koi.y = 1.15;
            if (koi.y > 1.15) koi.y = -0.15;
          }
        }

        // ---- PASS 0: Step 2D Wave Heightfield PDE (ping-pong at fixed ~60Hz step) ----
        const aspect = vw / Math.max(1, vh);
        if (waveA && waveB && !reducedMotion) {
          simAccum = Math.min(0.04, simAccum + dt);
          const stepDt = 1 / 60;
          let steps = 0;
          while (simAccum >= stepDt && steps < 2) {
            simAccum -= stepDt;
            steps++;
            const src = ping === 0 ? waveA : waveB;
            const dst = ping === 0 ? waveB : waveA;

            gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
            gl.viewport(0, 0, simW, simH);
            gl.disable(gl.BLEND);
            gl.useProgram(waveProg);
            gl.bindVertexArray(quadVao);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, src.tex);
            gl.uniform1i(uWvPrev, 0);
            gl.uniform2f(uWvTexel, 1 / simW, 1 / simH);
            gl.uniform1f(uWvAspect, aspect);
            gl.uniform1i(uWvUseFloat, useFloat ? 1 : 0);
            gl.uniform1f(uWvDamp, 0.990);

            // Inject continuous fine cursor wake segment in bottom-up UV
            if (wake.pendingSeg && steps === 1) {
              gl.uniform2f(uWvSegA, wake.segAX, 1.0 - wake.segAY);
              gl.uniform2f(uWvSegB, wake.segBX, 1.0 - wake.segBY);
              gl.uniform1f(uWvSegStr, wake.segStr);
              gl.uniform1f(uWvSegRad, 0.010);
              wake.pendingSeg = false;
            } else {
              gl.uniform1f(uWvSegStr, 0.0);
            }

            // Inject tap/click splash impulse in bottom-up UV
            if (pendingDrop.active && steps === 1) {
              gl.uniform2f(uWvDropPos, pendingDrop.x, 1.0 - pendingDrop.y);
              gl.uniform1f(uWvDropStr, pendingDrop.strength);
              gl.uniform1f(uWvDropRad, pendingDrop.radius);
              pendingDrop.active = false;
            } else {
              gl.uniform1f(uWvDropStr, 0.0);
            }

            // Whisper-soft surface wake trailing the two hero surface koi
            const heroKoi = koiList.filter((k) => k.surfaceHero);
            const kw = new Float32Array(4);
            for (let i = 0; i < 2; i++) {
              const hk = heroKoi[i];
              if (hk) {
                kw[i * 2] = hk.x;
                kw[i * 2 + 1] = 1.0 - hk.y;
              }
            }
            gl.uniform2fv(uWvKoiWake, kw);
            gl.uniform1f(uWvKoiStr, steps === 1 ? Math.sin(t * 2.8) * 0.008 - 0.006 : 0.0);

            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            ping = 1 - ping;
          }
        }

        const waterTint: [number, number, number] =
          activeTheme === 'day'
            ? [0.73, 0.87, 0.82]
            : activeTheme === 'rose'
              ? [0.20, 0.11, 0.15]
              : [0.06, 0.15, 0.16];

        // ---- PASS 1: Render Pond Floor + Voronoi Caustics + Deep/Mid Koi into offscreen FBO ----
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, bgCanvas.width, bgCanvas.height);
        gl.disable(gl.BLEND);
        gl.useProgram(floorProg);
        gl.bindVertexArray(quadVao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, floorTex);
        gl.uniform1i(uFlFloor, 0);
        gl.uniform2f(uFlRes, vw, vh);
        gl.uniform1f(uFlTime, t);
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

        const mobileScale = vw < 560 ? 0.62 : 1.0;
        const sortedKoi = [...koiList].sort((a, b) => b.depth - a.depth);
        for (const koi of sortedKoi) {
          if (koi.surfaceHero) continue;
          const sp = textures[koi.spriteKey];
          const w = koi.length * mobileScale * (1.0 - koi.depth * 0.14);
          const h = (sp.h / sp.w) * w;
          drawMeshSprite(sp.tex, koi.x * vw, koi.y * vh, w, h, koi.angle + Math.PI, koi.phase, 0.14, koi.depth, true, 0.94);
        }

        // ---- PASS 2: Refract Underwater FBO using Wave PDE Normals + Glossy Highlights + Moon/Sun ----
        const currentWave = ping === 0 ? waveA : waveB;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, bgCanvas.width, bgCanvas.height);
        gl.disable(gl.BLEND);
        gl.useProgram(surfaceProg);
        gl.bindVertexArray(quadVao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, sceneTex);
        gl.uniform1i(uSfScene, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, currentWave ? currentWave.tex : sceneTex);
        gl.uniform1i(uSfWave, 1);
        gl.uniform2f(uSfWaveSize, simW, simH);
        gl.uniform2f(uSfRes, vw, vh);
        gl.uniform1f(uSfTime, t);
        gl.uniform1i(uSfTheme, themeToInt(activeTheme));
        gl.uniform1i(uSfUseFloat, useFloat ? 1 : 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        // ---- PASS 3: Floating Lotus Petals ----
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(spriteProg);
        gl.bindVertexArray(meshVao);
        gl.uniform2f(uSpRes, vw, vh);
        gl.uniform1f(uSpTime, t);
        gl.uniform1i(uSpTex, 0);

        const petalScale = vw < 560 ? 0.72 : 1.0;
        for (const p of petals) {
          if (!reducedMotion) {
            p.vx = p.vx * 0.992 + 0.0005 * Math.cos(t * 0.3 + p.rot) * dt;
            p.vy = p.vy * 0.992 + 0.0004 * Math.sin(t * 0.25 + p.rot) * dt;
            p.x = (p.x + p.vx * dt + 1) % 1;
            p.y = (p.y + p.vy * dt + 1) % 1;
            p.rot += p.vr * dt;
          }
          drawMeshSprite(petalTex, p.x * vw, p.y * vh, 17 * p.scale * petalScale, 17 * p.scale * petalScale, p.rot, 0, 0, 0, true, 0.92);
        }

        // ---- PASS 4: Surface Koi weaving over hero letters, FOLLOWED BY Lily Pads & Lotuses ON TOP ----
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

        // Floating fish food pellets bobbing gently on water surface (shrink smoothly as nibbled!)
        for (const fp of pellets) {
          const age = Math.max(0, nowSec - fp.born);
          const fadeOut = (age > 23 ? Math.max(0, 1 - (age - 23) / 5) : 1) * (1 - fp.eatProgress * 0.65);
          const px = fp.x * vw;
          const py = fp.y * vh;
          const r = fp.radius * fgScale * Math.max(0.25, 1 - fp.eatProgress * 0.72);
          fgCtx.save();
          fgCtx.globalAlpha = fadeOut;
          // Soft meniscus ring right after pellet splashes in
          if (age < 1.1) {
            const mr = r + age * 22 * fgScale;
            fgCtx.strokeStyle = activeTheme === 'day'
              ? `rgba(255, 255, 252, ${(1 - age / 1.1) * 0.55})`
              : `rgba(215, 240, 236, ${(1 - age / 1.1) * 0.45})`;
            fgCtx.lineWidth = 1.2;
            fgCtx.beginPath();
            fgCtx.arc(px, py, mr, 0, Math.PI * 2);
            fgCtx.stroke();
          }
          // Subtle underwater shadow
          fgCtx.fillStyle = 'rgba(8, 20, 18, 0.30)';
          fgCtx.beginPath();
          fgCtx.arc(px + 2, py + 3, r * 1.02, 0, Math.PI * 2);
          fgCtx.fill();
          // Warm toasted-amber floating koi pellet
          const pg = fgCtx.createRadialGradient(px - r * 0.3, py - r * 0.3, r * 0.1, px, py, r);
          pg.addColorStop(0, '#f2c87e');
          pg.addColorStop(0.65, '#c48335');
          pg.addColorStop(1, '#7a4818');
          fgCtx.fillStyle = pg;
          fgCtx.beginPath();
          fgCtx.arc(px, py, r, 0, Math.PI * 2);
          fgCtx.fill();
          fgCtx.restore();
        }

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
        clearHold();
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
        window.removeEventListener('pointerleave', onPointerLeave);
        if (waveA) {
          gl.deleteFramebuffer(waveA.fbo);
          gl.deleteTexture(waveA.tex);
        }
        if (waveB) {
          gl.deleteFramebuffer(waveB.fbo);
          gl.deleteTexture(waveB.tex);
        }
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
