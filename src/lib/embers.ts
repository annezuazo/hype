import { useEffect, type RefObject } from "react";

export const QUIET = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Brasas que suben desde abajo como de una hoguera: parpadean, se mecen
 * y se apartan un poco del ratón o del dedo, como si soplaras.
 */
export function useEmbers(canvas: RefObject<HTMLCanvasElement | null>, zone: RefObject<HTMLElement | null>, count = 60) {
  useEffect(() => {
    const cv = canvas.current;
    const area = zone.current;
    if (!cv || QUIET) return;
    const cx = cv.getContext("2d");
    if (!cx) return;

    let W = 0, H = 0, raf = 0, t = 0;
    const wind = { x: -9999, y: -9999 };
    type E = { x: number; y: number; vy: number; r: number; life: number; max: number; hue: number; sway: number; ph: number };
    const es: E[] = [];
    const COLORS = [[255, 210, 63], [255, 106, 26], [255, 61, 110], [255, 140, 60]];

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const spawn = (anywhere = false): E => ({
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : H + 10,
      vy: 0.35 + Math.random() * 1.1,
      r: 0.8 + Math.random() * 2.4,
      life: 0,
      max: 260 + Math.random() * 380,
      hue: Math.floor(Math.random() * COLORS.length),
      sway: 0.3 + Math.random() * 0.9,
      ph: Math.random() * Math.PI * 2,
    });
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    size();
    for (let i = 0; i < count; i++) es.push(spawn(true));

    const onMove = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      wind.x = e.clientX - r.left; wind.y = e.clientY - r.top;
    };
    const onLeave = () => { wind.x = wind.y = -9999; };
    area?.addEventListener("pointermove", onMove);
    area?.addEventListener("pointerleave", onLeave);

    const frame = () => {
      t++;
      cx.clearRect(0, 0, W, H);
      cx.globalCompositeOperation = "lighter";
      for (let i = 0; i < es.length; i++) {
        const e = es[i];
        e.life++;
        e.y -= e.vy;
        e.x += Math.sin(t * 0.02 + e.ph) * e.sway * 0.4;
        const dx = e.x - wind.x, dy = e.y - wind.y, d = Math.hypot(dx, dy);
        if (d < 120 && d > 1) { e.x += (dx / d) * 1.6; e.y += (dy / d) * 0.8; }
        const k = e.life / e.max;
        const flicker = 0.65 + Math.sin(t * 0.3 + e.ph * 3) * 0.35;
        const alpha = Math.max(0, (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85)) * flicker;
        const [r, g, b] = COLORS[e.hue];
        const glow = cx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 4);
        glow.addColorStop(0, `rgba(${r},${g},${b},${alpha})`);
        glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
        cx.fillStyle = glow;
        cx.beginPath(); cx.arc(e.x, e.y, e.r * 4, 0, Math.PI * 2); cx.fill();
        if (e.life >= e.max || e.y < -20) es[i] = spawn();
      }
      cx.globalCompositeOperation = "source-over";
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      area?.removeEventListener("pointermove", onMove);
      area?.removeEventListener("pointerleave", onLeave);
    };
  }, [canvas, zone, count]);
}
