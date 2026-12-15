import { useEffect, useRef } from 'react';

interface KoiFish {
  x: number;
  y: number;
  angle: number;
  speed: number;
  length: number;
  bodyColor: string;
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

const PEBBLES = [
  { x: 0.08, y: 0.85, rx: 46, ry: 34, rot: 0.4 },
  { x: 0.14, y: 0.91, rx: 34, ry: 26, rot: -0.3 },
  { x: 0.04, y: 0.78, rx: 28, ry: 22, rot: 0.9 },
  { x: 0.88, y: 0.16, rx: 42, ry: 30, rot: -0.5 },
  { x: 0.94, y: 0.24, rx: 30, ry: 24, rot: 0.6 },
  { x: 0.16, y: 0.12, rx: 38, ry: 28, rot: 0.2 },
  { x: 0.82, y: 0.88, rx: 44, ry: 32, rot: -0.2 },
];

const LILY_PADS = [
  { x: 0.18, y: 0.16, r: 28, notch: 0.6, lotus: true },
  { x: 0.24, y: 0.21, r: 20, notch: 2.1, lotus: false },
  { x: 0.22, y: 0.84, r: 30, notch: -0.8, lotus: true },
  { x: 0.15, y: 0.89, r: 19, notch: 1.4, lotus: false },
];

export function WaterBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Low-res offscreen canvas for super-lightweight water caustics
    const cw = 136;
    const ch = 90;
    const causticCanvas = document.createElement('canvas');
    causticCanvas.width = cw;
    causticCanvas.height = ch;
    const cctx = causticCanvas.getContext('2d');
    if (!cctx) return;
    const img = cctx.createImageData(cw, ch);
    const data = img.data;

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

    const koiList: KoiFish[] = [
      {
        x: 0.55,
        y: 0.28,
        angle: 0.4,
        speed: 0.016,
        length: 92,
        bodyColor: '#faf7f2',
        midShade: '#ebe6de',
        bellyShade: '#c6c0b7',
        patches: [
          { t: 0.20, offset: -0.03, rx: 0.15, ry: 0.11, color: '#dc4424', edgeColor: '#b32d14' },
          { t: 0.45, offset: 0.04, rx: 0.16, ry: 0.11, color: '#e45230', edgeColor: '#b83217' },
          { t: 0.68, offset: -0.02, rx: 0.10, ry: 0.08, color: '#dc4424', edgeColor: '#b32d14' },
        ],
        phase: 0,
        turnRate: 0.16,
      },
      {
        x: 0.72,
        y: 0.52,
        angle: -2.4,
        speed: 0.014,
        length: 82,
        bodyColor: '#f2c852',
        midShade: '#dda932',
        bellyShade: '#ae7f19',
        patches: [
          { t: 0.35, offset: 0.0, rx: 0.26, ry: 0.09, color: '#fae28e', edgeColor: '#e5b83b' },
        ],
        phase: 2.1,
        turnRate: -0.14,
      },
      {
        x: 0.36,
        y: 0.68,
        angle: -0.6,
        speed: 0.015,
        length: 86,
        bodyColor: '#f7f4ef',
        midShade: '#e7e2da',
        bellyShade: '#c4bfb6',
        patches: [
          { t: 0.22, offset: 0.02, rx: 0.13, ry: 0.10, color: '#24272c', edgeColor: '#101215' },
          { t: 0.46, offset: -0.03, rx: 0.14, ry: 0.10, color: '#e04f2a', edgeColor: '#b33214' },
          { t: 0.68, offset: 0.02, rx: 0.09, ry: 0.07, color: '#24272c', edgeColor: '#101215' },
        ],
        phase: 4.2,
        turnRate: 0.15,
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

    const frameInterval = 1000 / 24; // ~24 fps for minimal CPU & battery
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
          const caustic = ridge * ridge * 0.75;

          // Serene Kyoto jade/sage lake palette
          const idx = (y * cw + x) * 4;
          data[idx] = Math.min(255, 118 + caustic * 112);
          data[idx + 1] = Math.min(255, 162 + caustic * 78);
          data[idx + 2] = Math.min(255, 154 + caustic * 72);
          data[idx + 3] = 255;
        }
      }
      cctx.putImageData(img, 0, 0);
    };

    const drawKoi = (koi: KoiFish, t: number) => {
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

      // Soft underwater shadow
      ctx.save();
      ctx.translate(8, 15);
      buildBodyPath();
      ctx.fillStyle = 'rgba(14, 34, 30, 0.26)';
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

      // Glossy dorsal specular highlight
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

      // Snout barbels
      ctx.strokeStyle = 'rgba(220, 210, 195, 0.75)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(spineX[0] + len * 0.03, spineY[0] - len * 0.02);
      ctx.lineTo(spineX[0] + len * 0.07, spineY[0] - len * 0.06);
      ctx.moveTo(spineX[0] + len * 0.03, spineY[0] + len * 0.02);
      ctx.lineTo(spineX[0] + len * 0.07, spineY[0] + len * 0.06);
      ctx.stroke();

      // Detailed eyes with cornea glints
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

    const drawLilyPad = (pad: (typeof LILY_PADS)[number], t: number) => {
      const px = pad.x * vw + Math.sin(t * 0.6 + pad.x * 10) * 3;
      const py = pad.y * vh + Math.cos(t * 0.5 + pad.y * 10) * 2;

      ctx.save();
      ctx.translate(px, py);

      // Soft shadow
      ctx.fillStyle = 'rgba(20, 42, 38, 0.18)';
      ctx.beginPath();
      ctx.arc(3, 6, pad.r, pad.notch + 0.35, pad.notch + Math.PI * 2 - 0.1);
      ctx.lineTo(3, 6);
      ctx.closePath();
      ctx.fill();

      // Pad
      ctx.fillStyle = 'rgba(110, 146, 92, 0.88)';
      ctx.beginPath();
      ctx.arc(0, 0, pad.r, pad.notch + 0.35, pad.notch + Math.PI * 2 - 0.1);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();

      if (pad.lotus) {
        ctx.fillStyle = 'rgba(242, 206, 214, 0.95)';
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 3 + t * 0.05);
          ctx.beginPath();
          ctx.ellipse(0, -6, 4.5, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#e9c46a';
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    const drawFrame = (now: number, dt: number) => {
      const t = (now - start) * 0.001;

      drawCaustics(t);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Draw stretched serene water caustics
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(causticCanvas, 0, 0, vw, vh);

      // Deep pond pebbles
      for (const p of PEBBLES) {
        ctx.save();
        ctx.translate(p.x * vw, p.y * vh);
        ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(34, 58, 54, 0.24)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Update & draw koi fish
      for (const koi of koiList) {
        if (!reducedMotion) {
          koi.angle += Math.sin(t * 0.35 + koi.phase) * koi.turnRate * dt;
          koi.x += Math.cos(koi.angle) * koi.speed * dt;
          koi.y += Math.sin(koi.angle) * koi.speed * dt;
          if (koi.x < -0.1) koi.x = 1.1;
          if (koi.x > 1.1) koi.x = -0.1;
          if (koi.y < -0.1) koi.y = 1.1;
          if (koi.y > 1.1) koi.y = -0.1;
        }
        drawKoi(koi, t);
      }

      // Subtle translucent water veil over koi so they feel submerged
      ctx.fillStyle = 'rgba(134, 178, 170, 0.16)';
      ctx.fillRect(0, 0, vw, vh);

      // Lily pads on surface
      for (const pad of LILY_PADS) {
        drawLilyPad(pad, t);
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
