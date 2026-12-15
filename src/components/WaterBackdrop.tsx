import { useEffect, useRef } from 'react';

interface KoiSpec {
  x: number;
  y: number;
  angle: number;
  speed: number;
  length: number;
  baseColor: string;
  midShade: string;
  bellyShade: string;
  patches: { t: number; offset: number; rx: number; ry: number; color: string; edgeColor: string }[];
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
  { x: 0.25, y: 0.08, r: 44, notch: 0.5, lotus: false, lotusScale: 0 },
  { x: 0.31, y: 0.04, r: 34, notch: 2.1, lotus: false, lotusScale: 0 },
  { x: 0.31, y: 0.21, r: 40, notch: -0.9, lotus: true, lotusScale: 1.1 },
  { x: 0.24, y: 0.26, r: 46, notch: 1.4, lotus: false, lotusScale: 0 },
  { x: 0.16, y: 0.16, r: 30, notch: -2.2, lotus: false, lotusScale: 0 },
  { x: 0.25, y: 0.88, r: 46, notch: -0.6, lotus: true, lotusScale: 1.15 },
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
 * Draws an organic irregular stone silhouette with 3D sunlit shading,
 * mineral speckle texture, and optional velvety moss cap.
 */
function drawOrganicRock(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  rand: () => number,
  options: { moss: boolean; alpha: number; hueBase: number },
) {
  const pts = 18;
  const radii: number[] = [];
  for (let i = 0; i < pts; i++) {
    radii.push(0.84 + rand() * 0.28);
  }

  const tracePath = () => {
    g.beginPath();
    for (let i = 0; i <= pts; i++) {
      const idx = i % pts;
      const nextIdx = (i + 1) % pts;
      const a0 = (idx / pts) * Math.PI * 2;
      const a1 = (nextIdx / pts) * Math.PI * 2;
      const x0 = Math.cos(a0) * rx * radii[idx];
      const y0 = Math.sin(a0) * ry * radii[idx];
      const x1 = Math.cos(a1) * rx * radii[nextIdx];
      const y1 = Math.sin(a1) * ry * radii[nextIdx];
      const mx = (x0 + x1) * 0.5;
      const my = (y0 + y1) * 0.5;
      if (i === 0) g.moveTo(mx, my);
      else g.quadraticCurveTo(x0, y0, mx, my);
    }
    g.closePath();
  };

  g.save();
  g.translate(cx, cy);
  g.rotate(rot);
  g.globalAlpha = options.alpha;

  // Ambient occlusion / cast shadow
  g.save();
  g.translate(rx * 0.1, ry * 0.14);
  tracePath();
  g.fillStyle = 'rgba(8, 20, 17, 0.55)';
  g.fill();
  g.restore();

  // Stone body with directional top-left sunlight
  g.save();
  tracePath();
  const sg = g.createRadialGradient(-rx * 0.32, -ry * 0.34, rx * 0.06, 0, 0, Math.max(rx, ry) * 1.1);
  const h = options.hueBase;
  sg.addColorStop(0, `hsl(${h}, 18%, 48%)`);
  sg.addColorStop(0.45, `hsl(${h}, 20%, 31%)`);
  sg.addColorStop(0.82, `hsl(${h}, 22%, 20%)`);
  sg.addColorStop(1, `hsl(${h}, 25%, 13%)`);
  g.fillStyle = sg;
  g.fill();
  g.clip();

  // Mineral grain speckles inside the rock
  const speckles = Math.min(45, Math.floor((rx * ry) / 45));
  for (let s = 0; s < speckles; s++) {
    const sx = (rand() - 0.5) * rx * 1.6;
    const sy = (rand() - 0.5) * ry * 1.6;
    const sr = 0.8 + rand() * 2.2;
    g.fillStyle = rand() > 0.5 ? 'rgba(220, 235, 225, 0.12)' : 'rgba(10, 18, 16, 0.18)';
    g.beginPath();
    g.arc(sx, sy, sr, 0, Math.PI * 2);
    g.fill();
  }

  // Velvety moss clusters on top-left sunlit face
  if (options.moss) {
    const tufts = 14;
    for (let m = 0; m < tufts; m++) {
      const mx = -rx * 0.25 + (rand() - 0.5) * rx * 0.85;
      const my = -ry * 0.25 + (rand() - 0.5) * ry * 0.75;
      const mr = rx * (0.14 + rand() * 0.16);
      const mg = g.createRadialGradient(mx - mr * 0.2, my - mr * 0.2, 1, mx, my, mr);
      mg.addColorStop(0, 'rgba(132, 168, 86, 0.72)');
      mg.addColorStop(0.6, 'rgba(84, 120, 56, 0.58)');
      mg.addColorStop(1, 'rgba(48, 76, 36, 0)');
      g.fillStyle = mg;
      g.beginPath();
      g.arc(mx, my, mr, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Subtle rim highlight
  tracePath();
  g.strokeStyle = 'rgba(205, 232, 220, 0.18)';
  g.lineWidth = 1.4;
  g.stroke();

  g.restore();
  g.restore();
}

function renderPondBed(vw: number, vh: number, dpr: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(vw * dpr);
  c.height = Math.round(vh * dpr);
  const g = c.getContext('2d');
  if (!g) return c;

  g.save();
  g.scale(dpr, dpr);

  // Deep sunlit Kyoto pond water gradient
  const bg = g.createRadialGradient(vw * 0.54, vh * 0.48, vw * 0.06, vw * 0.5, vh * 0.5, vw * 0.74);
  bg.addColorStop(0, '#a2dbd0');
  bg.addColorStop(0.42, '#73b3a8');
  bg.addColorStop(0.78, '#467a70');
  bg.addColorStop(1, '#26443e');
  g.fillStyle = bg;
  g.fillRect(0, 0, vw, vh);

  const rand = seededRand(7331);

  // Layered smooth river pebbles across the pond bed
  for (let i = 0; i < 165; i++) {
    const px = rand() * vw;
    const py = rand() * vh;
    const distFromCenter = Math.hypot((px - vw * 0.54) / vw, (py - vh * 0.48) / vh);
    if (distFromCenter < 0.24 && rand() > 0.25) continue;

    const rx = 13 + rand() * 24;
    const ry = rx * (0.65 + rand() * 0.24);
    const alpha = 0.25 + Math.min(0.65, distFromCenter * 1.1);
    drawOrganicRock(g, px, py, rx, ry, rand() * Math.PI, rand, {
      moss: distFromCenter > 0.42 && rand() > 0.65,
      alpha,
      hueBase: 154 + Math.floor(rand() * 22),
    });
  }

  // Mossy perimeter boulders
  const boulders = [
    { x: 0.04, y: 0.07, rx: 78, ry: 58, rot: 0.3, moss: true },
    { x: 0.12, y: 0.03, rx: 56, ry: 42, rot: -0.4, moss: true },
    { x: 0.02, y: 0.21, rx: 52, ry: 40, rot: 0.7, moss: true },
    { x: 0.96, y: 0.06, rx: 82, ry: 60, rot: -0.3, moss: true },
    { x: 0.88, y: 0.03, rx: 54, ry: 38, rot: 0.5, moss: true },
    { x: 0.97, y: 0.20, rx: 56, ry: 44, rot: 0.2, moss: false },
    { x: 0.04, y: 0.94, rx: 72, ry: 54, rot: -0.2, moss: true },
    { x: 0.14, y: 0.97, rx: 54, ry: 40, rot: 0.4, moss: true },
    { x: 0.95, y: 0.93, rx: 78, ry: 58, rot: -0.5, moss: true },
  ];

  for (const b of boulders) {
    drawOrganicRock(g, b.x * vw, b.y * vh, b.rx, b.ry, b.rot, rand, {
      moss: b.moss,
      alpha: 0.95,
      hueBase: 158,
    });
  }

  // Weathered wooden pier/dock on the left (without the man)
  const dockW = Math.min(255, vw * 0.23);
  const dockH = Math.min(340, vh * 0.46);
  const dockY = vh * 0.5 - dockH * 0.5;

  if (vw > 520) {
    g.fillStyle = 'rgba(12, 28, 24, 0.42)';
    g.beginPath();
    g.roundRect(0, dockY + 14, dockW + 18, dockH + 10, 6);
    g.fill();

    g.fillStyle = '#4c3b2d';
    g.fillRect(0, dockY + 24, dockW - 10, 14);
    g.fillRect(0, dockY + dockH - 38, dockW - 10, 14);

    const plankCount = 7;
    const gap = 4;
    const plankH = (dockH - gap * (plankCount - 1)) / plankCount;
    for (let i = 0; i < plankCount; i++) {
      const py = dockY + i * (plankH + gap);
      const pGrad = g.createLinearGradient(0, py, dockW, py);
      pGrad.addColorStop(0, '#7a6350');
      pGrad.addColorStop(0.55, '#967c65');
      pGrad.addColorStop(1, '#826b56');
      g.fillStyle = pGrad;
      g.beginPath();
      g.roundRect(-4, py, dockW + (i % 2 === 0 ? 4 : -2), plankH, 3);
      g.fill();

      g.strokeStyle = 'rgba(50, 36, 24, 0.28)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, py + plankH * 0.34);
      g.lineTo(dockW - 12, py + plankH * 0.37);
      g.moveTo(10, py + plankH * 0.72);
      g.lineTo(dockW - 6, py + plankH * 0.68);
      g.stroke();

      g.fillStyle = 'rgba(40, 30, 22, 0.58)';
      g.beginPath();
      g.arc(dockW - 22, py + plankH * 0.28, 2, 0, Math.PI * 2);
      g.arc(dockW - 22, py + plankH * 0.72, 2, 0, Math.PI * 2);
      g.fill();
    }

    const pilings = [
      { x: dockW - 6, y: dockY + 18 },
      { x: dockW - 6, y: dockY + dockH - 18 },
    ];
    for (const pil of pilings) {
      g.fillStyle = 'rgba(12, 28, 24, 0.38)';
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
  const rand = seededRand(Math.round(radius * 100 + notchAngle * 50));

  // Soft cast shadow on water
  g.save();
  g.translate(cx + 4, cy + 7);
  g.fillStyle = 'rgba(12, 32, 26, 0.36)';
  g.beginPath();
  g.arc(0, 0, radius, notchAngle + 0.28, notchAngle + Math.PI * 2 - 0.12);
  g.lineTo(0, 0);
  g.closePath();
  g.fill();
  g.restore();

  g.save();
  g.translate(cx, cy);

  const tracePad = () => {
    g.beginPath();
    const steps = 44;
    const startA = notchAngle + 0.24;
    const endA = notchAngle + Math.PI * 2 - 0.1;
    g.moveTo(0, 0);
    for (let i = 0; i <= steps; i++) {
      const a = startA + ((endA - startA) * i) / steps;
      const wobble = 1 + Math.sin(a * 6) * 0.025 + Math.cos(a * 11) * 0.012;
      g.lineTo(Math.cos(a) * radius * wobble, Math.sin(a) * radius * wobble);
    }
    g.closePath();
  };

  tracePad();
  const grad = g.createRadialGradient(-radius * 0.22, -radius * 0.25, radius * 0.06, 0, 0, radius);
  grad.addColorStop(0, '#96c26e');
  grad.addColorStop(0.5, '#649249');
  grad.addColorStop(0.88, '#466f35');
  grad.addColorStop(1, '#315025');
  g.fillStyle = grad;
  g.fill();

  g.save();
  tracePad();
  g.clip();

  // Natural botanical mottling
  for (let i = 0; i < 10; i++) {
    const mx = (rand() - 0.5) * radius * 1.4;
    const my = (rand() - 0.5) * radius * 1.4;
    const mr = radius * (0.18 + rand() * 0.2);
    g.fillStyle = rand() > 0.5 ? 'rgba(166, 206, 114, 0.14)' : 'rgba(34, 58, 24, 0.16)';
    g.beginPath();
    g.arc(mx, my, mr, 0, Math.PI * 2);
    g.fill();
  }

  // Forked radial veins
  const startA = notchAngle + 0.34;
  const endA = notchAngle + Math.PI * 2 - 0.2;
  g.strokeStyle = 'rgba(202, 232, 156, 0.34)';
  g.lineWidth = 0.9;
  for (let i = 0; i < 13; i++) {
    const a = startA + ((endA - startA) * i) / 12;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(
      Math.cos(a + 0.07) * radius * 0.52,
      Math.sin(a + 0.07) * radius * 0.52,
      Math.cos(a) * radius * 0.92,
      Math.sin(a) * radius * 0.92,
    );
    g.stroke();
  }

  g.restore();

  // Crisp sunlit leaf rim
  tracePad();
  g.strokeStyle = 'rgba(218, 242, 180, 0.45)';
  g.lineWidth = 1.1;
  g.stroke();

  g.restore();
  return c;
}

function createLotusSprite(scale: number): HTMLCanvasElement {
  const size = Math.ceil(74 * scale);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;

  g.save();
  g.translate(size / 2, size / 2);
  g.scale(scale, scale);

  // Soft cast shadow onto the lily pad
  g.fillStyle = 'rgba(16, 34, 22, 0.34)';
  g.beginPath();
  g.arc(2.5, 4.5, 23, 0, Math.PI * 2);
  g.fill();

  const drawPetalRing = (
    count: number,
    len: number,
    wid: number,
    offset: number,
    tipColor: string,
    midColor: string,
    baseColor: string,
  ) => {
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count + offset;
      g.save();
      g.rotate(a);

      // Soft ambient occlusion shadow under each petal
      g.fillStyle = 'rgba(92, 32, 52, 0.22)';
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-wid * 1.05, -len * 0.35, -wid * 0.75, -len * 0.85, 1.5, -len + 1.5);
      g.bezierCurveTo(wid * 0.75, -len * 0.85, wid * 1.05, -len * 0.35, 0, 0);
      g.fill();

      const pGrad = g.createLinearGradient(0, 0, 0, -len);
      pGrad.addColorStop(0, baseColor);
      pGrad.addColorStop(0.5, midColor);
      pGrad.addColorStop(1, tipColor);
      g.fillStyle = pGrad;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-wid, -len * 0.35, -wid * 0.7, -len * 0.86, 0, -len);
      g.bezierCurveTo(wid * 0.7, -len * 0.86, wid, -len * 0.35, 0, 0);
      g.fill();

      // Delicate central petal vein
      g.strokeStyle = 'rgba(182, 82, 114, 0.28)';
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(0, -2);
      g.lineTo(0, -len * 0.88);
      g.stroke();

      g.restore();
    }
  };

  // 3 rich overlapping petal rings (26 petals total)
  drawPetalRing(10, 24, 7.6, 0, '#d86d91', '#f4c0d1', '#fdeef3');
  drawPetalRing(9, 18.5, 6.4, Math.PI / 10, '#e588a7', '#f8d7e2', '#fff7f9');
  drawPetalRing(7, 13, 5.0, 0.25, '#eea5be', '#fce8ee', '#ffffff');

  // Golden stamen halo + seed pod
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI * 2) / 16;
    g.strokeStyle = '#f6c84c';
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
    g.lineTo(Math.cos(a) * 7.2, Math.sin(a) * 7.2);
    g.stroke();
  }

  const centerGrad = g.createRadialGradient(-1, -1, 0.5, 0, 0, 5);
  centerGrad.addColorStop(0, '#ffe885');
  centerGrad.addColorStop(0.7, '#e2a62b');
  centerGrad.addColorStop(1, '#b57b14');
  g.fillStyle = centerGrad;
  g.beginPath();
  g.arc(0, 0, 4.4, 0, Math.PI * 2);
  g.fill();

  g.restore();
  return c;
}

function createMapleLeafSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 34;
  c.height = 34;
  const g = c.getContext('2d');
  if (!g) return c;

