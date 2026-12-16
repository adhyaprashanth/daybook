import { useEffect, useRef } from 'react';

export type PondTheme = 'night' | 'day' | 'rose';

interface KoiSpec {
  x: number;
  y: number;
  angle: number;
  baseSpeed: number;
  boost: number;
  length: number;
  bodyColor: string;
  midShade: string;
  bellyShade: string;
  finTint: string;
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

interface LoosePetal {
  x: number;
  y: number;
  rot: number;
  vx: number;
  vy: number;
  vr: number;
  scale: number;
}

const LILY_PADS = [
  { x: 0.04, y: 0.05, r: 42, notch: 0.7, lotus: true, drops: true },
  { x: 0.13, y: 0.76, r: 52, notch: -0.9, lotus: false, drops: true },
  { x: 0.50, y: 0.84, r: 40, notch: -1.6, lotus: false, drops: true },
  { x: 0.96, y: 0.28, r: 46, notch: 2.3, lotus: true, drops: true },
  { x: 0.81, y: 0.61, r: 42, notch: -0.4, lotus: true, drops: false },
  { x: 0.86, y: 0.72, r: 46, notch: 2.7, lotus: true, drops: false },
];

function seededRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function renderPebbleFloor(vw: number, vh: number, dpr: number, theme: PondTheme): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(vw * dpr);
  c.height = Math.round(vh * dpr);
  const g = c.getContext('2d');
  if (!g) return c;

  g.save();
  g.scale(dpr, dpr);

  // Base pond gradient per theme
  const bg = g.createRadialGradient(vw * 0.5, vh * 0.45, vw * 0.05, vw * 0.5, vh * 0.5, vw * 0.78);
  if (theme === 'night') {
    bg.addColorStop(0, '#274c4c');
    bg.addColorStop(0.45, '#1a3637');
    bg.addColorStop(0.82, '#122628');
    bg.addColorStop(1, '#0b191b');
  } else if (theme === 'day') {
    bg.addColorStop(0, '#eaf7f1');
    bg.addColorStop(0.45, '#ccebe0');
    bg.addColorStop(0.85, '#aed9cc');
    bg.addColorStop(1, '#8ec4b5');
  } else {
    // Rose quartz secret
    bg.addColorStop(0, '#5a3a48');
    bg.addColorStop(0.48, '#412734');
    bg.addColorStop(0.85, '#2b1822');
    bg.addColorStop(1, '#1c0f16');
  }
  g.fillStyle = bg;
  g.fillRect(0, 0, vw, vh);

  // Soft pebble pond floor
  const rand = seededRand(8821);
  const count = 140;
  for (let i = 0; i < count; i++) {
    const px = rand() * vw;
    const py = rand() * vh;
    const rx = 18 + rand() * 34;
    const ry = rx * (0.68 + rand() * 0.24);
    const rot = rand() * Math.PI;

    g.save();
    g.translate(px, py);
    g.rotate(rot);
    g.globalAlpha = theme === 'day' ? 0.16 : 0.22;
    const pg = g.createRadialGradient(-rx * 0.25, -ry * 0.25, 2, 0, 0, rx);
    if (theme === 'day') {
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.7, '#b5d9cd');
      pg.addColorStop(1, '#8fbab0');
    } else if (theme === 'rose') {
      pg.addColorStop(0, '#785060');
      pg.addColorStop(1, '#26141d');
    } else {
      pg.addColorStop(0, '#3d6361');
      pg.addColorStop(1, '#102122');
    }
    g.fillStyle = pg;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  // Moon reflection (night) or sun shimmer (day) at top-right
  const orbX = vw * 0.72;
  const orbY = vh * 0.18;
  const orbGrad = g.createRadialGradient(orbX, orbY, 4, orbX, orbY, vw * 0.16);
  if (theme === 'night') {
    orbGrad.addColorStop(0, 'rgba(220, 245, 240, 0.18)');
    orbGrad.addColorStop(0.4, 'rgba(180, 225, 220, 0.07)');
    orbGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    orbGrad.addColorStop(0, 'rgba(255, 255, 245, 0.48)');
    orbGrad.addColorStop(0.5, 'rgba(255, 255, 240, 0.14)');
    orbGrad.addColorStop(1, 'rgba(255, 255, 240, 0)');
  }
  g.fillStyle = orbGrad;
  g.fillRect(0, 0, vw, vh);

