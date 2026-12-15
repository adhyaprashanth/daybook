import { useEffect, useRef } from 'react';

export function WaterBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0.5,
    y: 0.5,
    active: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const w = 160;
    const h = 108;
    canvas.width = w;
    canvas.height = h;

    const img = ctx.createImageData(w, h);
    const data = img.data;
    const frameInterval = 1000 / 24; // ~24 fps for low CPU & battery draw

    let rafId = 0;
    let lastDraw = 0;
    const start = performance.now();

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current = {
        x: e.clientX / Math.max(1, window.innerWidth),
        y: e.clientY / Math.max(1, window.innerHeight),
        active: true,
      };
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const drawFrame = (now: number) => {
      const t = (now - start) * 0.001;
      const px = pointerRef.current.x * w;
      const py = pointerRef.current.y * h;
      const hasPointer = pointerRef.current.active;

      for (let y = 0; y < h; y++) {
        const ny = y * 0.072;
        const tileY = y % 11 === 0;

        for (let x = 0; x < w; x++) {
          const nx = x * 0.072;

          const w1 = Math.sin(nx * 1.1 + t * 1.15 + Math.cos(ny * 0.9 - t * 0.65));
          const w2 = Math.sin(ny * 1.25 - t * 0.9 + Math.cos(nx * 1.05 + t * 0.8));
          const w3 = Math.sin((nx + ny) * 0.8 + t * 1.35);
          const w4 = Math.cos((nx - ny) * 0.9 - t * 1.0);

          const raw = (w1 + w2 + w3 + w4) * 0.25;
          const ridge = Math.max(0, 1 - Math.abs(raw) * 2.2);
          let caustic = ridge * ridge * Math.sqrt(ridge);

          if (hasPointer) {
            const dx = x - px;
            const dy = y - py;
            const distSq = dx * dx + dy * dy;
            if (distSq < 784) {
              const dist = Math.sqrt(distSq);
              const ripple = Math.sin(dist * 0.5 - t * 5.0) * (1 - dist / 28) * 0.32;
              caustic = Math.min(1, Math.max(0, caustic + ripple));
            }
          }

          const tileLine = tileY || x % 11 === 0 ? -8 : 0;

          const idx = (y * w + x) * 4;
          data[idx] = Math.min(255, Math.max(0, 166 + tileLine + caustic * 88));
          data[idx + 1] = Math.min(255, Math.max(0, 220 + tileLine + caustic * 35));
          data[idx + 2] = Math.min(255, Math.max(0, 234 + tileLine + caustic * 21));
          data[idx + 3] = 255;
        }
      }

      ctx.putImageData(img, 0, 0);
    };

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      if (now - lastDraw >= frameInterval) {
        lastDraw = now;
        drawFrame(now);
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
    drawFrame(start);

    if (!reducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="water-backdrop" aria-hidden="true" />;
}
