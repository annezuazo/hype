import { useEffect, type RefObject } from "react";
import { rgba } from "../util";

export const QUIET = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Fondo vivo: líneas que fluyen y dejan estela, atraídas suavemente por el ratón.
 * De vez en cuando suelta un "%" que sube y se desvanece, como una etiqueta de rebaja.
 */
export type FlowColors = { hot: string; cold: string };

export function useFlowField(canvas: RefObject<HTMLCanvasElement | null>, zone: RefObject<HTMLElement | null>, colors: FlowColors = { hot: "#ff3d57", cold: "#f7f3ec" }, count = 16) {
  useEffect(() => {
    const cv = canvas.current;
    const area = zone.current;
    if (!cv || !area || QUIET) return;
    const cx = cv.getContext("2d");
    if (!cx) return;

    let W = 0, H = 0, raf = 0, t = 0;
    const mouse = { x: -9999, y: -9999 };
    type P = { x: number; y: number; a: number; v: number; f: number; hot: boolean; life: number };
    type Tag = { x: number; y: number; s: number; life: number; max: number };
    const ps: P[] = [];
    const tags: Tag[] = [];

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const spawn = (i: number): P => ({
      x: Math.random() * W, y: H * (0.2 + Math.random() * 0.75), a: Math.random() * Math.PI * 2,
      v: 0.6 + Math.random() * 0.9, f: 0.002 + Math.random() * 0.004, hot: i % 3 === 0, life: 0,
    });
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    size();
    for (let i = 0; i < count; i++) ps.push(spawn(i));

    const onMove = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    };
    const onLeave = () => { mouse.x = mouse.y = -9999; };
    area.addEventListener("pointermove", onMove);
    area.addEventListener("pointerleave", onLeave);

    const frame = () => {
      t++;
      cx.globalCompositeOperation = "destination-out";
      cx.fillStyle = "rgba(0,0,0,0.04)";
      cx.fillRect(0, 0, W, H);
      cx.globalCompositeOperation = "source-over";

      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        const x0 = p.x, y0 = p.y;
        p.a += Math.sin((p.y + t * 0.6) * p.f) * 0.012 + Math.cos((p.x - t * 0.6) * p.f) * 0.012;
        const dx = mouse.x - p.x, dy = mouse.y - p.y, d = Math.hypot(dx, dy);
        if (d < 240 && d > 30) {
          let dif = Math.atan2(dy, dx) - p.a;
          dif = Math.atan2(Math.sin(dif), Math.cos(dif));
          p.a += dif * 0.014;
        }
        p.x += Math.cos(p.a) * p.v;
        p.y += Math.sin(p.a) * p.v * 0.6;
        p.life++;
        cx.strokeStyle = p.hot ? rgba(colors.hot, 0.6) : rgba(colors.cold, 0.14);
        cx.lineWidth = p.hot ? 1.4 : 1;
        cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(p.x, p.y); cx.stroke();
        if (p.hot && t % 3 === 0) {
          cx.fillStyle = rgba(colors.hot, 0.9);
          cx.beginPath(); cx.arc(p.x, p.y, 1.6, 0, 7); cx.fill();
        }
        // De vez en cuando, una etiqueta "%" sale de una línea roja
        if (p.hot && Math.random() < 0.0016 && tags.length < 5) tags.push({ x: p.x, y: p.y, s: 12 + Math.random() * 14, life: 0, max: 160 + Math.random() * 120 });
        if (p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40 || p.life > 1400) ps[i] = spawn(i);
      }

      for (let i = tags.length - 1; i >= 0; i--) {
        const g = tags[i];
        g.life++;
        g.y -= 0.35;
        const k = g.life / g.max;
        const alpha = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
        cx.save();
        cx.translate(g.x, g.y);
        cx.rotate(-0.12);
        cx.font = `700 ${g.s}px 'Space Grotesk', system-ui, sans-serif`;
        cx.fillStyle = rgba(colors.hot, Math.max(0, alpha) * 0.55);
        cx.fillText("%", 0, 0);
        cx.restore();
        if (g.life >= g.max) tags.splice(i, 1);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerleave", onLeave);
    };
  }, [canvas, zone, colors.hot, colors.cold, count]);
}

