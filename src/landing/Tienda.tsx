import { useCallback, useEffect, useRef, useState } from "react";
import { Embers, I, Logo } from "../components/ui";
import { cloud } from "../lib/supabase";
import { TEXTS, initialLang, type Key, type Lang } from "./i18n";
import { COLORS, Garment, PRODUCTS, euros, type Product } from "./merch";
import { tilt, useReveal } from "./effects";
import "./landing.css";
import "./shop.css";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Guarda el correo en la lista de espera (o en el navegador si aún no hay base de datos) */
async function joinWaitlist(email: string, p: Product, color: string, size: string | null, lang: Lang) {
  const row = { email: email.trim().toLowerCase(), product: p.id, color, size, lang };
  if (!cloud) {
    try { localStorage.setItem(`hype:merch:${p.id}`, row.email); } catch { /* nada */ }
    return true;
  }
  const { error } = await cloud.from("merch_waitlist").insert(row);
  return !error || error.code === "23505"; // ya estaba apuntado = bien
}

function ProductCard({ p, lang, t, onOpen }: { p: Product; lang: Lang; t: (k: Key) => string; onOpen: (p: Product, color: string) => void }) {
  const [color, setColor] = useState(p.colors[0]);
  return (
    <article className="sh-card">
      <button type="button" className="sh-card-img" onClick={() => onOpen(p, color)} onPointerMove={tilt.move} onPointerLeave={tilt.leave} aria-label={p.name[lang]}>
        {p.tag && <span className="sh-tag">{p.tag[lang]}</span>}
        <span className="sh-soon">{t("s.pronto")}</span>
        <Garment p={p} color={color} />
      </button>
      <div className="sh-card-info">
        <button type="button" className="sh-card-name" onClick={() => onOpen(p, color)}>{p.name[lang]}</button>
        <span className="sh-price">{euros(p.price, lang)}</span>
      </div>
      <div className="sh-swatches" role="group" aria-label={t("s.color")}>
        {p.colors.map(c => (
          <button key={c} type="button" className="sh-sw" aria-pressed={c === color} title={COLORS[c][lang]} aria-label={COLORS[c][lang]}
            style={{ ["--c" as string]: COLORS[c].hex }} onClick={() => setColor(c)} />
        ))}
      </div>
    </article>
  );
}

function ProductModal({ p, initialColor, lang, t, onClose }: { p: Product; initialColor: string; lang: Lang; t: (k: Key) => string; onClose: () => void }) {
  const [color, setColor] = useState(initialColor);
  const [size, setSize] = useState<string | null>(p.sizes ? (p.sizes.includes("M") ? "M" : p.sizes[0]) : null);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "ok" | "err" | "bad">("idle");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) { setState("bad"); return; }
    setState("busy");
    setState((await joinWaitlist(email, p, color, size, lang).catch(() => false)) ? "ok" : "err");
  };

  return (
    <div className="sh-modal" role="dialog" aria-modal="true" aria-label={p.name[lang]} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sh-modal-box" ref={box} tabIndex={-1}>
        <button type="button" className="sh-x" onClick={onClose} aria-label={t("s.cerrar")}><span className="hl-ico">{I.close}</span></button>
        <div className="sh-modal-img"><Garment p={p} color={color} size={420} /></div>
        <div className="sh-modal-info">
          <span className="sh-kicker">{t("t.kicker")}</span>
          <h2>{p.name[lang]}</h2>
          <div className="sh-modal-price"><b>{euros(p.price, lang)}</b><small>{t("s.precio")}</small></div>

          <div className="sh-lbl">{t("s.color")} · <span>{COLORS[color][lang]}</span></div>
          <div className="sh-swatches big">
            {p.colors.map(c => (
              <button key={c} type="button" className="sh-sw" aria-pressed={c === color} aria-label={COLORS[c][lang]} style={{ ["--c" as string]: COLORS[c].hex }} onClick={() => setColor(c)} />
            ))}
          </div>

          {p.sizes && (
            <>
              <div className="sh-lbl">{t("s.talla")}</div>
              <div className="sh-sizes">
                {p.sizes.map(s => <button key={s} type="button" aria-pressed={s === size} onClick={() => setSize(s)}>{s}</button>)}
              </div>
            </>
          )}

          {state === "ok" ? (
            <div className="sh-ok" role="status"><span className="hl-ico">{I.check}</span>{t("s.ok")}</div>
          ) : (
            <form className="sh-form" onSubmit={submit} noValidate>
              <input type="email" inputMode="email" autoComplete="email" placeholder={t("s.email")} aria-label={t("s.email")} value={email}
                onChange={e => { setEmail(e.target.value); if (state !== "busy") setState("idle"); }} aria-invalid={state === "bad"} />
              <button type="submit" className="hl-btn hl-btn-fire" disabled={state === "busy"}>{state === "busy" ? "…" : t("s.avisame")}</button>
            </form>
          )}
          {(state === "bad" || state === "err") && <p className="sh-err" role="alert">{t(state === "bad" ? "s.mal" : "s.err")}</p>}
          <p className="sh-legal">{t("s.legal")}</p>
        </div>
      </div>
    </div>
  );
}

