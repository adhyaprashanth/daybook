import { useEffect, useRef } from 'react';

interface KoiSpec {
  x: number;
  y: number;
  angle: number;
  speed: number;
  length: number;
  baseColor: string;
  bellyShade: string;
  patches: { t: number; offset: number; rx: number; ry: number; color: string }[];
  phase: number;
  turnRate: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

const LILY_CLUSTERS = [
  // Top-left cluster above dock
  { x: 0.25, y: 0.08, r: 42, notch: 0.5, lotus: false, lotusScale: 0 },
  { x: 0.31, y: 0.04, r: 34, notch: 2.1, lotus: false, lotusScale: 0 },
  { x: 0.31, y: 0.21, r: 38, notch: -0.9, lotus: true, lotusScale: 1.05 },
  { x: 0.24, y: 0.26, r: 44, notch: 1.4, lotus: false, lotusScale: 0 },
  { x: 0.16, y: 0.16, r: 30, notch: -2.2, lotus: false, lotusScale: 0 },
  // Bottom-left cluster below dock
  { x: 0.25, y: 0.88, r: 44, notch: -0.6, lotus: true, lotusScale: 1.1 },
  { x: 0.18, y: 0.93, r: 36, notch: 1.2, lotus: false, lotusScale: 0 },
  { x: 0.31, y: 0.94, r: 30, notch: 2.6, lotus: false, lotusScale: 0 },
];

const MAPLE_LEAVES = [
  { x: 0.12, y: 0.27, rot: 0.45, scale: 1.05 },
  { x: 0.89, y: 0.62, rot: -0.8, scale: 0.85 },
];

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Pre-renders the serene Kyoto pond bed: sunlit jade-aqua center gradient,
 * scattered smooth river pebbles, mossy corner boulders, and the weathered
 * wooden pier/dock on the left (without the fisherman).
 */
function renderPondBed(vw: number, vh: number, dpr: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(vw * dpr);
  c.height = Math.round(vh * dpr);
  const g = c.getContext('2d');
  if (!g) return c;

  g.save();
  g.scale(dpr, dpr);

  // Base pond water gradient: bright sunlit aquamarine center, deeper moss-teal edges
  const bg = g.createRadialGradient(vw * 0.54, vh * 0.48, vw * 0.08, vw * 0.5, vh * 0.5, vw * 0.72);
  bg.addColorStop(0, '#9bd4ca');
  bg.addColorStop(0.45, '#72b0a6');
  bg.addColorStop(0.8, '#4a7d74');
  bg.addColorStop(1, '#2d4d47');
  g.fillStyle = bg;
  g.fillRect(0, 0, vw, vh);

  const rand = seededRand(4219);

  // Smooth river pebbles scattered across the pond bed
  const pebbleCount = 190;
  for (let i = 0; i < pebbleCount; i++) {
    const px = rand() * vw;
    const py = rand() * vh;
    const distFromCenter = Math.hypot((px - vw * 0.55) / vw, (py - vh * 0.5) / vh);
    // Denser near edges/corners, sparser/softer in deep sunlit center
    if (distFromCenter < 0.22 && rand() > 0.35) continue;

    const rx = 12 + rand() * 26;
    const ry = rx * (0.65 + rand() * 0.25);
    const rot = rand() * Math.PI;
    const shade = 0.22 + Math.min(0.65, distFromCenter * 1.15);

    g.save();
    g.translate(px, py);
    g.rotate(rot);
    g.globalAlpha = shade;
    const pg = g.createRadialGradient(-rx * 0.28, -ry * 0.28, 1, 0, 0, rx);
    const hue = 152 + Math.floor(rand() * 24);
    const lightTop = 36 + Math.floor(rand() * 14);
    const lightBot = 16 + Math.floor(rand() * 10);
    pg.addColorStop(0, `hsl(${hue}, 22%, ${lightTop}%)`);
    pg.addColorStop(0.75, `hsl(${hue}, 20%, ${lightBot + 6}%)`);
    pg.addColorStop(1, `hsl(${hue}, 24%, ${lightBot}%)`);
    g.fillStyle = pg;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Large mossy corner & edge boulders (like the screenshot's top-left, top-right, bottom-left, bottom-right)
  const boulders = [
    { x: 0.04, y: 0.07, rx: 72, ry: 54, rot: 0.3, moss: true },
    { x: 0.11, y: 0.04, rx: 54, ry: 42, rot: -0.4, moss: true },
    { x: 0.02, y: 0.22, rx: 48, ry: 38, rot: 0.7, moss: false },
    { x: 0.96, y: 0.06, rx: 78, ry: 58, rot: -0.3, moss: true },
    { x: 0.88, y: 0.03, rx: 52, ry: 36, rot: 0.5, moss: true },
    { x: 0.97, y: 0.20, rx: 54, ry: 44, rot: 0.2, moss: false },
    { x: 0.04, y: 0.94, rx: 68, ry: 52, rot: -0.2, moss: true },
    { x: 0.14, y: 0.97, rx: 52, ry: 38, rot: 0.4, moss: false },
    { x: 0.95, y: 0.93, rx: 74, ry: 54, rot: -0.5, moss: true },
  ];

  for (const b of boulders) {
    const bx = b.x * vw;
    const by = b.y * vh;
    g.save();
    g.translate(bx, by);
    g.rotate(b.rot);

    // Shadow
    g.fillStyle = 'rgba(12, 26, 22, 0.45)';
    g.beginPath();
    g.ellipse(6, 8, b.rx, b.ry, 0, 0, Math.PI * 2);
    g.fill();

    // Stone body
    const sg = g.createRadialGradient(-b.rx * 0.3, -b.ry * 0.3, 4, 0, 0, b.rx);
    sg.addColorStop(0, b.moss ? '#677c58' : '#5b726a');
    sg.addColorStop(0.55, '#3b5049');
    sg.addColorStop(1, '#1f2e29');
    g.fillStyle = sg;
    g.beginPath();
    g.ellipse(0, 0, b.rx, b.ry, 0, 0, Math.PI * 2);
    g.fill();

    g.restore();
  }

  // Weathered wooden pier/dock on the left (matching screenshot, without the man)
  const dockW = Math.min(260, vw * 0.23);
  const dockH = Math.min(340, vh * 0.46);
  const dockY = vh * 0.5 - dockH * 0.5;

  if (vw > 520) {
    // Long shadow cast into the pond water
    g.fillStyle = 'rgba(14, 32, 28, 0.36)';
    g.beginPath();
    g.roundRect(0, dockY + 14, dockW + 18, dockH + 10, 6);
    g.fill();

    // Crossbeams underneath
    g.fillStyle = '#4f3f31';
    g.fillRect(0, dockY + 24, dockW - 10, 14);
    g.fillRect(0, dockY + dockH - 38, dockW - 10, 14);

    // Horizontal weathered wood planks
    const plankCount = 7;
    const gap = 4;
    const plankH = (dockH - gap * (plankCount - 1)) / plankCount;
    for (let i = 0; i < plankCount; i++) {
      const py = dockY + i * (plankH + gap);
      const pGrad = g.createLinearGradient(0, py, dockW, py);
      pGrad.addColorStop(0, '#7d6652');
      pGrad.addColorStop(0.5, '#967d66');
      pGrad.addColorStop(1, '#856e59');
      g.fillStyle = pGrad;
      g.beginPath();
      g.roundRect(-4, py, dockW + (i % 2 === 0 ? 4 : -2), plankH, 3);
      g.fill();

      // Subtle wood grain lines
      g.strokeStyle = 'rgba(54, 40, 28, 0.25)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, py + plankH * 0.35);
      g.lineTo(dockW - 12, py + plankH * 0.38);
      g.moveTo(10, py + plankH * 0.72);
      g.lineTo(dockW - 6, py + plankH * 0.68);
      g.stroke();

      // Nail dots
      g.fillStyle = 'rgba(42, 32, 24, 0.55)';
      g.beginPath();
      g.arc(dockW - 22, py + plankH * 0.28, 2, 0, Math.PI * 2);
      g.arc(dockW - 22, py + plankH * 0.72, 2, 0, Math.PI * 2);
      g.fill();
    }

    // Two round wooden pilings on the right edge of the dock
    const pilings = [
      { x: dockW - 6, y: dockY + 18 },
      { x: dockW - 6, y: dockY + dockH - 18 },
    ];
    for (const pil of pilings) {
      g.fillStyle = 'rgba(14, 32, 28, 0.35)';
      g.beginPath();
      g.arc(pil.x + 8, pil.y + 10, 14, 0, Math.PI * 2);
      g.fill();

      const pGrad = g.createRadialGradient(pil.x - 4, pil.y - 4, 2, pil.x, pil.y, 14);
      pGrad.addColorStop(0, '#a68c74');
      pGrad.addColorStop(0.7, '#6f5945');
      pGrad.addColorStop(1, '#4a392b');
      g.fillStyle = pGrad;
      g.beginPath();
      g.arc(pil.x, pil.y, 13, 0, Math.PI * 2);
      g.fill();
    }
  }

  g.restore();
  return c;
}

function createLilyPadSprite(radius: number, notchAngle: number): HTMLCanvasElement {
  const size = Math.ceil(radius * 2.5);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;

  const cx = size / 2;
  const cy = size / 2;

  // Soft underwater shadow
  g.save();
  g.translate(cx + 4, cy + 7);
  g.fillStyle = 'rgba(14, 34, 28, 0.32)';
  g.beginPath();
  g.arc(0, 0, radius, notchAngle + 0.28, notchAngle + Math.PI * 2 - 0.12);
  g.lineTo(0, 0);
  g.closePath();
  g.fill();
  g.restore();

  g.save();
  g.translate(cx, cy);
  const grad = g.createRadialGradient(-radius * 0.2, -radius * 0.25, radius * 0.08, 0, 0, radius);
  grad.addColorStop(0, '#8db866');
  grad.addColorStop(0.55, '#628f48');
  grad.addColorStop(0.92, '#446b33');
  grad.addColorStop(1, '#335226');

  g.fillStyle = grad;
  g.beginPath();
  const steps = 40;
  const startA = notchAngle + 0.26;
  const endA = notchAngle + Math.PI * 2 - 0.12;
  g.moveTo(0, 0);
  for (let i = 0; i <= steps; i++) {
    const a = startA + ((endA - startA) * i) / steps;
    const wobble = 1 + Math.sin(a * 7) * 0.025;
    g.lineTo(Math.cos(a) * radius * wobble, Math.sin(a) * radius * wobble);
  }
  g.closePath();
  g.fill();

  g.strokeStyle = 'rgba(210, 236, 172, 0.45)';
  g.lineWidth = 1.2;
  g.stroke();

  g.strokeStyle = 'rgba(195, 226, 152, 0.28)';
  g.lineWidth = 0.8;
  for (let i = 0; i < 11; i++) {
    const a = startA + 0.15 + ((endA - startA - 0.3) * i) / 10;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(
      Math.cos(a + 0.08) * radius * 0.5,
      Math.sin(a + 0.08) * radius * 0.5,
      Math.cos(a) * radius * 0.88,
      Math.sin(a) * radius * 0.88,
    );
    g.stroke();
  }
  g.restore();

  return c;
}

function createLotusSprite(scale: number): HTMLCanvasElement {
  const size = Math.ceil(68 * scale);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;

  g.save();
  g.translate(size / 2, size / 2);
  g.scale(scale, scale);

  g.fillStyle = 'rgba(18, 36, 26, 0.26)';
  g.beginPath();
  g.arc(2, 4, 22, 0, Math.PI * 2);
  g.fill();

  const drawPetalRing = (
    count: number,
    len: number,
    wid: number,
    offset: number,
    tipColor: string,
    baseColor: string,
  ) => {
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count + offset;
      g.save();
      g.rotate(a);
      const pGrad = g.createLinearGradient(0, 0, 0, -len);
      pGrad.addColorStop(0, baseColor);
      pGrad.addColorStop(0.55, '#f6d2dc');
      pGrad.addColorStop(1, tipColor);
      g.fillStyle = pGrad;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-wid, -len * 0.35, -wid * 0.7, -len * 0.85, 0, -len);
      g.bezierCurveTo(wid * 0.7, -len * 0.85, wid, -len * 0.35, 0, 0);
      g.fill();
      g.strokeStyle = 'rgba(186, 98, 124, 0.28)';
      g.lineWidth = 0.6;
      g.stroke();
      g.restore();
    }
  };

  drawPetalRing(8, 23, 7.8, 0, '#e383a0', '#fcedf1');
  drawPetalRing(8, 18, 6.4, Math.PI / 8, '#eb99b2', '#fff5f7');
  drawPetalRing(6, 12.5, 5.0, 0.2, '#f2b6c8', '#ffffff');

  const centerGrad = g.createRadialGradient(0, 0, 1, 0, 0, 6);
  centerGrad.addColorStop(0, '#ffe885');
  centerGrad.addColorStop(1, '#d99b26');
  g.fillStyle = centerGrad;
  g.beginPath();
  g.arc(0, 0, 5.4, 0, Math.PI * 2);
  g.fill();

  g.restore();
  return c;
}

function createMapleLeafSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d');
  if (!g) return c;

