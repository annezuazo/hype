import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import { Embers, I, Logo, Poster, ProviderBadge } from "../components/ui";
import { cleanProviders, details, discover, isDemo, providerLink, trending, whereToWatch } from "../api";
import type { Detail, Media, MediaType, Provider } from "../types";
import { shuffle } from "../util";
import { TEXTS, initialLang, type Key, type Lang } from "./i18n";
import { CATEGORIES, catGenres } from "../genres";
import { Garment, PRODUCTS, euros } from "./merch";
import { QUIET, tilt, useReveal, useScrollProgress } from "./effects";
import "./landing.css";
import "./shop.css";

/** Muro de pósters reales detrás del inicio, moviéndose despacio */
function PosterWall() {
  const [rows, setRows] = useState<Media[][] | null>(null);
  useEffect(() => {
    Promise.all([trending("all"), trending("movie"), trending("tv")])
      .then(([a, b, c]) => setRows([a, b, c].map(r => r.filter(m => m.poster || isDemo()).slice(0, 18))))
      .catch(() => setRows(null));
  }, []);
  if (!rows) return null;
  return (
    <div className="hl-wall" aria-hidden>
      {rows.map((row, i) => (
        <div key={i} className={`hl-wall-row${i % 2 ? " rev" : ""}`} style={{ ["--d" as string]: `${90 + i * 25}s` }}>
          {[...row, ...row].map((m, j) => <div key={j} className="hl-wall-p"><Poster m={m} width={160} /></div>)}
        </div>
      ))}
    </div>
  );
}

function Title({ children, end = "." }: { children: ReactNode; end?: string }) {
  return <h2 className="hl-h2">{children}<span className="hl-dot">{end}</span></h2>;
}