  g.save();
  g.translate(17, 17);
  g.fillStyle = 'rgba(16, 34, 28, 0.25)';
  g.beginPath();
  g.arc(2, 3, 9, 0, Math.PI * 2);
  g.fill();

  const grad = g.createLinearGradient(-9, -9, 9, 9);
  grad.addColorStop(0, '#ea5c3a');
  grad.addColorStop(1, '#b33018');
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

    const koiList: KoiSpec[] = [
      {
        x: 0.46,
        y: 0.24,
        angle: -2.85,
        speed: 0.015,
        length: 96,
        baseColor: '#faf7f2',
        midShade: '#ebe6de',
        bellyShade: '#c6c0b7',
        patches: [
          { t: 0.20, offset: -0.03, rx: 0.15, ry: 0.11, color: '#dc4424', edgeColor: '#b32d14' },
          { t: 0.44, offset: 0.04, rx: 0.16, ry: 0.11, color: '#e45230', edgeColor: '#b83217' },
          { t: 0.68, offset: -0.02, rx: 0.10, ry: 0.08, color: '#dc4424', edgeColor: '#b32d14' },
        ],
        phase: 0.3,
        turnRate: 0.14,
      },
      {
        x: 0.72,
        y: 0.19,
        angle: 0.25,
        speed: 0.014,
        length: 88,
        baseColor: '#f7f4ef',
        midShade: '#e7e2da',
        bellyShade: '#c4bfb6',
        patches: [
          { t: 0.22, offset: 0.02, rx: 0.13, ry: 0.10, color: '#24272c', edgeColor: '#101215' },
          { t: 0.45, offset: -0.03, rx: 0.13, ry: 0.10, color: '#e04f2a', edgeColor: '#b33214' },
          { t: 0.66, offset: 0.02, rx: 0.09, ry: 0.07, color: '#24272c', edgeColor: '#101215' },
        ],
        phase: 1.8,
        turnRate: -0.13,
      },
      {
        x: 0.68,
        y: 0.32,
        angle: 0.38,
        speed: 0.016,
        length: 90,
        baseColor: '#faf7f2',
        midShade: '#ebe6de',
        bellyShade: '#c6c0b7',
        patches: [
          { t: 0.22, offset: -0.02, rx: 0.14, ry: 0.11, color: '#e1572c', edgeColor: '#b83714' },
          { t: 0.50, offset: 0.03, rx: 0.13, ry: 0.10, color: '#24272c', edgeColor: '#101215' },
          { t: 0.72, offset: -0.01, rx: 0.10, ry: 0.08, color: '#e1572c', edgeColor: '#b83714' },
        ],
        phase: 3.1,
        turnRate: 0.15,
      },
      {
        x: 0.84,
        y: 0.46,
        angle: 1.05,
        speed: 0.013,
        length: 92,
        baseColor: '#f5f2ed',
        midShade: '#e5e0d8',
        bellyShade: '#c0bbb2',
        patches: [
          { t: 0.24, offset: 0.01, rx: 0.16, ry: 0.12, color: '#d84122', edgeColor: '#ab2a10' },
          { t: 0.48, offset: -0.03, rx: 0.14, ry: 0.11, color: '#1e2126', edgeColor: '#0e1013' },
          { t: 0.68, offset: 0.03, rx: 0.11, ry: 0.08, color: '#1e2126', edgeColor: '#0e1013' },
        ],
        phase: 4.4,
        turnRate: -0.14,
      },
      {
        x: 0.94,
        y: 0.38,
        angle: 1.35,
        speed: 0.012,
        length: 84,
        baseColor: '#f2c852',
        midShade: '#dda932',
        bellyShade: '#ae7f19',
        patches: [{ t: 0.35, offset: 0.0, rx: 0.26, ry: 0.09, color: '#fae28e', edgeColor: '#e5b83b' }],
        phase: 5.5,
        turnRate: 0.12,
      },
      {
        x: 0.74,
        y: 0.75,
        angle: -0.35,
        speed: 0.014,
        length: 82,
        baseColor: '#ebc048',
        midShade: '#d5a12c',
        bellyShade: '#a67814',
        patches: [{ t: 0.38, offset: 0.0, rx: 0.24, ry: 0.09, color: '#f7dc84', edgeColor: '#dfa930' }],
        phase: 2.6,
        turnRate: -0.13,
      },
      {
        x: 0.91,
        y: 0.84,
        angle: -1.1,
        speed: 0.013,
        length: 88,
        baseColor: '#f0f4f5',
        midShade: '#d5dde0',
        bellyShade: '#9aa7ac',
        patches: [{ t: 0.35, offset: 0.0, rx: 0.26, ry: 0.08, color: '#ffffff', edgeColor: '#dce4e7' }],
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

      const segments = 10;
      const spineX: number[] = [];
      const spineY: number[] = [];
      const widths = [0.055, 0.125, 0.145, 0.14, 0.122, 0.095, 0.068, 0.044, 0.025, 0.012];

      for (let i = 0; i < segments; i++) {
        const u = i / (segments - 1);
        const amp = Math.pow(u, 1.4) * len * 0.11;
        const wave = Math.sin(t * 4.2 + koi.phase - u * 3.5) * amp;
        spineX.push((0.38 - u) * len);
        spineY.push(wave);
      }

      const drawRayedFin = (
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

        const fg = ctx.createLinearGradient(0, 0, -finLen, side * finWid * 0.5);
        fg.addColorStop(0, 'rgba(255, 250, 242, 0.8)');
        fg.addColorStop(1, 'rgba(255, 250, 242, 0.22)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-finLen * 0.45, side * finWid, -finLen, side * finWid * 0.42);
        ctx.quadraticCurveTo(-finLen * 0.55, 0, 0, 0);
        ctx.fill();

        // Subtle fin rays
        ctx.strokeStyle = 'rgba(215, 205, 190, 0.42)';
        ctx.lineWidth = 0.6;
        for (let r = 1; r <= 3; r++) {
          const frac = r / 4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-finLen * 0.85, side * finWid * frac * 0.65);
          ctx.stroke();
        }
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

      // Deep diffused underwater shadow
      ctx.save();
      ctx.translate(10, 18);
      buildBodyPath();
      ctx.fillStyle = 'rgba(10, 26, 22, 0.34)';
      ctx.fill();
      ctx.restore();

      drawRayedFin(2, -1, len * 0.23, len * 0.15, 0.72);
      drawRayedFin(2, 1, len * 0.23, len * 0.15, 0.72);
      drawRayedFin(5, -1, len * 0.14, len * 0.09, 0.62);
      drawRayedFin(5, 1, len * 0.14, len * 0.09, 0.62);

      // Forked rayed caudal tail fin
      const tx = spineX[segments - 1];
      const ty = spineY[segments - 1];
      const tailSway = Math.sin(t * 4.2 + koi.phase - 4.1) * len * 0.095;
      const tailGrad = ctx.createLinearGradient(tx, ty, tx - len * 0.25, ty + tailSway);
      tailGrad.addColorStop(0, 'rgba(255, 250, 244, 0.85)');
      tailGrad.addColorStop(1, 'rgba(255, 250, 244, 0.28)');
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(tx + 2, ty);
      ctx.quadraticCurveTo(tx - len * 0.14, ty - len * 0.16 + tailSway, tx - len * 0.25, ty - len * 0.12 + tailSway);
      ctx.quadraticCurveTo(tx - len * 0.12, ty + tailSway * 0.5, tx - len * 0.25, ty + len * 0.12 + tailSway);
      ctx.quadraticCurveTo(tx - len * 0.14, ty + len * 0.16 + tailSway, tx + 2, ty);
      ctx.fill();

      // 3D cylindrical body shading clipped to body
      ctx.save();
      buildBodyPath();
      const bodyGrad = ctx.createLinearGradient(0, -len * 0.15, 0, len * 0.15);
      bodyGrad.addColorStop(0, koi.bellyShade);
      bodyGrad.addColorStop(0.28, koi.midShade);
      bodyGrad.addColorStop(0.5, koi.baseColor);
      bodyGrad.addColorStop(0.72, koi.midShade);
      bodyGrad.addColorStop(1, koi.bellyShade);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.clip();

      // Soft-edged organic koi patches
      for (const patch of koi.patches) {
        const idx = Math.min(segments - 1, Math.max(0, Math.round(patch.t * (segments - 1))));
        const px0 = spineX[idx];
        const py0 = spineY[idx] + patch.offset * len;
        const pg = ctx.createRadialGradient(px0, py0, 1, px0, py0, patch.rx * len);
        pg.addColorStop(0, patch.color);
        pg.addColorStop(0.8, patch.color);
        pg.addColorStop(1, patch.edgeColor);
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(px0, py0, patch.rx * len, patch.ry * len, 0.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle glossy dorsal specular highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(spineX[1], spineY[1]);
      for (let i = 2; i <= 6; i++) {
        ctx.lineTo(spineX[i], spineY[i]);
      }
      ctx.stroke();

      ctx.restore();

      // Tiny barbels at snout
      ctx.strokeStyle = 'rgba(220, 210, 195, 0.75)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(spineX[0] + len * 0.03, spineY[0] - len * 0.02);
      ctx.lineTo(spineX[0] + len * 0.07, spineY[0] - len * 0.06);
      ctx.moveTo(spineX[0] + len * 0.03, spineY[0] + len * 0.02);
      ctx.lineTo(spineX[0] + len * 0.07, spineY[0] + len * 0.06);
      ctx.stroke();

      // Detailed eyes with bright cornea glint
      const ex = spineX[1] + len * 0.025;
      const eyTop = spineY[1] - len * 0.088;
      const eyBot = spineY[1] + len * 0.088;
      ctx.fillStyle = '#14171a';
      ctx.beginPath();
      ctx.arc(ex, eyTop, 2.0, 0, Math.PI * 2);
      ctx.arc(ex, eyBot, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(ex + 0.6, eyTop - 0.6, 0.7, 0, Math.PI * 2);
      ctx.arc(ex + 0.6, eyBot - 0.6, 0.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawFrame = (now: number, dt: number) => {
      const t = (now - start) * 0.001;

      drawCaustics(t);
      ctx.drawImage(pondBedCanvas, 0, 0);

      ctx.save();
      ctx.scale(dpr, dpr);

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

      // Sunlit water caustic web shimmering over rocks & koi
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(causticCanvas, 0, 0, vw, vh);
      ctx.restore();

      for (const leaf of MAPLE_LEAVES) {
        const lx = leaf.x * vw + Math.sin(t * 0.5 + leaf.rot) * 4;
        const ly = leaf.y * vh + Math.cos(t * 0.4 + leaf.rot) * 3;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(leaf.rot + Math.sin(t * 0.35) * 0.08);
        ctx.scale(leaf.scale, leaf.scale);
        ctx.drawImage(mapleSprite, -17, -17);
        ctx.restore();
      }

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