  g.save();
  g.translate(16, 16);
  const grad = g.createLinearGradient(-8, -8, 8, 8);
  grad.addColorStop(0, '#e25435');
  grad.addColorStop(1, '#b6341b');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, -11);
  g.lineTo(2.5, -4);
  g.lineTo(10, -6);
  g.lineTo(5, 0);
  g.lineTo(8, 7);
  g.lineTo(1, 4);
  g.lineTo(0, 10);
  g.lineTo(-1, 4);
  g.lineTo(-8, 7);
  g.lineTo(-5, 0);
  g.lineTo(-10, -6);
  g.lineTo(-2.5, -4);
  g.closePath();
  g.fill();
  g.restore();
  return c;
}

export function WaterBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Low-res offscreen canvas for bright sunlit caustic web
    const cw = 144;
    const ch = 96;
    const causticCanvas = document.createElement('canvas');
    causticCanvas.width = cw;
    causticCanvas.height = ch;
    const cctx = causticCanvas.getContext('2d');
    if (!cctx) return;
    const img = cctx.createImageData(cw, ch);
    const data = img.data;

    const padSprites = LILY_CLUSTERS.map((pad) => createLilyPadSprite(pad.r, pad.notch));
    const lotusSprites = LILY_CLUSTERS.map((pad) =>
      pad.lotus ? createLotusSprite(pad.lotusScale) : null,
    );
    const mapleSprite = createMapleLeafSprite();

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let pondBedCanvas = renderPondBed(vw, vh, dpr);

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      pondBedCanvas = renderPondBed(vw, vh, dpr);
    };
    resize();

    // 7 koi matching the screenshot's composition & varieties
    const koiList: KoiSpec[] = [
      // Top-center Kohaku (red & white)
      {
        x: 0.46,
        y: 0.24,
        angle: -2.85,
        speed: 0.015,
        length: 92,
        baseColor: '#faf7f2',
        bellyShade: '#d5d1ca',
        patches: [
          { t: 0.20, offset: -0.03, rx: 0.14, ry: 0.11, color: '#da4224' },
          { t: 0.44, offset: 0.04, rx: 0.16, ry: 0.11, color: '#e24e2f' },
          { t: 0.68, offset: -0.02, rx: 0.10, ry: 0.08, color: '#da4224' },
        ],
        phase: 0.3,
        turnRate: 0.14,
      },
      // Upper-right Sanke (white, orange, black)
      {
        x: 0.72,
        y: 0.19,
        angle: 0.25,
        speed: 0.014,
        length: 84,
        baseColor: '#f7f4ef',
        bellyShade: '#d2cec7',
        patches: [
          { t: 0.22, offset: 0.02, rx: 0.13, ry: 0.10, color: '#22252a' },
          { t: 0.45, offset: -0.03, rx: 0.13, ry: 0.10, color: '#de4d2a' },
          { t: 0.66, offset: 0.02, rx: 0.09, ry: 0.07, color: '#22252a' },
        ],
        phase: 1.8,
        turnRate: -0.13,
      },
      // Mid-right Kohaku
      {
        x: 0.68,
        y: 0.32,
        angle: 0.38,
        speed: 0.016,
        length: 86,
        baseColor: '#faf7f2',
        bellyShade: '#d6d2cb',
        patches: [
          { t: 0.22, offset: -0.02, rx: 0.14, ry: 0.11, color: '#e1572c' },
          { t: 0.50, offset: 0.03, rx: 0.13, ry: 0.10, color: '#24272c' },
          { t: 0.72, offset: -0.01, rx: 0.10, ry: 0.08, color: '#e1572c' },
        ],
        phase: 3.1,
        turnRate: 0.15,
      },
      // Right-side Showa (black, red, white)
      {
        x: 0.84,
        y: 0.46,
        angle: 1.05,
        speed: 0.013,
        length: 88,
        baseColor: '#f5f2ed',
        bellyShade: '#cfcbc4',
        patches: [
          { t: 0.24, offset: 0.01, rx: 0.16, ry: 0.12, color: '#d84122' },
          { t: 0.48, offset: -0.03, rx: 0.14, ry: 0.11, color: '#1e2126' },
          { t: 0.68, offset: 0.03, rx: 0.11, ry: 0.08, color: '#1e2126' },
        ],
        phase: 4.4,
        turnRate: -0.14,
      },
      // Far-right Golden Yamabuki
      {
        x: 0.94,
        y: 0.38,
        angle: 1.35,
        speed: 0.012,
        length: 82,
        baseColor: '#ecc048',
        bellyShade: '#c29424',
        patches: [{ t: 0.35, offset: 0.0, rx: 0.24, ry: 0.09, color: '#f7dc84' }],
        phase: 5.5,
        turnRate: 0.12,
      },
      // Bottom-center Golden koi
      {
        x: 0.74,
        y: 0.75,
        angle: -0.35,
        speed: 0.014,
        length: 78,
        baseColor: '#e7b941',
        bellyShade: '#bd8f20',
        patches: [{ t: 0.38, offset: 0.0, rx: 0.22, ry: 0.09, color: '#f5d87e' }],
        phase: 2.6,
        turnRate: -0.13,
      },
      // Bottom-right Silver Platinum Ogon
      {
        x: 0.91,
        y: 0.84,
        angle: -1.1,
        speed: 0.013,
        length: 86,
        baseColor: '#eef2f3',
        bellyShade: '#b8c3c7',
        patches: [{ t: 0.35, offset: 0.0, rx: 0.25, ry: 0.08, color: '#ffffff' }],
        phase: 0.9,
        turnRate: 0.11,
      },
    ];

    const ripples: Ripple[] = [];
    let lastRippleAt = 0;

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRippleAt > 180) {
        lastRippleAt = now;
        ripples.push({
          x: e.clientX / Math.max(1, vw),
          y: e.clientY / Math.max(1, vh),
          r: 4,
          alpha: 0.5,
        });
        if (ripples.length > 8) ripples.shift();
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const frameInterval = 1000 / 24;
    let rafId = 0;
    let lastDraw = 0;
    const start = performance.now();

    // Renders bright sunlit white-cyan caustic filaments with alpha for screen blending
    const drawCaustics = (t: number) => {
      for (let y = 0; y < ch; y++) {
        const ny = y * 0.095;
        for (let x = 0; x < cw; x++) {
          const nx = x * 0.095;
          const w1 = Math.sin(nx * 1.15 + t * 0.85 + Math.cos(ny * 0.9 - t * 0.55));
          const w2 = Math.sin(ny * 1.25 - t * 0.72 + Math.cos(nx * 1.05 + t * 0.62));
          const w3 = Math.sin((nx + ny) * 0.8 + t * 0.95);

          const raw = (w1 + w2 + w3) / 3;
          const ridge = Math.max(0, 1 - Math.abs(raw) * 2.5);
          const caustic = ridge * ridge * ridge;

          const idx = (y * cw + x) * 4;
          data[idx] = 228;
          data[idx + 1] = 252;
          data[idx + 2] = 248;
          data[idx + 3] = Math.min(200, Math.round(caustic * 210));
        }
      }
      cctx.putImageData(img, 0, 0);
    };

    const drawArticulatedKoi = (koi: KoiSpec, t: number) => {
      const px = koi.x * vw;
      const py = koi.y * vh;
      const len = koi.length;

      const segments = 9;
      const spineX: number[] = [];
      const spineY: number[] = [];
      const widths = [0.06, 0.13, 0.145, 0.135, 0.115, 0.085, 0.055, 0.032, 0.015];

      for (let i = 0; i < segments; i++) {
        const u = i / (segments - 1);
        const amp = Math.pow(u, 1.4) * len * 0.11;
        const wave = Math.sin(t * 4.2 + koi.phase - u * 3.4) * amp;
        spineX.push((0.38 - u) * len);
        spineY.push(wave);
      }

      const drawFin = (
        anchorIdx: number,
        side: 1 | -1,
        finLen: number,
        finWid: number,
        sweep: number,
      ) => {
        const ax = spineX[anchorIdx];
        const ay = spineY[anchorIdx];
        const flutter = Math.sin(t * 4.2 + koi.phase - 1.2) * 0.18 * side;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(side * sweep + flutter);
        ctx.fillStyle = 'rgba(255, 252, 246, 0.65)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-finLen * 0.5, side * finWid, -finLen, side * finWid * 0.45);
        ctx.quadraticCurveTo(-finLen * 0.55, 0, 0, 0);
        ctx.fill();
        ctx.restore();
      };

      const buildBodyPath = () => {
        ctx.beginPath();
        for (let i = 0; i < segments; i++) {
          const w = widths[i] * len;
          const x = spineX[i];
          const y = spineY[i] - w;
          if (i === 0) ctx.moveTo(spineX[0] + len * 0.04, spineY[0]);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(spineX[segments - 1], spineY[segments - 1]);
        for (let i = segments - 1; i >= 0; i--) {
          const w = widths[i] * len;
          ctx.lineTo(spineX[i], spineY[i] + w);
        }
        ctx.closePath();
      };

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(koi.angle);

      // Deep pond-bed shadow
      ctx.save();
      ctx.translate(9, 18);
      buildBodyPath();
      ctx.fillStyle = 'rgba(12, 28, 24, 0.34)';
      ctx.fill();
      ctx.restore();

      drawFin(2, -1, len * 0.22, len * 0.14, 0.72);
      drawFin(2, 1, len * 0.22, len * 0.14, 0.72);
      drawFin(5, -1, len * 0.13, len * 0.08, 0.62);
      drawFin(5, 1, len * 0.13, len * 0.08, 0.62);

      const tx = spineX[segments - 1];
      const ty = spineY[segments - 1];
      const tailSway = Math.sin(t * 4.2 + koi.phase - 4.0) * len * 0.09;
      ctx.fillStyle = 'rgba(255, 250, 244, 0.75)';
      ctx.beginPath();
      ctx.moveTo(tx + 2, ty);
      ctx.quadraticCurveTo(tx - len * 0.14, ty - len * 0.15 + tailSway, tx - len * 0.24, ty - len * 0.12 + tailSway);
      ctx.quadraticCurveTo(tx - len * 0.12, ty + tailSway * 0.5, tx - len * 0.24, ty + len * 0.12 + tailSway);
      ctx.quadraticCurveTo(tx - len * 0.14, ty + len * 0.15 + tailSway, tx + 2, ty);
      ctx.fill();

      ctx.save();
      buildBodyPath();
      const bodyGrad = ctx.createLinearGradient(0, -len * 0.15, 0, len * 0.15);
      bodyGrad.addColorStop(0, koi.bellyShade);
      bodyGrad.addColorStop(0.42, koi.baseColor);
      bodyGrad.addColorStop(1, koi.bellyShade);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.clip();

      for (const patch of koi.patches) {
        const idx = Math.min(segments - 1, Math.max(0, Math.round(patch.t * (segments - 1))));
        ctx.fillStyle = patch.color;
        ctx.beginPath();
        ctx.ellipse(
          spineX[idx],
          spineY[idx] + patch.offset * len,
          patch.rx * len,
          patch.ry * len,
          0.15,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(spineX[2], spineY[2]);
      ctx.lineTo(spineX[5], spineY[5]);
      ctx.stroke();

      ctx.restore();

      ctx.fillStyle = '#1b1d20';
      ctx.beginPath();
      ctx.arc(spineX[1] + len * 0.02, spineY[1] - len * 0.085, 1.7, 0, Math.PI * 2);
      ctx.arc(spineX[1] + len * 0.02, spineY[1] + len * 0.085, 1.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawFrame = (now: number, dt: number) => {
      const t = (now - start) * 0.001;

      drawCaustics(t);

      // 1. Static pond bed (pebbles, mossy boulders, left wooden dock)
      ctx.drawImage(pondBedCanvas, 0, 0);

      ctx.save();
      ctx.scale(dpr, dpr);

      // 2. Swimming koi fish
      for (const koi of koiList) {
        if (!reducedMotion) {
          koi.angle += Math.sin(t * 0.35 + koi.phase) * koi.turnRate * dt;
          koi.x += Math.cos(koi.angle) * koi.speed * dt;
          koi.y += Math.sin(koi.angle) * koi.speed * dt;
          if (koi.x < -0.12) koi.x = 1.12;
          if (koi.x > 1.12) koi.x = -0.12;
          if (koi.y < -0.12) koi.y = 1.12;
          if (koi.y > 1.12) koi.y = -0.12;
        }
        drawArticulatedKoi(koi, t);
      }

      // 3. Sunlit water caustic web shimmering over rocks & koi
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(causticCanvas, 0, 0, vw, vh);
      ctx.restore();

      // 4. Floating crimson maple leaves
      for (const leaf of MAPLE_LEAVES) {
        const lx = leaf.x * vw + Math.sin(t * 0.5 + leaf.rot) * 4;
        const ly = leaf.y * vh + Math.cos(t * 0.4 + leaf.rot) * 3;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(leaf.rot + Math.sin(t * 0.35) * 0.08);
        ctx.scale(leaf.scale, leaf.scale);
        ctx.drawImage(mapleSprite, -16, -16);
        ctx.restore();
      }

      // 5. Lily pads & pink lotus blossoms on surface
      for (let i = 0; i < LILY_CLUSTERS.length; i++) {
        const pad = LILY_CLUSTERS[i];
        const px = pad.x * vw + Math.sin(t * 0.55 + pad.x * 10) * 3;
        const py = pad.y * vh + Math.cos(t * 0.45 + pad.y * 10) * 2;
        const padSprite = padSprites[i];
        ctx.drawImage(padSprite, px - padSprite.width / 2, py - padSprite.height / 2);

        const lotus = lotusSprites[i];
        if (lotus) {
          ctx.drawImage(lotus, px - lotus.width / 2 + 4, py - lotus.height / 2 - 4);
        }
      }

      // 6. Pointer ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rip = ripples[i];
        rip.r += dt * 42;
        rip.alpha -= dt * 0.32;
        if (rip.alpha <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(255, 255, 255, ${rip.alpha.toFixed(2)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(rip.x * vw, rip.y * vh, rip.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const elapsed = now - lastDraw;
      if (elapsed >= frameInterval) {
        const dt = Math.min(0.1, elapsed * 0.001);
        lastDraw = now;
        drawFrame(now, dt);
      }
      rafId = requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (!document.hidden && !reducedMotion && !rafId) {
        lastDraw = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    drawFrame(start, 0.016);

    if (!reducedMotion) {
      lastDraw = start;
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return <canvas ref={canvasRef} className="water-backdrop" aria-hidden="true" />;
}