/** Cómo funciona: una llama recorre los tres pasos al hacer scroll */
function Steps({ t }: { t: (k: Key) => string }) {
  const sec = useRef<HTMLDivElement>(null);
  const p = useScrollProgress(sec);
  const steps: [ReactNode, Key, Key][] = [[I.check, "s1", "s1d"], [I.flame, "s2", "s2d"], [I.star, "s3", "s3d"]];
  return (
    <div className="hl-path" ref={sec} style={{ ["--p" as string]: `${(p * 100).toFixed(1)}%` }}>
      <div className="hl-via"><div className="hl-via-luz" /><span className="hl-via-fuego" /></div>
      <ol className="hl-stops">
        {steps.map(([ic, a, b], n) => (
          <li key={a} className={p >= n / 2 - 0.02 ? "on" : ""}>
            <span className="hl-num">{n + 1}</span>
            <span className="hl-disc">{ic}</span>
            <h3>{t(a)}</h3>
            <p>{t(b)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Ficha real: un título del momento con sus plataformas de verdad y el botón para ir a verlo */
function WhereCard({ t }: { t: (k: Key) => string }) {
  const [d, setD] = useState<Detail | null>(null);
  useEffect(() => {
    (async () => {
      const top = await trending("all").catch(() => [] as Media[]);
      for (const m of top.slice(0, 10)) {
        const det = await details(m.type, m.id).catch(() => null);
        if (det && cleanProviders(det.where.stream).length >= 2) { setD({ ...det, where: { ...det.where, stream: cleanProviders(det.where.stream) } }); return; }
      }
      for (const m of top.slice(0, 10)) {
        const det = await details(m.type, m.id).catch(() => null);
        if (det && det.where.stream.length) { setD({ ...det, where: { ...det.where, stream: cleanProviders(det.where.stream) } }); return; }
      }
    })();
  }, []);
  if (!d) return <figure className="hl-where"><div className="skel" style={{ height: 300 }} /></figure>;
  const meta = [d.type === "movie" ? t("q.peli") : t("q.serie"), d.year, d.rating ? `★ ${d.rating.toFixed(1)}` : ""].filter(Boolean).join(" · ");
  return (
    <figure className="hl-where">
      <div className="hl-where-top">
        <div style={{ width: 84, flexShrink: 0 }}><Poster m={d} width={84} /></div>
        <div style={{ minWidth: 0 }}>
          <b>{d.title}</b>
          <small>{meta}</small>
        </div>
      </div>
      {d.where.stream.slice(0, 3).map((p, i) => {
        const href = providerLink(p, d.title, d.where.link);
        return (
          <div key={p.id} className="hl-where-row" style={{ ["--i" as string]: i }}>
            <ProviderBadge p={p} size={36} />
            <span>{p.name}</span>
            {href && <a className="hl-where-go" href={href} target="_blank" rel="noopener noreferrer">{t("w.ver")} ↗</a>}
          </div>
        );
      })}
      {d.where.rent.length > 0 && (
        <div className="hl-where-row alq" style={{ ["--i" as string]: 3 }}>
          <span className="hl-where-lbl">{t("w.alq")}</span>
          {d.where.rent.slice(0, 5).map(p => <ProviderBadge key={p.id} p={p} size={28} />)}
        </div>
      )}
      <figcaption>{isDemo() ? t("w.nota") : t("w.real")}</figcaption>
    </figure>
  );
}

const MOODS: { k: Key; genres: number[] }[] = [
  { k: "q.m1", genres: [35] }, { k: "q.m2", genres: [27] }, { k: "q.m3", genres: [53, 9648] }, { k: "q.m4", genres: [18] }, { k: "q.m5", genres: [878, 14] },
];

function Tonight({ t }: { t: (k: Key) => string }) {
  const [mood, setMood] = useState(0);
  const [ideas, setIdeas] = useState<Record<number, Media[]>>({});
  const [i, setI] = useState(0);
  const [where, setWhere] = useState<Provider | null>(null);
  const touched = useRef(false);

  useEffect(() => {
    if (ideas[mood]) return;
    discover({ type: "movie", genres: MOODS[mood].genres })
      .then(r => setIdeas(x => ({ ...x, [mood]: shuffle(r.filter(m => m.poster || isDemo())) })))
      .catch(() => setIdeas(x => ({ ...x, [mood]: [] })));
  }, [mood, ideas]);

  // Si nadie toca nada, va cambiando de ánimo sola
  useEffect(() => {
    if (QUIET) return;
    const id = setInterval(() => {
      if (touched.current) return;
      setMood(m => (m + 1) % MOODS.length);
      setI(0);
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const list = ideas[mood] ?? [];
  const idea = list.length ? list[i % list.length] : null;

  useEffect(() => {
    setWhere(null);
    if (idea) whereToWatch(idea.type, idea.id).then(w => setWhere(cleanProviders(w.stream)[0] ?? null)).catch(() => setWhere(null));
  }, [idea]);

  return (
    <div className="hl-tonight">
      <div>
        <div className="hl-moods" role="group" aria-label={t("nav.que")}>
          {MOODS.map((m, n) => (
            <button key={m.k} type="button" className={`hl-mood${n === mood ? " on" : ""}`} aria-pressed={n === mood}
              onClick={() => { touched.current = true; setMood(n); setI(0); }}>{t(m.k)}</button>
          ))}
        </div>
        <p className="hl-lead">{t("q.desc")}</p>
      </div>
      <div className="hl-idea-zone">
        {idea ? (
          <div key={`${mood}-${idea.id}`} className="hl-idea">
            <div style={{ width: 110, flexShrink: 0, boxShadow: "0 16px 40px rgba(0,0,0,.5)", borderRadius: 14 }}><Poster m={idea} width={110} /></div>
            <div className="hl-idea-info">
              <b>{idea.title}</b>
              <small>{t("q.peli")}{idea.year ? ` · ${idea.year}` : ""}{idea.rating ? ` · ★ ${idea.rating.toFixed(1)}` : ""}</small>
              {where && <span className="hl-idea-prov"><ProviderBadge p={where} size={24} />{where.name}</span>}
            </div>
          </div>
        ) : <div className="hl-idea"><div className="skel" style={{ width: "100%", height: 165 }} /></div>}
        <button type="button" className="hl-btn hl-btn-line" onClick={() => { touched.current = true; setI(n => n + 1); }}>
          <span className="hl-ico">{I.shuffle}</span>{t("q.otra")}
        </button>
        <small className="hl-note">{isDemo() ? t("q.nota") : t("q.real")}</small>
      </div>
    </div>
  );
}

/** Todas las categorías, con lo que más se ve ahora en cada una */
function Categorias({ t, lang }: { t: (k: Key) => string; lang: Lang }) {
  const [cat, setCat] = useState("thriller");
  const [type, setType] = useState<MediaType>("movie");
  const [cache, setCache] = useState<Record<string, Media[]>>({});
  const c = CATEGORIES.find(x => x.key === cat)!;
  const genres = catGenres(c, type);
  const key = `${cat}-${type}`;

  useEffect(() => {
    if (!genres || cache[key]) return;
    discover({ type, genres })
      .then(r => setCache(x => ({ ...x, [key]: r.filter(m => m.poster || isDemo()).slice(0, 12) })))
      .catch(() => setCache(x => ({ ...x, [key]: [] })));
  }, [key, genres, cache, type]);

  const pick = (k: string) => {
    const n = CATEGORIES.find(x => x.key === k)!;
    setCat(k);
    if (!catGenres(n, type)) setType(type === "movie" ? "tv" : "movie");
  };
  const list = cache[key];

  return (
    <div className="hl-cats">
      <div className="hl-cats-bar" role="group" aria-label={t("nav.cat")}>
        {CATEGORIES.map(x => <button key={x.key} type="button" className={`hl-mood${x.key === cat ? " on" : ""}`} aria-pressed={x.key === cat} onClick={() => pick(x.key)}>{x[lang]}</button>)}
      </div>
      <div className="hl-cats-type" role="group">
        {(["movie", "tv"] as MediaType[]).map(ty => (
          <button key={ty} type="button" className={`hl-mood${type === ty ? " on" : ""}`} aria-pressed={type === ty} disabled={!catGenres(c, ty)} onClick={() => setType(ty)}>
            {ty === "movie" ? t("c.pelis") : t("c.series")}
          </button>
        ))}
      </div>
      <div className="hl-cats-grid" aria-live="polite">
        {list
          ? list.map((m, i) => (
            <figure key={`${key}-${m.id}`} style={{ animationDelay: `${i * 40}ms` }}>
              <Poster m={m} width={180} />
              <figcaption>{m.title}<small>{m.year}{m.rating ? ` · ★ ${m.rating.toFixed(1)}` : ""}</small></figcaption>
            </figure>
          ))
          : Array.from({ length: 12 }).map((_, i) => <div key={i} className="skel" style={{ aspectRatio: "2 / 3", borderRadius: 14 }} />)}
      </div>
      <small className="hl-note">{isDemo() ? t("q.nota") : t("w.real")}</small>
    </div>
  );
}

/** Adelanto de la tienda */
function StoreTeaser({ t, lang }: { t: (k: Key) => string; lang: Lang }) {
  const picks = [PRODUCTS[0], PRODUCTS[1], PRODUCTS[3]];
  return (
    <div className="hl-store">
      <div>
        <span className="sh-kicker">{t("t.kicker")}</span>
        <h2 className="hl-h2" style={{ marginTop: 14 }}>{t("t.titulo")}<span className="hl-dot">.</span></h2>
        <p className="hl-lead">{t("t.desc")}</p>
        <a className="hl-btn hl-btn-fire" href="/tienda" style={{ marginTop: 30 }}>{t("t.ver")}<span className="hl-ico arrow">{I.arrow}</span></a>
      </div>
      <div className="hl-store-grid">
        {picks.map((p, i) => (
          <a key={p.id} className="hl-store-item" href="/tienda" onPointerMove={tilt.move} onPointerLeave={tilt.leave}>
            <Garment p={p} color={p.colors[i === 2 ? 1 : 0]} />
            <b>{p.name[lang]}</b>
            <small>{euros(p.price, lang)}</small>
          </a>
        ))}
      </div>
    </div>
  );
}

function Qr({ label }: { label: string }) {
  const [svg, setSvg] = useState("");
  const url = location.origin;
  useEffect(() => {
    QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#120c0aff", light: "#fff3ecff" } }).then(setSvg).catch(() => setSvg(""));
  }, [url]);
  return (
    <div className="hl-qr">
      {/* El SVG lo genera la librería a partir de nuestra propia dirección */}
      <div className="hl-qr-img" role="img" aria-label={`QR: ${url}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <b>{label}</b>
      <small>{url.replace(/^https?:\/\//, "")}</small>
    </div>
  );
}

export function Landing() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = useCallback((k: Key) => TEXTS[lang][k], [lang]);
  const root = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useReveal(root);

  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem("hype:lang", lang); } catch { /* nada */ }
  }, [lang]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <div className="hl" ref={root}>
      <header className={`hl-cab${scrolled ? " scrolled" : ""}`}>
        <div className="hl-cab-in">
          <a href="#inicio" className="hl-mini" aria-label="HYPE"><Logo size={22} /></a>
          <nav className="hl-nav" aria-label="Secciones">
            <a href="#como">{t("nav.como")}</a>
            <a href="#quevemos">{t("nav.que")}</a>
            <a href="#categorias">{t("nav.cat")}</a>
            <a href="/tienda">{t("nav.tienda")}</a>
            <a href="#descarga">{t("nav.desc")}</a>
          </nav>
          <div className="hl-lang" role="group" aria-label="Idioma / Hizkuntza / Language">
            <button type="button" aria-pressed={lang === "es"} onClick={() => setLang("es")}>ES</button>
            <button type="button" aria-pressed={lang === "eu"} onClick={() => setLang("eu")}>EUS</button>
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
          </div>
          <a className="hl-btn hl-btn-fire sm" href="#descarga">{t("nav.desc")}</a>
        </div>
      </header>

      <main>
        {/* 1. Inicio: brasas, el logo se enciende y el móvil con la app de verdad */}
        <section className="hl-hero" id="inicio">
          <PosterWall />
          <div className="hl-embers"><Embers count={90} /></div>
          <div className="hl-hoguera" aria-hidden />
          <div className="hl-hero-l">
            <Logo size={150} ignite style={{ fontSize: "clamp(96px, 12vw, 168px)" }} />
            <p className="hl-tag">{t("h.tag")}</p>
            <p className="hl-sub">{t("h.sub")}</p>
            <div className="hl-acc">
              <a className="hl-btn hl-btn-fire lg" href="#descarga">{t("h.cta")}<span className="hl-ico arrow">{I.arrow}</span></a>
              <a className="hl-btn hl-btn-line" href="#como">{t("nav.como")}</a>
            </div>
          </div>
        </section>

        {/* 2. Cómo funciona */}
        <section className="hl-block hl-revela" id="como">
          <Title>{t("s.titulo")}</Title>
          <Steps t={t} />
        </section>

        {/* 3. Dónde está cada serie */}
        <section className="hl-block hl-revela hl-dos">
          <div>
            <Title>{t("w.titulo")}</Title>
            <p className="hl-lead">{t("w.desc")}</p>
          </div>
          <WhereCard t={t} />
        </section>

        {/* 4. ¿Qué vemos esta noche? */}
        <section className="hl-block hl-revela" id="quevemos">
          <Title end="?">{t("q.titulo")}</Title>
          <Tonight t={t} />
        </section>

        {/* 5. Todas las categorías */}
        <section className="hl-block hl-revela" id="categorias">
          <Title>{t("c.titulo")}</Title>
          <p className="hl-lead">{t("c.desc")}</p>
          <Categorias t={t} lang={lang} />
        </section>

        {/* 6. Tienda */}
        <section className="hl-block hl-revela" id="tienda">
          <StoreTeaser t={t} lang={lang} />
        </section>

        {/* 7. Descárgala */}
        <section className="hl-block hl-revela" id="descarga">
          <Title>{t("d.titulo")}</Title>
          <div className="hl-cards">
            <div className="hl-card qr" onPointerMove={tilt.move} onPointerLeave={tilt.leave}><Qr label={t("d.qr")} /></div>
            <div className="hl-card" onPointerMove={tilt.move} onPointerLeave={tilt.leave}><span className="hl-card-n">01</span><b>{t("d1.t")}</b><small>{t("d1.d")}</small></div>
            <div className="hl-card" onPointerMove={tilt.move} onPointerLeave={tilt.leave}><span className="hl-card-n">02</span><b>{t("d2.t")}</b><small>{t("d2.d")}</small></div>
            <div className="hl-card" onPointerMove={tilt.move} onPointerLeave={tilt.leave}><span className="hl-card-n">03</span><b>{t("d3.t")}</b><small>{t("d3.d")}</small></div>
          </div>
        </section>

        {/* 6. Cierre */}
        <section className="hl-block hl-final hl-revela">
          <div className="hl-embers soft"><Embers count={40} /></div>
          <h2 className="hl-giant">{t("f.titulo")}</h2>
          <a className="hl-btn hl-btn-fire lg" href="#descarga">{t("h.cta")}<span className="hl-ico arrow">{I.arrow}</span></a>
        </section>
      </main>

      <footer className="hl-pie">
        <Logo size={26} />
        <div>
          <small>{t("pie.txt")} · {new Date().getFullYear()}</small>
          <small>{t("pie.datos")}. This product uses the TMDB API but is not endorsed or certified by TMDB.</small>
        </div>
      </footer>
    </div>
  );
}
