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

const PEBBLES = [
  { x: 0.06, y: 0.86, rx: 52, ry: 38, rot: 0.4, c1: '#49665e', c2: '#2c423c' },
  { x: 0.13, y: 0.93, rx: 38, ry: 28, rot: -0.3, c1: '#56756b', c2: '#314942' },
  { x: 0.03, y: 0.75, rx: 32, ry: 24, rot: 0.9, c1: '#3e5952', c2: '#243833' },
  { x: 0.91, y: 0.14, rx: 46, ry: 32, rot: -0.5, c1: '#49665e', c2: '#2c423c' },
  { x: 0.96, y: 0.23, rx: 34, ry: 25, rot: 0.6, c1: '#537268', c2: '#314942' },
  { x: 0.14, y: 0.10, rx: 42, ry: 30, rot: 0.2, c1: '#446058', c2: '#273c37' },
  { x: 0.84, y: 0.90, rx: 48, ry: 34, rot: -0.2, c1: '#4b6860', c2: '#293e39' },
];

const LILY_CLUSTERS = [
  { x: 0.17, y: 0.16, r: 36, notch: 0.6, lotus: true, lotusScale: 1.0 },
  { x: 0.23, y: 0.21, r: 24, notch: 2.3, lotus: false, lotusScale: 0 },
  { x: 0.12, y: 0.21, r: 20, notch: -1.1, lotus: false, lotusScale: 0 },
  { x: 0.21, y: 0.85, r: 38, notch: -0.7, lotus: true, lotusScale: 1.05 },
  { x: 0.14, y: 0.90, r: 25, notch: 1.5, lotus: false, lotusScale: 0 },
  { x: 0.27, y: 0.89, r: 21, notch: 3.1, lotus: false, lotusScale: 0 },
];

const MAPLE_LEAVES = [
  { x: 0.11, y: 0.34, rot: 0.5, scale: 0.95 },
  { x: 0.86, y: 0.72, rot: -0.8, scale: 0.85 },
];

