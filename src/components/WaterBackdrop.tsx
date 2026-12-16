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

const LILY_PLACEMENTS = [
  { x: 0.05, y: 0.06, size: 120, rot: 0.3, type: 'lotus' as const },
  { x: 0.14, y: 0.72, size: 155, rot: -0.5, type: 'lily' as const },
  { x: 0.34, y: 0.85, size: 135, rot: 1.1, type: 'lily' as const },
  { x: 0.88, y: 0.64, size: 150, rot: -0.2, type: 'lotus' as const },
  { x: 0.80, y: 0.56, size: 125, rot: 1.8, type: 'lily' as const },
  { x: 0.96, y: 0.24, size: 130, rot: 2.3, type: 'lotus' as const },
];

function createPetalSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 20;
  c.height = 20;
  const g = c.getContext('2d');
  if (!g) return c;
  g.translate(10, 10);
  const grad = g.createLinearGradient(0, -7, 0, 7);
  grad.addColorStop(0, '#f3b7cb');
  grad.addColorStop(1, '#fcebf1');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, -7);
  g.bezierCurveTo(5.5, -2, 4.5, 4.5, 0, 7);
  g.bezierCurveTo(-4.5, 4.5, -5.5, -2, 0, -7);
  g.fill();
  return c;
}

function buildTintedFloor(
  floorImg: HTMLImageElement,
  vw: number,
  vh: number,
  dpr: number,
  theme: PondTheme,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(vw * dpr);
  c.height = Math.round(vh * dpr);
  const g = c.getContext('2d');
  if (!g) return c;

  g.save();
  g.scale(dpr, dpr);

  // Cover-fit the photo-real pebble floor
  const scale = Math.max(vw / floorImg.width, vh / floorImg.height);
  const dw = floorImg.width * scale;
  const dh = floorImg.height * scale;
  const dx = (vw - dw) * 0.5;
  const dy = (vh - dh) * 0.5;

  if (theme === 'day') {
    g.fillStyle = '#ddf1e9';
    g.fillRect(0, 0, vw, vh);
    g.globalAlpha = 0.42;
    g.drawImage(floorImg, dx, dy, dw, dh);
    g.globalAlpha = 1;
    // Soft milky jade wash
    const wash = g.createRadialGradient(vw * 0.5, vh * 0.48, vw * 0.08, vw * 0.5, vh * 0.5, vw * 0.78);
    wash.addColorStop(0, 'rgba(242, 252, 248, 0.52)');
    wash.addColorStop(0.55, 'rgba(202, 236, 224, 0.42)');
    wash.addColorStop(1, 'rgba(146, 198, 182, 0.58)');
    g.fillStyle = wash;
    g.fillRect(0, 0, vw, vh);
  } else if (theme === 'night') {
    g.fillStyle = '#0d2022';
    g.fillRect(0, 0, vw, vh);
    g.globalAlpha = 0.28;
    g.drawImage(floorImg, dx, dy, dw, dh);
    g.globalAlpha = 1;
    // Deep teal night water veil + vignette
    const wash = g.createRadialGradient(vw * 0.5, vh * 0.48, vw * 0.08, vw * 0.5, vh * 0.5, vw * 0.78);
    wash.addColorStop(0, 'rgba(26, 62, 64, 0.62)');
    wash.addColorStop(0.6, 'rgba(14, 38, 40, 0.78)');
    wash.addColorStop(1, 'rgba(7, 20, 22, 0.90)');
    g.fillStyle = wash;
    g.fillRect(0, 0, vw, vh);
  } else {
    // Rose quartz secret
    g.fillStyle = '#2d1924';
    g.fillRect(0, 0, vw, vh);
    g.globalAlpha = 0.25;
    g.drawImage(floorImg, dx, dy, dw, dh);
    g.globalAlpha = 1;
    const wash = g.createRadialGradient(vw * 0.5, vh * 0.48, vw * 0.08, vw * 0.5, vh * 0.5, vw * 0.78);
    wash.addColorStop(0, 'rgba(98, 56, 76, 0.62)');
    wash.addColorStop(0.65, 'rgba(54, 28, 40, 0.78)');
    wash.addColorStop(1, 'rgba(28, 12, 20, 0.90)');
    g.fillStyle = wash;
    g.fillRect(0, 0, vw, vh);
  }

  // Moon reflection (night) or Sun shimmer (day) at top-right
  const orbX = vw * 0.74;
  const orbY = vh * 0.16;
  const orbGrad = g.createRadialGradient(orbX, orbY, 4, orbX, orbY, vw * 0.14);
  if (theme === 'night') {
    orbGrad.addColorStop(0, 'rgba(225, 248, 245, 0.22)');
    orbGrad.addColorStop(0.45, 'rgba(180, 226, 222, 0.07)');
    orbGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    orbGrad.addColorStop(0, 'rgba(255, 255, 248, 0.65)');
    orbGrad.addColorStop(0.45, 'rgba(255, 255, 244, 0.18)');
    orbGrad.addColorStop(1, 'rgba(255, 255, 244, 0)');
  }
  g.fillStyle = orbGrad;
  g.fillRect(0, 0, vw, vh);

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

    // Load photo-real WebP sprites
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

      const koiSprites = {
        kohaku: kohakuImg,
        gold: goldImg,
        sanke: sankeImg,
        pink: pinkImg,
        sky: skyImg,
      };

      const petalSprite = createPetalSprite();

      // Low-res caustics buffer (lightweight!)
      const cw = 128;
      const ch = 84;
      const causticCanvas = document.createElement('canvas');
      causticCanvas.width = cw;
      causticCanvas.height = ch;
      const cctx = causticCanvas.getContext('2d');
      if (!cctx) return;
      const imgData = cctx.createImageData(cw, ch);
      const cData = imgData.data;

      let vw = window.innerWidth;
      let vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      let activeTheme = themeRef.current;
      let floorCanvas = buildTintedFloor(floorImg, vw, vh, dpr, activeTheme);

      // Circular Day <-> Night transition wipe (like Vivian's video at 00:10)
      let wipeFloor: HTMLCanvasElement | null = null;
      let wipeX = 0.74;
      let wipeY = 0.16;
      let wipeProgress = 1;

      const resize = () => {
        vw = window.innerWidth;
        vh = window.innerHeight;
        canvas.width = Math.round(vw * dpr);
        canvas.height = Math.round(vh * dpr);
        floorCanvas = buildTintedFloor(floorImg, vw, vh, dpr, themeRef.current);
      };
      resize();

      const koiList: KoiInstance[] = [
        { x: 0.28, y: 0.16, angle: 0.25, baseSpeed: 0.014, boost: 0, length: 165, spriteKey: 'pink', phase: 0.2, turnRate: 0.14 },
        { x: 0.68, y: 0.18, angle: 2.85, baseSpeed: 0.013, boost: 0, length: 158, spriteKey: 'sky', phase: 1.4, turnRate: -0.13 },
        { x: 0.60, y: 0.30, angle: -2.6, baseSpeed: 0.015, boost: 0, length: 162, spriteKey: 'kohaku', phase: 2.8, turnRate: 0.15 },
        { x: 0.14, y: 0.48, angle: -1.1, baseSpeed: 0.014, boost: 0, length: 168, spriteKey: 'sanke', phase: 4.1, turnRate: -0.14 },
        { x: 0.28, y: 0.76, angle: -0.35, baseSpeed: 0.013, boost: 0, length: 160, spriteKey: 'gold', phase: 5.0, turnRate: 0.12 },
        { x: 0.76, y: 0.66, angle: 1.55, baseSpeed: 0.015, boost: 0, length: 164, spriteKey: 'kohaku', phase: 0.9, turnRate: -0.14 },
        { x: 0.56, y: 0.60, angle: -0.22, baseSpeed: 0.014, boost: 0, length: 150, spriteKey: 'pink', phase: 3.3, turnRate: 0.13 },
        { x: 0.44, y: 0.24, angle: 2.35, baseSpeed: 0.015, boost: 0, length: 148, spriteKey: 'sanke', phase: 2.1, turnRate: -0.15 },
      ];

      const petals: LoosePetal[] = [
        { x: 0.22, y: 0.36, rot: 0.4, vx: 0.003, vy: 0.002, vr: 0.15, scale: 0.95 },
        { x: 0.36, y: 0.25, rot: 1.2, vx: -0.002, vy: 0.003, vr: -0.1, scale: 0.85 },
        { x: 0.50, y: 0.67, rot: 2.1, vx: 0.002, vy: -0.002, vr: 0.12, scale: 1.0 },
        { x: 0.66, y: 0.66, rot: 0.8, vx: -0.003, vy: 0.002, vr: -0.14, scale: 0.9 },
        { x: 0.86, y: 0.55, rot: 1.9, vx: -0.002, vy: -0.002, vr: 0.1, scale: 0.85 },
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
          ripples.push({ x: pointer.x, y: pointer.y, r: 4, alpha: 0.32 });
          if (ripples.length > 8) ripples.shift();
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        const target = e.target as HTMLElement | null;
        if (target && target.closest('button, input, select, textarea, a, .sheet-card, .date-bar, .stat-tile, .heatmap-card, .modal-panel')) {
          return;
        }

        const px = e.clientX / Math.max(1, vw);
        const py = e.clientY / Math.max(1, vh);

        // Secret 1: Tapping moon/sun reflection toggles Day <-> Night with circular ripple wipe
        if (Math.hypot(px - 0.74, py - 0.16) < 0.12) {
          wipeX = px;
          wipeY = py;
          toggleRef.current();
        }

        // Secret 2: Tapping a lotus 5 times turns the pond Rose Quartz
        for (const pad of LILY_PLACEMENTS) {
          if (pad.type === 'lotus' && Math.hypot(px - pad.x, py - pad.y) < 0.09) {
            lotusTaps += 1;
            if (lotusTaps >= 5) {
              lotusTaps = 0;
              wipeX = px;
              wipeY = py;
              roseRef.current();
            }
            break;
          }
        }

        // Tap leaves a ripple & scatters nearby koi
        ripples.push({ x: px, y: py, r: 6, alpha: 0.65 });
        for (const koi of koiList) {
          const dx = koi.x - px;
          const dy = koi.y - py;
          const dist = Math.hypot(dx, dy);
          if (dist < 0.34) {
            koi.angle = Math.atan2(dy, dx);
            koi.boost = 0.048;
          }
        }
      };

      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });

      const drawCaustics = (t: number, curTheme: PondTheme) => {
        const alphaScale = curTheme === 'day' ? 140 : 105;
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
            cData[idx] = curTheme === 'rose' ? 255 : 232;
            cData[idx + 1] = curTheme === 'rose' ? 220 : 252;
            cData[idx + 2] = curTheme === 'rose' ? 236 : 246;
            cData[idx + 3] = Math.min(175, Math.round(caustic * alphaScale));
          }
        }
        cctx.putImageData(imgData, 0, 0);
      };

      // 20-slice bending mesh over photo-real WebP koi sprite (nose is at left x=0)
      const drawBendingKoi = (koi: KoiInstance, t: number) => {
        const img = koiSprites[koi.spriteKey];
        if (!img.complete || img.naturalWidth === 0) return;

        const px = koi.x * vw;
        const py = koi.y * vh;
        const targetW = koi.length;
        const targetH = (img.naturalHeight / img.naturalWidth) * targetW;
        const slices = 20;
        const srcSliceW = img.naturalWidth / slices;
        const dstSliceW = targetW / slices;

        ctx.save();
        ctx.translate(px, py);
        // Sprite faces LEFT, so rotate by angle + PI so head points along velocity!
        ctx.rotate(koi.angle + Math.PI);

        // Soft underwater shadow pass
        ctx.save();
        ctx.globalAlpha = 0.20;
        ctx.filter = 'brightness(0)';
        for (let i = 0; i < slices; i++) {
          const u = i / (slices - 1);
          const sway = Math.sin(t * 4.2 + koi.phase - u * 3.6) * targetH * 0.14 * Math.pow(u, 1.35);
          ctx.drawImage(
            img,
            i * srcSliceW,
            0,
            srcSliceW + 0.5,
            img.naturalHeight,
            -targetW * 0.35 + i * dstSliceW + 8,
            -targetH * 0.5 + sway + 14,
            dstSliceW + 0.8,
            targetH,
          );
        }
        ctx.restore();

        // Main photo-real koi bending mesh
        for (let i = 0; i < slices; i++) {
          const u = i / (slices - 1);
          const sway = Math.sin(t * 4.2 + koi.phase - u * 3.6) * targetH * 0.14 * Math.pow(u, 1.35);
          ctx.drawImage(
            img,
            i * srcSliceW,
            0,
            srcSliceW + 0.5,
            img.naturalHeight,
            -targetW * 0.35 + i * dstSliceW,
            -targetH * 0.5 + sway,
            dstSliceW + 0.8,
            targetH,
          );
        }

        ctx.restore();
      };

      const frameInterval = 1000 / 24;
      let lastDraw = 0;
      const start = performance.now();

      const drawFrame = (now: number, dt: number) => {
        const t = (now - start) * 0.001;
        const wantedTheme = themeRef.current;

        if (wantedTheme !== activeTheme) {
          wipeFloor = floorCanvas;
          activeTheme = wantedTheme;
          floorCanvas = buildTintedFloor(floorImg, vw, vh, dpr, activeTheme);
          wipeProgress = 0;
        }

        drawCaustics(t, activeTheme);

        // Pond floor (with expanding circular Day <-> Night wipe if transitioning)
        if (wipeFloor && wipeProgress < 1) {
          wipeProgress = Math.min(1, wipeProgress + dt * 1.45);
          ctx.drawImage(wipeFloor, 0, 0);
          ctx.save();
          ctx.scale(dpr, dpr);
          const maxR = Math.hypot(vw, vh) * 1.1;
          ctx.beginPath();
          ctx.arc(wipeX * vw, wipeY * vh, maxR * wipeProgress, 0, Math.PI * 2);
          ctx.clip();
          ctx.scale(1 / dpr, 1 / dpr);
          ctx.drawImage(floorCanvas, 0, 0);
          ctx.restore();
          if (wipeProgress >= 1) wipeFloor = null;
        } else {
          ctx.drawImage(floorCanvas, 0, 0);
        }

        ctx.save();
        ctx.scale(dpr, dpr);

        // Update & draw photo-real butterfly koi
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
          drawBendingKoi(koi, t);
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
          ctx.drawImage(petalSprite, -10, -10);
          ctx.restore();
        }

        // Photo-real lily pads & lotus blooms
        for (const pad of LILY_PLACEMENTS) {
          const sprite = pad.type === 'lotus' ? lotusPadImg : lilyPadImg;
          if (!sprite.complete || sprite.naturalWidth === 0) continue;

          const px = pad.x * vw + Math.sin(t * 0.5 + pad.x * 10) * 3;
          const py = pad.y * vh + Math.cos(t * 0.42 + pad.y * 10) * 2.5;
          const w = pad.size;
          const h = (sprite.naturalHeight / sprite.naturalWidth) * w;

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(pad.rot);
          // Soft shadow underneath pad
          ctx.fillStyle = 'rgba(8, 20, 16, 0.24)';
          ctx.beginPath();
          ctx.arc(4, 7, w * 0.44, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
          ctx.restore();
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
          ctx.lineWidth = 1.25;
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
    });

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return <canvas ref={canvasRef} className="water-backdrop" aria-hidden="true" />;
}
