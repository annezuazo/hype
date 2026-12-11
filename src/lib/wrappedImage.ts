import { tr } from "../i18n";
// Imagen para compartir el Wrapped (formato historia 9:16, 1080×1920).
// Se dibuja en un canvas y se comparte como foto: Instagram, WhatsApp, TikTok o guardar.

import { IMG } from "../api";

export type ShareKind = "horas" | "top" | "persona";
export type ShareData = {
  year: number; name: string; hours: number; count: number; series: number; movies: number;
  genre: string | null; genrePct: number; persona: { name: string; text: string };
  top: { title: string; poster?: string | null; rating?: number; type: "movie" | "tv" }[];
};

const W = 1080, H = 1920;
const DISPLAY = "Unbounded, 'Arial Black', sans-serif";
const SANS = "Manrope, -apple-system, system-ui, sans-serif";
const FLAME = new Path2D("M12 2.5c2.2 4.3 6.5 6.4 6.5 11.6a6.5 6.5 0 0 1-13 0c0-3.2 1.8-5.3 3.2-6.4.1 2 1 3.3 2.3 3.6-.4-3.3.1-6.3 1-8.8z");

function flame(c: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  c.save(); c.translate(x, y); c.scale(size / 24, size / 24); c.fillStyle = color; c.fill(FLAME); c.restore();
}

function loadImg(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise(res => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
    setTimeout(() => res(null), 6000);
  });
}