function createLilyPadSprite(radius: number, notchAngle: number): HTMLCanvasElement {
  const size = Math.ceil(radius * 2.4);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;

  const cx = size / 2;
  const cy = size / 2;

  // Soft underwater shadow
  g.save();
  g.translate(cx + 3, cy + 5);
  g.fillStyle = 'rgba(18, 40, 34, 0.25)';
  g.beginPath();
  g.arc(0, 0, radius, notchAngle + 0.28, notchAngle + Math.PI * 2 - 0.12);
  g.lineTo(0, 0);
  g.closePath();
  g.fill();
  g.restore();

  // Organic radial leaf gradient
  g.save();
  g.translate(cx, cy);
  const grad = g.createRadialGradient(-radius * 0.2, -radius * 0.25, radius * 0.08, 0, 0, radius);
  grad.addColorStop(0, '#89b363');
  grad.addColorStop(0.55, '#5f8b46');
  grad.addColorStop(0.92, '#436932');
  grad.addColorStop(1, '#345227');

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

  // Subtle sunlit rim
  g.strokeStyle = 'rgba(205, 232, 165, 0.45)';
  g.lineWidth = 1.2;
  g.stroke();

  // Delicate radial veins
  g.strokeStyle = 'rgba(190, 222, 148, 0.28)';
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
  const size = Math.ceil(64 * scale);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;

  g.save();
  g.translate(size / 2, size / 2);
  g.scale(scale, scale);

  // Soft shadow on pad
  g.fillStyle = 'rgba(20, 40, 28, 0.22)';
  g.beginPath();
  g.arc(2, 3, 21, 0, Math.PI * 2);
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

  // Outer, middle, inner cupped petals
  drawPetalRing(8, 22, 7.5, 0, '#e58da7', '#fcedf1');
  drawPetalRing(8, 17, 6.2, Math.PI / 8, '#ec9fb6', '#fff5f7');
  drawPetalRing(6, 12, 4.8, 0.2, '#f2b6c8', '#ffffff');

  // Golden stamen crown
  const centerGrad = g.createRadialGradient(0, 0, 1, 0, 0, 6);
  centerGrad.addColorStop(0, '#ffe885');
  centerGrad.addColorStop(1, '#d99b26');
  g.fillStyle = centerGrad;
  g.beginPath();
  g.arc(0, 0, 5.2, 0, Math.PI * 2);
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
  grad.addColorStop(0, '#e05638');
  grad.addColorStop(1, '#b6351c');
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

    // Offscreen low-res water caustics buffer (lightweight!)
    const cw = 136;
    const ch = 90;
    const causticCanvas = document.createElement('canvas');
    causticCanvas.width = cw;
    causticCanvas.height = ch;
    const cctx = causticCanvas.getContext('2d');
    if (!cctx) return;
    const img = cctx.createImageData(cw, ch);
    const data = img.data;

    // Pre-rendered botanical sprites (drawn once!)
    const padSprites = LILY_CLUSTERS.map((pad) => createLilyPadSprite(pad.r, pad.notch));
    const lotusSprites = LILY_CLUSTERS.map((pad) =>
      pad.lotus ? createLotusSprite(pad.lotusScale) : null,
    );
    const mapleSprite = createMapleLeafSprite();

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
    };
    resize();

    const koiList: KoiSpec[] = [
      {
        x: 0.48,
        y: 0.25,
        angle: 0.35,
        speed: 0.017,
        length: 84,
        baseColor: '#faf7f2',
        bellyShade: '#d9d5ce',
        patches: [
          { t: 0.22, offset: -0.04, rx: 0.14, ry: 0.11, color: '#d84528' },
          { t: 0.50, offset: 0.03, rx: 0.15, ry: 0.11, color: '#e25334' },
          { t: 0.72, offset: -0.02, rx: 0.08, ry: 0.07, color: '#d84528' },
        ],
        phase: 0.2,
        turnRate: 0.18,
      },
      {
        x: 0.74,
        y: 0.36,
        angle: -2.55,
        speed: 0.015,
        length: 78,
        baseColor: '#f7f4ef',
        bellyShade: '#d7d3cb',
        patches: [
          { t: 0.20, offset: 0.03, rx: 0.13, ry: 0.10, color: '#d9482b' },
          { t: 0.44, offset: -0.04, rx: 0.10, ry: 0.08, color: '#24272b' },
          { t: 0.65, offset: 0.02, rx: 0.11, ry: 0.08, color: '#d9482b' },
        ],
        phase: 2.1,
        turnRate: -0.15,
      },
      {
        x: 0.72,
        y: 0.70,
        angle: -2.9,
        speed: 0.013,
        length: 72,
        baseColor: '#ebc04d',
        bellyShade: '#c49627',
        patches: [
          { t: 0.35, offset: 0.0, rx: 0.22, ry: 0.09, color: '#f6dc88' },
        ],
        phase: 4.0,
        turnRate: 0.14,
      },
      {
        x: 0.36,
        y: 0.62,
        angle: -0.55,
        speed: 0.016,
        length: 74,
        baseColor: '#f8f5f0',
        bellyShade: '#d5d1ca',
        patches: [
          { t: 0.26, offset: -0.03, rx: 0.13, ry: 0.10, color: '#25282c' },
          { t: 0.56, offset: 0.04, rx: 0.14, ry: 0.10, color: '#d9482b' },
        ],
        phase: 5.1,
        turnRate: -0.16,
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
          alpha: 0.45,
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
        const ny = y * 0.082;
        for (let x = 0; x < cw; x++) {
          const nx = x * 0.082;
          const w1 = Math.sin(nx * 1.1 + t * 0.85 + Math.cos(ny * 0.9 - t * 0.5));
          const w2 = Math.sin(ny * 1.2 - t * 0.7 + Math.cos(nx * 1.0 + t * 0.6));
          const w3 = Math.sin((nx + ny) * 0.75 + t * 0.95);

          const raw = (w1 + w2 + w3) / 3;
          const ridge = Math.max(0, 1 - Math.abs(raw) * 2.35);
          const caustic = ridge * ridge * 0.78;

          const idx = (y * cw + x) * 4;
          data[idx] = Math.min(255, 114 + caustic * 116);
          data[idx + 1] = Math.min(255, 160 + caustic * 80);
          data[idx + 2] = Math.min(255, 152 + caustic * 74);
          data[idx + 3] = 255;
        }
      }
      cctx.putImageData(img, 0, 0);
    };

    const drawArticulatedKoi = (koi: KoiSpec, t: number) => {
      const px = koi.x * vw;
      const py = koi.y * vh;
      const len = koi.length;

      // 9 spine points from nose (0) to tail tip (1)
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
        ctx.fillStyle = 'rgba(255, 252, 246, 0.62)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-finLen * 0.5, side * finWid, -finLen, side * finWid * 0.45);
        ctx.quadraticCurveTo(-finLen * 0.55, 0, 0, 0);
        ctx.fill();
        ctx.restore();
      };

      const buildBodyPath = () => {
        ctx.beginPath();
        // Left contour
        for (let i = 0; i < segments; i++) {
          const w = widths[i] * len;
          const x = spineX[i];
          const y = spineY[i] - w;
          if (i === 0) ctx.moveTo(spineX[0] + len * 0.04, spineY[0]);
          ctx.lineTo(x, y);
        }
        // Tail tip
        ctx.lineTo(spineX[segments - 1], spineY[segments - 1]);
        // Right contour back to nose
        for (let i = segments - 1; i >= 0; i--) {
          const w = widths[i] * len;
          ctx.lineTo(spineX[i], spineY[i] + w);
        }
        ctx.closePath();
      };

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(koi.angle);

      // Underwater cast shadow
      ctx.save();
      ctx.translate(7, 14);
      buildBodyPath();
      ctx.fillStyle = 'rgba(18, 40, 34, 0.24)';
      ctx.fill();
      ctx.restore();

      // Pectoral & pelvic fins
      drawFin(2, -1, len * 0.22, len * 0.14, 0.72);
      drawFin(2, 1, len * 0.22, len * 0.14, 0.72);
      drawFin(5, -1, len * 0.13, len * 0.08, 0.62);
      drawFin(5, 1, len * 0.13, len * 0.08, 0.62);

      // Forked translucent caudal tail fin
      const tx = spineX[segments - 1];
      const ty = spineY[segments - 1];
      const tailSway = Math.sin(t * 4.2 + koi.phase - 4.0) * len * 0.09;
      ctx.fillStyle = 'rgba(255, 250, 244, 0.72)';
      ctx.beginPath();
      ctx.moveTo(tx + 2, ty);
      ctx.quadraticCurveTo(tx - len * 0.14, ty - len * 0.15 + tailSway, tx - len * 0.24, ty - len * 0.12 + tailSway);
      ctx.quadraticCurveTo(tx - len * 0.12, ty + tailSway * 0.5, tx - len * 0.24, ty + len * 0.12 + tailSway);
      ctx.quadraticCurveTo(tx - len * 0.14, ty + len * 0.15 + tailSway, tx + 2, ty);
      ctx.fill();

      // Body base + subtle 3D shading clipped inside body
      ctx.save();
      buildBodyPath();
      const bodyGrad = ctx.createLinearGradient(0, -len * 0.15, 0, len * 0.15);
      bodyGrad.addColorStop(0, koi.bellyShade);
      bodyGrad.addColorStop(0.42, koi.baseColor);
      bodyGrad.addColorStop(1, koi.bellyShade);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.clip();

      // Koi color patches following spine curvature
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

      // Subtle dorsal fin ridge
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(spineX[2], spineY[2]);
      ctx.lineTo(spineX[5], spineY[5]);
      ctx.stroke();

      ctx.restore();

      // Dark eyes near head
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

      ctx.save();
      ctx.scale(dpr, dpr);

      // Water caustics
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(causticCanvas, 0, 0, vw, vh);

      // River pebbles
      for (const p of PEBBLES) {
        ctx.save();
        ctx.translate(p.x * vw, p.y * vh);
        ctx.rotate(p.rot);
        const pg = ctx.createRadialGradient(-p.rx * 0.25, -p.ry * 0.25, 2, 0, 0, p.rx);
        pg.addColorStop(0, p.c1);
        pg.addColorStop(1, p.c2);
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Koi fish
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

      // Subtle translucent water veil so koi look submerged
      ctx.fillStyle = 'rgba(130, 176, 168, 0.14)';
      ctx.fillRect(0, 0, vw, vh);

      // Floating crimson maple leaves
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

      // Lily pads & lotus blossoms on surface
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

      // Pointer ripples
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