  // Soft vignette
  if (theme !== 'day') {
    const vig = g.createRadialGradient(vw * 0.5, vh * 0.5, vw * 0.25, vw * 0.5, vh * 0.5, vw * 0.78);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(6, 14, 15, 0.45)');
    g.fillStyle = vig;
    g.fillRect(0, 0, vw, vh);
  }

  g.restore();
  return c;
}

function createLilyPadSprite(radius: number, notchAngle: number, withDrops: boolean): HTMLCanvasElement {
  const size = Math.ceil(radius * 2.5);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;

  const cx = size / 2;
  const cy = size / 2;

  g.save();
  g.translate(cx + 4, cy + 7);
  g.fillStyle = 'rgba(6, 16, 14, 0.38)';
  g.beginPath();
  g.arc(0, 0, radius, notchAngle + 0.26, notchAngle + Math.PI * 2 - 0.12);
  g.lineTo(0, 0);
  g.closePath();
  g.fill();
  g.restore();

  g.save();
  g.translate(cx, cy);
  const tracePad = () => {
    g.beginPath();
    const steps = 40;
    const startA = notchAngle + 0.24;
    const endA = notchAngle + Math.PI * 2 - 0.1;
    g.moveTo(0, 0);
    for (let i = 0; i <= steps; i++) {
      const a = startA + ((endA - startA) * i) / steps;
      const wobble = 1 + Math.sin(a * 6) * 0.022;
      g.lineTo(Math.cos(a) * radius * wobble, Math.sin(a) * radius * wobble);
    }
    g.closePath();
  };

  tracePad();
  const grad = g.createRadialGradient(-radius * 0.2, -radius * 0.25, radius * 0.06, 0, 0, radius);
  grad.addColorStop(0, '#6e9a4b');
  grad.addColorStop(0.55, '#4b7332');
  grad.addColorStop(0.92, '#325221');
  grad.addColorStop(1, '#233b17');
  g.fillStyle = grad;
  g.fill();

  g.save();
  tracePad();
  g.clip();
  const startA = notchAngle + 0.34;
  const endA = notchAngle + Math.PI * 2 - 0.2;
  g.strokeStyle = 'rgba(182, 218, 136, 0.28)';
  g.lineWidth = 0.85;
  for (let i = 0; i < 14; i++) {
    const a = startA + ((endA - startA) * i) / 13;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * radius * 0.92, Math.sin(a) * radius * 0.92);
    g.stroke();
  }
  g.restore();

  tracePad();
  g.strokeStyle = 'rgba(196, 228, 148, 0.35)';
  g.lineWidth = 1.0;
  g.stroke();

  // Glistening water drops on the lily pad (like Vivian's recipe)
  if (withDrops) {
    const drops = [
      { x: radius * 0.32, y: -radius * 0.18, r: 2.6 },
      { x: -radius * 0.22, y: radius * 0.36, r: 2.0 },
      { x: radius * 0.12, y: radius * 0.44, r: 1.5 },
    ];
    for (const d of drops) {
      g.fillStyle = 'rgba(12, 26, 18, 0.32)';
      g.beginPath();
      g.arc(d.x + 1, d.y + 1.5, d.r, 0, Math.PI * 2);
      g.fill();

      const dg = g.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.3, 0.2, d.x, d.y, d.r);
      dg.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      dg.addColorStop(0.6, 'rgba(205, 238, 226, 0.65)');
      dg.addColorStop(1, 'rgba(90, 140, 110, 0.45)');
      g.fillStyle = dg;
      g.beginPath();
      g.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      g.fill();
    }
  }

  g.restore();
  return c;
}

