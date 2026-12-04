import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import { HypeProvider, useHype } from "../store";
import { HypeApp } from "../HypeApp";
import { Embers, I, Logo, Poster, ProviderBadge } from "../components/ui";
import { cleanProviders, details, discover, isDemo, providerLink, trending, whereToWatch } from "../api";
import type { Detail, Media, Provider } from "../types";
import { shuffle } from "../util";
import { TEXTS, type Key, type Lang } from "./i18n";
import { QUIET, tilt, useReveal, useScrollProgress } from "./effects";
import "./landing.css";

function initialLang(): Lang {
  try {
    const s = localStorage.getItem("hype:lang");
    if (s === "es" || s === "eu") return s;
  } catch { /* nada */ }
  return navigator.language?.toLowerCase().startsWith("eu") ? "eu" : "es";
}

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

/** Dentro del móvil de la web: llegan avisos con títulos reales; al tocarlos se abre la ficha */
function ShowcaseNotifier() {
  const { notify, open } = useHype();
  useEffect(() => {
    if (QUIET) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    (async () => {
      const top = (await trending("all").catch(() => [] as Media[])).slice(0, 10);
      const withProv = (await Promise.all(top.map(async m => {
        const w = await whereToWatch(m.type, m.id).catch(() => null);
        const st = w ? cleanProviders(w.stream) : [];
        return st[0] ? { m, p: st[0] } : null;
      }))).filter(Boolean) as { m: Media; p: Provider }[];
      if (!alive || !withProv.length) return;
      const kinds = [
        (x: { m: Media; p: Provider }) => ({ title: "¡HYPE! Ya puedes verla", text: `«${x.m.title}» está en ${x.p.name}.` }),
        (x: { m: Media; p: Provider }) => ({ title: "Para esta noche", text: `«${x.m.title}»${x.m.rating ? ` (★ ${x.m.rating.toFixed(1)})` : ""}, en ${x.p.name}.` }),
        (x: { m: Media; p: Provider }) => ({ title: "Lo más visto esta semana", text: `«${x.m.title}» está dando que hablar. Míralo en ${x.p.name}.` }),
      ];
      let n = 0;
      const next = () => {
        if (!alive) return;
        const x = withProv[n % withProv.length];
        const k = kinds[n % kinds.length](x);
        notify({ ...k, poster: x.m.poster, provider: x.p, onTap: () => open(x.m), ms: 5500 });
        n++;
        timer = setTimeout(next, 9000);
      };
      timer = setTimeout(next, 3500);
    })();
    return () => { alive = false; clearTimeout(timer); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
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
            <a href="#descarga">{t("nav.desc")}</a>
          </nav>
          <div className="hl-lang" role="group" aria-label="Idioma / Hizkuntza">
            <button type="button" aria-pressed={lang === "es"} onClick={() => setLang("es")}>ES</button>
            <button type="button" aria-pressed={lang === "eu"} onClick={() => setLang("eu")}>EUS</button>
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
          <div className="hl-hero-r">
            <div className="hl-phone">
              <div className="hl-phone-screen">
                <HypeProvider showcase><ShowcaseNotifier /><HypeApp framed /></HypeProvider>
              </div>
            </div>
            <p className="hl-hint"><span className="hl-ico">{I.flame}</span>{t("h.hint")}</p>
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

        {/* 5. Descárgala */}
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