/** Parte el texto en líneas que quepan en `max` píxeles */
function lines(c: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    const t = line ? `${line} ${w}` : w;
    if (c.measureText(t).width > max && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

function frame(c: CanvasRenderingContext2D, d: ShareData, kind: ShareKind) {
  // Fondo
  if (kind === "horas") {
    const g = c.createLinearGradient(0, 0, W * 0.6, H);
    g.addColorStop(0, "#ff8a3d"); g.addColorStop(0.38, "#e94a0e"); g.addColorStop(0.72, "#d81f58"); g.addColorStop(1, "#5a0f2c");
    c.fillStyle = g;
  } else c.fillStyle = "#120c0a";
  c.fillRect(0, 0, W, H);
  if (kind !== "horas") {
    const r = c.createRadialGradient(W, 0, 0, W, 0, 1100);
    r.addColorStop(0, kind === "top" ? "rgba(31,111,139,.6)" : "rgba(255,90,31,.45)"); r.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = r; c.fillRect(0, 0, W, H);
  }
  // Llamas de fondo
  c.globalAlpha = kind === "horas" ? 0.13 : 0.07;
  flame(c, 640, 1060, 720, "#fff");
  c.globalAlpha = 1;
  // Cabecera
  c.fillStyle = "#fff3ec";
  c.font = `900 64px ${DISPLAY}`; c.textBaseline = "alphabetic";
  c.fillText("HYPE", 90, 190);
  const hw = c.measureText("HYPE").width;
  flame(c, 90 + hw + 4, 122, 34, kind === "horas" ? "#ffd23f" : "#ff5a1f");
  c.font = `800 30px ${SANS}`;
  c.fillText(`WRAPPED ${d.year}`.split("").join(String.fromCharCode(8202)), 90, 250);
  // Pie
  c.font = `700 32px ${SANS}`; c.globalAlpha = 0.75;
  c.fillText(location.host || "hype", 90, H - 110);
  c.globalAlpha = 1;
}

export async function drawShare(d: ShareData, kind: ShareKind): Promise<Blob | null> {
  try { await document.fonts?.ready; } catch { /* nada */ }
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  if (!c) return null;
  frame(c, d, kind);
  c.fillStyle = "#fff3ec";

  if (kind === "horas") {
    c.font = `700 56px ${SANS}`;
    c.fillText(tr("{0} se ha pasado", d.name), 90, 640);
    const n = String(d.hours);
    let size = 420;
    c.font = `900 ${size}px ${DISPLAY}`;
    while (c.measureText(n).width > W - 180 && size > 160) { size -= 20; c.font = `900 ${size}px ${DISPLAY}`; }
    c.fillText(n, 70, 640 + size * 0.95);
    c.font = `800 70px ${DISPLAY}`;
    let y = 640 + size * 0.95 + 110;
    for (const l of lines(c, tr("hora{0} viendo series y pelis", d.hours === 1 ? "" : "s"), W - 180)) { c.fillText(l, 90, y); y += 84; }
    // Tarjetas
    const cards: [number, string][] = [[d.count, tr("títulos")], [d.series, tr("series")], [d.movies, tr("pelis")]];
    const cw = (W - 180 - 40) / 3;
    cards.forEach(([v, l], i) => {
      const x = 90 + i * (cw + 20), top = H - 470;
      c.fillStyle = "rgba(18,12,10,.28)"; roundRect(c, x, top, cw, 210, 40); c.fill();
      c.fillStyle = "#fff3ec"; c.font = `900 76px ${DISPLAY}`; c.fillText(String(v), x + 36, top + 110);
      c.font = `700 34px ${SANS}`; c.fillText(l, x + 36, top + 165);
    });
  }

  if (kind === "top") {
    c.font = `700 48px ${SANS}`; c.fillStyle = "#c9b5aa";
    c.fillText(d.genre ? tr("Mi género del año") : tr("Mi año"), 90, 420);
    c.fillStyle = "#ff5a1f"; c.font = `900 120px ${DISPLAY}`;
    let y = 545;
    for (const l of lines(c, d.genre ?? tr("Variado"), W - 180).slice(0, 2)) { c.fillText(l, 84, y); y += 128; }
    c.fillStyle = "#c9b5aa"; c.font = `800 34px ${SANS}`;
    c.fillText(tr("MI TOP {0}", Math.min(5, d.top.length)).split("").join(String.fromCharCode(8202)), 90, y + 30);
    const imgs = await Promise.all(d.top.slice(0, 5).map(t => loadImg(IMG(t.poster, "w185"))));
    let ty = y + 90;
    d.top.slice(0, 5).forEach((t, i) => {
      c.fillStyle = "#ffd23f"; c.font = `900 64px ${DISPLAY}`; c.fillText(String(i + 1), 90, ty + 120);
      const px = 180, pw = 116, ph = 174;
      c.save(); roundRect(c, px, ty, pw, ph, 18); c.clip();
      const im = imgs[i];
      if (im) c.drawImage(im, px, ty, pw, ph);
      else { const g = c.createLinearGradient(px, ty, px, ty + ph); g.addColorStop(0, "#c2410c"); g.addColorStop(1, "#5a0f2c"); c.fillStyle = g; c.fillRect(px, ty, pw, ph); }
      c.restore();
      c.fillStyle = "#fff3ec"; c.font = `800 46px ${SANS}`;
      const title = lines(c, t.title, W - 90 - 340)[0] + (lines(c, t.title, W - 90 - 340).length > 1 ? "…" : "");
      c.fillText(title, 340, ty + 78);
      if (t.rating) for (let k = 0; k < 5; k++) flame(c, 340 + k * 46, ty + 100, 40, k < t.rating ? "#ff5a1f" : "rgba(255,243,236,.18)");
      else { c.fillStyle = "#c9b5aa"; c.font = `700 34px ${SANS}`; c.fillText(t.type === "movie" ? "Peli" : "Serie", 340, ty + 134); }
      ty += 210;
    });
  }

  if (kind === "persona") {
    c.font = `700 56px ${SANS}`;
    c.fillText(tr("{0} este año ha sido…", d.name), 90, 560);
    const top = 640, h = 760;
    c.fillStyle = "#ffd23f"; roundRect(c, 90, top, W - 180, h, 64); c.fill();
    c.fillStyle = "#1c100b"; c.font = `800 32px ${SANS}`;
    c.fillText("PERSONALIDAD HYPE".split("").join(String.fromCharCode(8202)), 150, top + 110);
    c.font = `900 104px ${DISPLAY}`;
    let y = top + 250;
    for (const l of lines(c, d.persona.name, W - 300).slice(0, 3)) { c.fillText(l, 146, y); y += 112; }
    c.font = `600 44px ${SANS}`;
    y += 20;
    for (const l of lines(c, d.persona.text, W - 300).slice(0, 4)) { c.fillText(l, 150, y); y += 60; }
    c.fillStyle = "#fff3ec"; c.font = `800 48px ${SANS}`;
    if (d.genre) c.fillText((d.count === 1 ? tr("{0} · 1 título", d.genre) : tr("{0} · {1} títulos", d.genre, d.count)), 90, top + h + 120);
  }

  return new Promise(res => cv.toBlob(b => res(b), "image/png"));
}

/** Comparte la imagen (Instagram, WhatsApp…) o, si el móvil no puede, la descarga */
export async function shareImage(blob: Blob, year: number): Promise<"shared" | "downloaded" | "cancelled"> {
  const file = new File([blob], `hype-wrapped-${year}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return "shared"; } catch { return "cancelled"; }
  }
  downloadImage(blob, year);
  return "downloaded";
}

export function downloadImage(blob: Blob, year: number) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `hype-wrapped-${year}.png`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