function createLotusSprite(): HTMLCanvasElement {
  const size = 72;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;

  g.save();
  g.translate(size / 2, size / 2);

  g.fillStyle = 'rgba(10, 22, 16, 0.34)';
  g.beginPath();
  g.arc(2.5, 4, 21, 0, Math.PI * 2);
  g.fill();

  const drawRing = (count: number, len: number, wid: number, offset: number, tip: string, mid: string) => {
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count + offset;
      g.save();
      g.rotate(a);
      const pGrad = g.createLinearGradient(0, 0, 0, -len);
      pGrad.addColorStop(0, '#fff7fa');
      pGrad.addColorStop(0.5, mid);
      pGrad.addColorStop(1, tip);
      g.fillStyle = pGrad;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-wid, -len * 0.35, -wid * 0.7, -len * 0.85, 0, -len);
      g.bezierCurveTo(wid * 0.7, -len * 0.85, wid, -len * 0.35, 0, 0);
      g.fill();
      g.strokeStyle = 'rgba(182, 90, 122, 0.25)';
      g.lineWidth = 0.6;
      g.stroke();
      g.restore();
    }
  };

  drawRing(10, 22, 7.2, 0, '#e27b9e', '#f6c8d8');
  drawRing(8, 17, 6.0, Math.PI / 10, '#ea92b1', '#fadce6');
  drawRing(6, 12, 4.6, 0.25, '#f2afc6', '#fdecf2');

  const cg = g.createRadialGradient(-1, -1, 0.5, 0, 0, 5);
  cg.addColorStop(0, '#ffeb8a');
  cg.addColorStop(0.7, '#e4a72c');
  cg.addColorStop(1, '#b57a14');
  g.fillStyle = cg;
  g.beginPath();
  g.arc(0, 0, 4.6, 0, Math.PI * 2);
  g.fill();

  g.restore();
  return c;
}

function createLoosePetalSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 18;
  c.height = 18;
  const g = c.getContext('2d');
  if (!g) return c;

  g.save();
  g.translate(9, 9);
  const grad = g.createLinearGradient(0, -6, 0, 6);
  grad.addColorStop(0, '#f5bfd2');
  grad.addColorStop(1, '#fcebf1');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, -6);
  g.bezierCurveTo(5, -2, 4, 4, 0, 6);
  g.bezierCurveTo(-4, 4, -5, -2, 0, -6);
  g.fill();
  g.restore();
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
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const cw = 128;
    const ch = 84;
    const causticCanvas = document.createElement('canvas');
    causticCanvas.width = cw;
    causticCanvas.height = ch;
    const cctx = causticCanvas.getContext('2d');
    if (!cctx) return;
    const img = cctx.createImageData(cw, ch);
    const data = img.data;

    const padSprites = LILY_PADS.map((p) => createLilyPadSprite(p.r, p.notch, p.drops));
    const lotusSprite = createLotusSprite();
    const petalSprite = createLoosePetalSprite();

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let cachedTheme: PondTheme = themeRef.current;
    let floorCanvas = renderPebbleFloor(vw, vh, dpr, cachedTheme);

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
      floorCanvas = renderPebbleFloor(vw, vh, dpr, themeRef.current);
    };
    resize();

    // 9 Butterfly Koi varieties from Vivian's recipe (kohaku, tancho, sanke, showa, gold, platinum, pink, sky blue)
    const koiList: KoiSpec[] = [
      // Pink butterfly koi (top-left)
      {
        x: 0.30, y: 0.16, angle: 0.25, baseSpeed: 0.015, boost: 0, length: 92,
        bodyColor: '#fae3ea', midShade: '#efc5d3', bellyShade: '#d49eb0', finTint: '250, 228, 236',
        patches: [{ t: 0.35, offset: 0, rx: 0.25, ry: 0.09, color: '#f4b4c8', edgeColor: '#df94ad' }],
        phase: 0.2, turnRate: 0.14,
      },
      // Sky blue butterfly koi (top-right)
      {
        x: 0.69, y: 0.18, angle: 2.85, baseSpeed: 0.014, boost: 0, length: 88,
        bodyColor: '#dfeaf7', midShade: '#c2d6ee', bellyShade: '#98b4d6', finTint: '226, 238, 252',
        patches: [{ t: 0.32, offset: 0, rx: 0.22, ry: 0.09, color: '#b4cef0', edgeColor: '#91b4e0' }],
        phase: 1.5, turnRate: -0.13,
      },
      // Tancho koi (white with red head circle)
      {
        x: 0.56, y: 0.24, angle: 2.35, baseSpeed: 0.016, boost: 0, length: 78,
        bodyColor: '#faf8f4', midShade: '#e8e4dc', bellyShade: '#c6c0b6', finTint: '255, 252, 248',
        patches: [{ t: 0.12, offset: 0, rx: 0.075, ry: 0.075, color: '#df3f24', edgeColor: '#b32812' }],
        phase: 2.4, turnRate: 0.16,
      },
      // Kohaku (white + vermilion)
      {
        x: 0.62, y: 0.34, angle: -2.6, baseSpeed: 0.015, boost: 0, length: 88,
        bodyColor: '#faf7f2', midShade: '#ebe6de', bellyShade: '#c6c0b7', finTint: '255, 252, 248',
        patches: [
          { t: 0.20, offset: -0.02, rx: 0.14, ry: 0.10, color: '#dc4424', edgeColor: '#b32d14' },
          { t: 0.48, offset: 0.03, rx: 0.15, ry: 0.11, color: '#e45230', edgeColor: '#b83217' },
          { t: 0.70, offset: -0.02, rx: 0.09, ry: 0.07, color: '#dc4424', edgeColor: '#b32d14' },
        ],
        phase: 3.1, turnRate: -0.14,
      },
      // Showa (left side, black/red/white)
      {
        x: 0.14, y: 0.52, angle: -1.15, baseSpeed: 0.014, boost: 0, length: 90,
        bodyColor: '#f5f2ed', midShade: '#e5e0d8', bellyShade: '#c0bbb2', finTint: '245, 242, 238',
        patches: [
          { t: 0.24, offset: 0.01, rx: 0.15, ry: 0.11, color: '#d84122', edgeColor: '#ab2a10' },
          { t: 0.48, offset: -0.03, rx: 0.14, ry: 0.10, color: '#1e2126', edgeColor: '#0e1013' },
          { t: 0.68, offset: 0.02, rx: 0.11, ry: 0.08, color: '#1e2126', edgeColor: '#0e1013' },
        ],
        phase: 4.3, turnRate: 0.15,
      },
      // Gold Yamabuki (bottom-left)
      {
        x: 0.30, y: 0.77, angle: -0.35, baseSpeed: 0.013, boost: 0, length: 88,
        bodyColor: '#f2c852', midShade: '#dda932', bellyShade: '#ae7f19', finTint: '252, 224, 138',
        patches: [{ t: 0.35, offset: 0, rx: 0.25, ry: 0.09, color: '#fae28e', edgeColor: '#e5b83b' }],
        phase: 5.2, turnRate: -0.12,
      },
      // Sanke (white/red/black)
      {
        x: 0.78, y: 0.66, angle: 1.55, baseSpeed: 0.015, boost: 0, length: 90,
        bodyColor: '#f7f4ef', midShade: '#e7e2da', bellyShade: '#c4bfb6', finTint: '255, 252, 248',
        patches: [
          { t: 0.22, offset: 0.02, rx: 0.13, ry: 0.10, color: '#24272c', edgeColor: '#101215' },
          { t: 0.45, offset: -0.03, rx: 0.14, ry: 0.10, color: '#e04f2a', edgeColor: '#b33214' },
        ],
        phase: 0.9, turnRate: 0.14,
      },
      // Platinum white (center-bottom)
      {
        x: 0.56, y: 0.61, angle: -0.22, baseSpeed: 0.014, boost: 0, length: 82,
        bodyColor: '#f4f7f8', midShade: '#dce4e7', bellyShade: '#aebbc0', finTint: '248, 252, 255',
        patches: [{ t: 0.12, offset: 0, rx: 0.065, ry: 0.065, color: '#df4126', edgeColor: '#b32a12' }],
        phase: 2.9, turnRate: -0.15,
      },
    ];

    const petals: LoosePetal[] = [
      { x: 0.22, y: 0.36, rot: 0.4, vx: 0.003, vy: 0.002, vr: 0.15, scale: 0.9 },
      { x: 0.36, y: 0.25, rot: 1.2, vx: -0.002, vy: 0.003, vr: -0.1, scale: 0.8 },
      { x: 0.50, y: 0.67, rot: 2.1, vx: 0.002, vy: -0.002, vr: 0.12, scale: 0.95 },
      { x: 0.66, y: 0.66, rot: 0.8, vx: -0.003, vy: 0.002, vr: -0.14, scale: 0.85 },
      { x: 0.86, y: 0.55, rot: 1.9, vx: -0.002, vy: -0.002, vr: 0.1, scale: 0.8 },
    ];

    const ripples: Ripple[] = [];
    const pointer = { x: 0.5, y: 0.5, active: false };
    let lastRippleAt = 0;
    let lotusTaps = 0;

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX / Math.max(1, vw);
      pointer.y = e.clientY / Math.max(1, vh);
      pointer.active = true;

      const now = performance.now();
      if (now - lastRippleAt > 200) {
        lastRippleAt = now;
        ripples.push({ x: pointer.x, y: pointer.y, r: 4, alpha: 0.35 });
        if (ripples.length > 8) ripples.shift();
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      // Only react when clicking open pond/hero area (not inside cards/buttons)
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, input, select, textarea, a, .sheet-card, .date-bar, .stat-tile, .heatmap-card, .modal-panel')) {
        return;
      }

      const px = e.clientX / Math.max(1, vw);
      const py = e.clientY / Math.max(1, vh);

      // Secret 1: Tapping moon/sun reflection area toggles Day <-> Night
      if (Math.hypot(px - 0.72, py - 0.18) < 0.12) {
        toggleRef.current();
      }

      // Secret 2: Tapping a lotus 5 times turns the pond Rose Quartz
      for (const pad of LILY_PADS) {
        if (pad.lotus && Math.hypot(px - pad.x, py - pad.y) < 0.08) {
          lotusTaps += 1;
          if (lotusTaps >= 5) {
            lotusTaps = 0;
            roseRef.current();
          }
          break;
        }
      }

      // Tap leaves a ripple and scatters nearby koi
      ripples.push({ x: px, y: py, r: 6, alpha: 0.6 });
      for (const koi of koiList) {
        const dx = koi.x - px;
        const dy = koi.y - py;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.32) {
          koi.angle = Math.atan2(dy, dx);
          koi.boost = 0.045;
        }
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    const frameInterval = 1000 / 24;
    let rafId = 0;
    let lastDraw = 0;
    const start = performance.now();

    const drawCaustics = (t: number, activeTheme: PondTheme) => {
      const alphaScale = activeTheme === 'day' ? 145 : 115;
      for (let y = 0; y < ch; y++) {
        const ny = y * 0.09;
        for (let x = 0; x < cw; x++) {
          const nx = x * 0.09;
          const w1 = Math.sin(nx * 1.15 + t * 0.8 + Math.cos(ny * 0.9 - t * 0.5));
          const w2 = Math.sin(ny * 1.25 - t * 0.68 + Math.cos(nx * 1.05 + t * 0.6));
          const w3 = Math.sin((nx + ny) * 0.78 + t * 0.9);

          const raw = (w1 + w2 + w3) / 3;
          const ridge = Math.max(0, 1 - Math.abs(raw) * 2.45);
          const caustic = ridge * ridge * ridge;

          const idx = (y * cw + x) * 4;
          data[idx] = activeTheme === 'rose' ? 255 : 228;
          data[idx + 1] = activeTheme === 'rose' ? 222 : 252;
          data[idx + 2] = activeTheme === 'rose' ? 236 : 248;
          data[idx + 3] = Math.min(180, Math.round(caustic * alphaScale));
        }
      }
      cctx.putImageData(img, 0, 0);
    };

    // Butterfly koi with long sheer fins (about 40% see-through at tips)
    const drawButterflyKoi = (koi: KoiSpec, t: number) => {
      const px = koi.x * vw;
      const py = koi.y * vh;
      const len = koi.length;

      const segments = 10;
      const spineX: number[] = [];
      const spineY: number[] = [];
      const widths = [0.052, 0.115, 0.132, 0.125, 0.106, 0.082, 0.058, 0.036, 0.020, 0.010];

      for (let i = 0; i < segments; i++) {
        const u = i / (segments - 1);
        const amp = Math.pow(u, 1.4) * len * 0.11;
        const wave = Math.sin(t * 4.0 + koi.phase - u * 3.4) * amp;
        spineX.push((0.36 - u) * len);
        spineY.push(wave);
      }

      const drawSheerFin = (
        anchorIdx: number,
        side: 1 | -1,
        finLen: number,
        finWid: number,
        sweep: number,
      ) => {
        const ax = spineX[anchorIdx];
        const ay = spineY[anchorIdx];
        const flutter = Math.sin(t * 4.0 + koi.phase - 1.2) * 0.2 * side;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(side * sweep + flutter);

        const fg = ctx.createLinearGradient(0, 0, -finLen, side * finWid * 0.6);
        fg.addColorStop(0, `rgba(${koi.finTint}, 0.78)`);
        fg.addColorStop(0.55, `rgba(${koi.finTint}, 0.42)`);
        fg.addColorStop(1, `rgba(${koi.finTint}, 0.14)`);
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-finLen * 0.35, side * finWid * 1.1, -finLen * 0.85, side * finWid * 0.9, -finLen, side * finWid * 0.35);
        ctx.quadraticCurveTo(-finLen * 0.5, side * finWid * 0.1, 0, 0);
        ctx.fill();

        ctx.strokeStyle = `rgba(${koi.finTint}, 0.32)`;
        ctx.lineWidth = 0.6;
        for (let r = 1; r <= 4; r++) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-finLen * 0.88, side * finWid * (r / 5) * 0.65);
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

      // Soft underwater shadow
      ctx.save();
      ctx.translate(7, 14);
      buildBodyPath();
      ctx.fillStyle = 'rgba(8, 18, 18, 0.28)';
      ctx.fill();
      ctx.restore();

      // Long sheer butterfly pectoral & pelvic fins
      drawSheerFin(2, -1, len * 0.34, len * 0.21, 0.78);
      drawSheerFin(2, 1, len * 0.34, len * 0.21, 0.78);
      drawSheerFin(5, -1, len * 0.18, len * 0.11, 0.65);
      drawSheerFin(5, 1, len * 0.18, len * 0.11, 0.65);

      // Long sheer veiled butterfly caudal tail (40% see-through at tips)
      const tx = spineX[segments - 1];
      const ty = spineY[segments - 1];
      const tailSway = Math.sin(t * 4.0 + koi.phase - 4.0) * len * 0.11;
      const tailLen = len * 0.38;
      const tailGrad = ctx.createLinearGradient(tx, ty, tx - tailLen, ty + tailSway);
      tailGrad.addColorStop(0, `rgba(${koi.finTint}, 0.82)`);
      tailGrad.addColorStop(0.5, `rgba(${koi.finTint}, 0.45)`);
      tailGrad.addColorStop(1, `rgba(${koi.finTint}, 0.16)`);
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(tx + 2, ty);
      ctx.bezierCurveTo(
        tx - tailLen * 0.4,
        ty - len * 0.24 + tailSway * 0.5,
        tx - tailLen * 0.85,
        ty - len * 0.22 + tailSway,
        tx - tailLen,
        ty - len * 0.14 + tailSway,
      );
      ctx.quadraticCurveTo(tx - tailLen * 0.55, ty + tailSway * 0.5, tx - tailLen, ty + len * 0.14 + tailSway);
      ctx.bezierCurveTo(
        tx - tailLen * 0.85,
        ty + len * 0.22 + tailSway,
        tx - tailLen * 0.4,
        ty + len * 0.24 + tailSway * 0.5,
        tx + 2,
        ty,
      );
      ctx.fill();

      // 3D cylindrical body shading
      ctx.save();
      buildBodyPath();
      const bodyGrad = ctx.createLinearGradient(0, -len * 0.14, 0, len * 0.14);
      bodyGrad.addColorStop(0, koi.bellyShade);
      bodyGrad.addColorStop(0.28, koi.midShade);
      bodyGrad.addColorStop(0.5, koi.bodyColor);
      bodyGrad.addColorStop(0.72, koi.midShade);
      bodyGrad.addColorStop(1, koi.bellyShade);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.clip();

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

      // Glossy dorsal highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(spineX[1], spineY[1]);
      for (let i = 2; i <= 6; i++) ctx.lineTo(spineX[i], spineY[i]);
      ctx.stroke();

      ctx.restore();

      // Eyes
      const ex = spineX[1] + len * 0.025;
      const eyTop = spineY[1] - len * 0.08;
      const eyBot = spineY[1] + len * 0.08;
      ctx.fillStyle = '#14171a';
      ctx.beginPath();
      ctx.arc(ex, eyTop, 1.8, 0, Math.PI * 2);
      ctx.arc(ex, eyBot, 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawFrame = (now: number, dt: number) => {
      const t = (now - start) * 0.001;
      const activeTheme = themeRef.current;

      if (activeTheme !== cachedTheme) {
        cachedTheme = activeTheme;
        floorCanvas = renderPebbleFloor(vw, vh, dpr, cachedTheme);
      }

      drawCaustics(t, activeTheme);
      ctx.drawImage(floorCanvas, 0, 0);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Update & draw koi (wander, gently gather toward cursor, scatter when tapped)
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
          if (koi.x < -0.12) koi.x = 1.12;
          if (koi.x > 1.12) koi.x = -0.12;
          if (koi.y < -0.12) koi.y = 1.12;
          if (koi.y > 1.12) koi.y = -0.12;
        }
        drawButterflyKoi(koi, t);
      }

      // Light caustics over pond floor & koi
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(causticCanvas, 0, 0, vw, vh);
      ctx.restore();

      // Floating loose lotus petals
      for (const p of petals) {
        if (!reducedMotion) {
          p.x = (p.x + p.vx * dt + 1) % 1;
          p.y = (p.y + p.vy * dt + 1) % 1;
          p.rot += p.vr * dt;
        }
        ctx.save();
        ctx.translate(p.x * vw, p.y * vh);
        ctx.rotate(p.rot);
        ctx.scale(p.scale, p.scale);
        ctx.drawImage(petalSprite, -9, -9);
        ctx.restore();
      }

      // Drifting lily pads & lotus blooms
      for (let i = 0; i < LILY_PADS.length; i++) {
        const pad = LILY_PADS[i];
        const px = pad.x * vw + Math.sin(t * 0.5 + pad.x * 10) * 3;
        const py = pad.y * vh + Math.cos(t * 0.42 + pad.y * 10) * 2.5;
        const padSprite = padSprites[i];
        ctx.drawImage(padSprite, px - padSprite.width / 2, py - padSprite.height / 2);

        if (pad.lotus) {
          ctx.drawImage(lotusSprite, px - lotusSprite.width / 2 + 5, py - lotusSprite.height / 2 - 4);
        }
      }

      // Expanding water ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rip = ripples[i];
        rip.r += dt * 44;
        rip.alpha -= dt * 0.34;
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
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  return <canvas ref={canvasRef} className="water-backdrop" aria-hidden="true" />;
}
