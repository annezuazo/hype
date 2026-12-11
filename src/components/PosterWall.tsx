// Muro de portadas que se mueve despacio (login del ordenador y bienvenida del móvil) y la H encendida
import { useEffect, useState } from "react";
import { IMG, trending } from "../api";
import type { Media } from "../types";

const FALLBACK = ["#c2410c", "#2a6a8a", "#7a2a5a", "#1f6f8b", "#b45309", "#3a3a6a", "#9a2a6a", "#16a34a", "#7c3aed", "#2a7a9a", "#a16207", "#4a2a8a"];
let cache: Media[] | null = null;

export function PosterWall({ cols = 5 }: { cols?: number }) {
  const [list, setList] = useState<Media[]>(cache ?? []);
  useEffect(() => {
    if (cache) return;
    trending("all").then(r => { cache = r.filter(m => m.poster).slice(0, 24); setList(cache); }).catch(() => {});
  }, []);
  const per = 8;
  return (
    <div className="pw" aria-hidden style={{ ["--cols" as string]: cols } as React.CSSProperties}>
      {Array.from({ length: cols }, (_, c) => {
        const items = Array.from({ length: per }, (_, i) => list.length ? list[(c * 5 + i) % list.length] : null);
        const col = items.map((m, i) => m?.poster
          ? <img key={i} src={IMG(m.poster, "w342") ?? undefined} alt="" loading="lazy" />
          : <span key={i} className="pw-ph" style={{ background: `linear-gradient(165deg, ${FALLBACK[(c * 3 + i) % FALLBACK.length]}, #120c0a 92%)` }} />);
        return <div key={c} className={`pw-col ${c % 2 ? "down" : "up"}`} style={{ marginTop: -(c % 3) * 90 }}>{col}{col}</div>;
      })}
    </div>
  );
}

/** La H con la chispa, en grande */
export function BigH({ size = 120 }: { size?: number }) {
  return <span className="big-h" style={{ fontSize: size }} aria-hidden>H<span className="big-h-spark" /></span>;
}
