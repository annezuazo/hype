import { useEffect, useState, type RefObject } from "react";

import { QUIET } from "../lib/embers";
export { QUIET } from "../lib/embers";

/** Añade la clase "visto" a los bloques .hl-revela cuando entran en pantalla */
export function useReveal(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      es => es.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
      }),
      { threshold: 0.15 },
    );
    el.querySelectorAll(".hl-revela").forEach(s => io.observe(s));
    return () => io.disconnect();
  }, [root]);
}

/** Progreso (0–1) de una sección mientras se hace scroll a su través */
export function useScrollProgress(section: RefObject<HTMLElement | null>) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const update = () => {
      const s = section.current;
      if (!s) return;
      const r = s.getBoundingClientRect();
      const vh = window.innerHeight;
      setP(Math.max(0, Math.min(1, (vh * 0.75 - r.top) / (r.height * 0.8))));
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [section]);
  return p;
}

/** Inclina una tarjeta siguiendo el ratón */
export const tilt = {
  move(e: React.PointerEvent<HTMLElement>) {
    if (QUIET) return;
    const a = e.currentTarget;
    const r = a.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    a.style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-4px)`;
  },
  leave(e: React.PointerEvent<HTMLElement>) {
    e.currentTarget.style.transform = "";
  },
};