const FILTERS: { k: "todo" | Product["cat"]; label: Key }[] = [
  { k: "todo", label: "s.todo" }, { k: "camis", label: "s.camis" }, { k: "sudas", label: "s.sudas" }, { k: "acc", label: "s.acc" },
];

export function Tienda() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = useCallback((k: Key) => TEXTS[lang][k], [lang]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["k"]>("todo");
  const [open, setOpen] = useState<{ p: Product; color: string } | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useReveal(root);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `HYPE Store · ${t("s.heroT")}`;
    try { localStorage.setItem("hype:lang", lang); } catch { /* nada */ }
  }, [lang, t]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const list = PRODUCTS.filter(p => filter === "todo" || p.cat === filter);
  const hero = PRODUCTS[1];

  return (
    <div className="hl sh" ref={root}>
      <header className={`hl-cab${scrolled ? " scrolled" : ""}`}>
        <div className="hl-cab-in">
          <a href="/" className="hl-mini" aria-label="HYPE"><Logo size={22} /></a>
          <span className="sh-store-word">STORE</span>
          <nav className="hl-nav" aria-label="Secciones">
            <a href="/">{t("s.volver")}</a>
            <a href="/#descarga">{t("nav.desc")}</a>
          </nav>
          <div className="hl-lang" role="group" aria-label="Idioma / Hizkuntza / Language">
            {(["es", "eu", "en"] as Lang[]).map(l => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{l === "eu" ? "EUS" : l.toUpperCase()}</button>)}
          </div>
        </div>
      </header>

      <div className="sh-cinta" aria-hidden>
        <div className="sh-cinta-in">{Array.from({ length: 6 }).map((_, i) => <span key={i}>{t("s.cinta")} ·&nbsp;</span>)}</div>
      </div>

      <main>
        <section className="sh-hero">
          <div className="hl-embers soft"><Embers count={50} /></div>
          <div className="sh-hero-txt">
            <span className="sh-kicker">{t("t.kicker")}</span>
            <h1>{t("s.heroT")}<span className="hl-dot">.</span></h1>
            <p>{t("s.heroD")}</p>
            <button type="button" className="hl-btn hl-btn-fire lg" onClick={() => setOpen({ p: hero, color: hero.colors[0] })}>
              {t("s.avisame")}<span className="hl-ico arrow">{I.arrow}</span>
            </button>
          </div>
          <button type="button" className="sh-hero-img" onClick={() => setOpen({ p: hero, color: hero.colors[0] })} aria-label={hero.name[lang]}>
            <Garment p={hero} color="negro" size={520} />
            <span className="sh-hero-price">{hero.name[lang]} · {euros(hero.price, lang)}</span>
          </button>
        </section>

        <section className="sh-shop hl-revela" id="productos">
          <div className="sh-filters" role="group" aria-label="Filtros">
            {FILTERS.map(f => (
              <button key={f.k} type="button" className={`hl-mood${filter === f.k ? " on" : ""}`} aria-pressed={filter === f.k} onClick={() => setFilter(f.k)}>{t(f.label)}</button>
            ))}
            <span className="sh-count">{list.length}</span>
          </div>
          <div className="sh-grid">
            {list.map(p => <ProductCard key={p.id} p={p} lang={lang} t={t} onOpen={(p, color) => setOpen({ p, color })} />)}
          </div>
        </section>
      </main>

      <footer className="hl-pie">
        <Logo size={26} />
        <div><small>{t("pie.txt")} · Store · {new Date().getFullYear()}</small></div>
      </footer>

      {open && <ProductModal key={open.p.id} p={open.p} initialColor={open.color} lang={lang} t={t} onClose={() => setOpen(null)} />}
    </div>
  );
}
