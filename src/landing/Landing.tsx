import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import { HypeProvider } from "../store";
import { HypeApp } from "../HypeApp";
import { Embers, I, Logo, ProviderBadge, brandColor } from "../components/ui";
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

const NOTIFS: [Key, Key][] = [["n1.t", "n1.d"], ["n2.t", "n2.d"], ["n3.t", "n3.d"], ["n4.t", "n4.d"]];

/** Avisos que van entrando junto al móvil, despacio */
function Notifications({ t }: { t: (k: Key) => string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (QUIET) return;
    const first = setTimeout(() => setN(1), 3200);
    const id = setInterval(() => setN(v => v + 1), 6500);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);
  const shown = Array.from({ length: Math.min(n, 3) }, (_, i) => n - 1 - i);
  return (
    <div className="hl-notifs" aria-hidden>
      {shown.map((k, pos) => {
        const [tt, dd] = NOTIFS[k % NOTIFS.length];
        return (
          <div key={k} className={`hl-notif${pos ? " back" : ""}`} style={{ ["--pos" as string]: pos }}>
            <span className="hl-notif-ico">H</span>
            <div className="hl-notif-txt">
              <div className="hl-notif-top"><b>{t(tt)}</b><small>{t("n.ahora")}</small></div>
              <span>{t(dd)}</span>
            </div>
          </div>
        );
      })}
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

/** Ficha de ejemplo: las plataformas aparecen una a una y "La tienes" se enciende */
function WhereCard({ t }: { t: (k: Key) => string }) {
  const rows = [
    { name: "Netflix", mine: true },
    { name: "Movistar Plus+", mine: false },
  ];
  return (
    <figure className="hl-where">
      <div className="hl-where-top">
        <div className="hl-where-poster">Mareas</div>
        <div>
          <b>Mareas</b>
          <small>{t("q.serie")} · 2026 · ★ 8.4</small>
        </div>
      </div>
      {rows.map((r, i) => (
        <div key={r.name} className="hl-where-row" style={{ ["--i" as string]: i }}>
          <ProviderBadge p={{ id: i, name: r.name }} size={36} />
          <span>{r.name}</span>
          {r.mine && <em>{t("w.la")}</em>}
        </div>
      ))}
      <div className="hl-where-row alq" style={{ ["--i" as string]: 2 }}>
        <span className="hl-where-lbl">{t("w.alq")}</span>
        <ProviderBadge p={{ id: 9, name: "Rakuten TV" }} size={28} />
        <ProviderBadge p={{ id: 10, name: "Apple TV" }} size={28} />
      </div>
      <figcaption>{t("w.nota")}</figcaption>
    </figure>
  );
}

// Ideas de ejemplo (títulos inventados, los mismos del modo demo de la app)
type Idea = { title: string; kind: "movie" | "tv"; mins?: number; seasons?: number; prov: string };
const IDEAS: Record<string, Idea[]> = {
  "q.m1": [{ title: "Cuadrilla", kind: "tv", seasons: 1, prov: "Netflix" }, { title: "Risas de verano", kind: "movie", mins: 88, prov: "Prime Video" }, { title: "Planeta Pizza", kind: "tv", seasons: 4, prov: "Netflix" }],
  "q.m2": [{ title: "La casa del fondo", kind: "movie", mins: 97, prov: "Filmin" }, { title: "Mareas", kind: "tv", seasons: 2, prov: "Netflix" }],
  "q.m3": [{ title: "Medianoche en el puerto", kind: "movie", mins: 104, prov: "Max" }, { title: "Código Bilbao", kind: "tv", seasons: 2, prov: "Atresplayer" }],
  "q.m4": [{ title: "El último verano", kind: "tv", seasons: 2, prov: "Movistar Plus+" }, { title: "Todo el ruido", kind: "movie", mins: 112, prov: "Rakuten TV" }],
  "q.m5": [{ title: "Órbita 9", kind: "tv", seasons: 3, prov: "Apple TV+" }, { title: "Volar bajo", kind: "movie", mins: 118, prov: "Disney Plus" }],
};
const MOODS = Object.keys(IDEAS) as Key[];

function Tonight({ t }: { t: (k: Key) => string }) {
  const [mood, setMood] = useState<Key>("q.m1");
  const [i, setI] = useState(0);
  const touched = useRef(false);
  const list = IDEAS[mood];
  const idea = list[i % list.length];

  // Si nadie toca nada, va cambiando de ánimo sola
  useEffect(() => {
    if (QUIET) return;
    const id = setInterval(() => {
      if (touched.current) return;
      setMood(m => MOODS[(MOODS.indexOf(m) + 1) % MOODS.length]);
      setI(0);
    }, 4200);
    return () => clearInterval(id);
  }, []);

  const meta = idea.kind === "movie"
    ? `${t("q.peli")} · ${Math.floor(idea.mins! / 60)} h ${idea.mins! % 60}`
    : `${t("q.serie")} · ${idea.seasons} ${idea.seasons === 1 ? t("q.temp1") : t("q.temp")}`;

  return (
    <div className="hl-tonight">
      <div>
        <div className="hl-moods" role="group" aria-label={t("nav.que")}>
          {MOODS.map(m => (
            <button key={m} type="button" className={`hl-mood${m === mood ? " on" : ""}`} aria-pressed={m === mood}
              onClick={() => { touched.current = true; setMood(m); setI(0); }}>{t(m)}</button>
          ))}
        </div>
        <p className="hl-lead">{t("q.desc")}</p>
      </div>
      <div className="hl-idea-zone">
        <div key={`${mood}-${i}`} className="hl-idea">
          <div className="hl-idea-poster" style={{ ["--c" as string]: brandColor(idea.prov) }}><span>{idea.title}</span></div>
          <div className="hl-idea-info">
            <b>{idea.title}</b>
            <small>{meta}</small>
            <span className="hl-idea-prov"><ProviderBadge p={{ id: 0, name: idea.prov }} size={24} />{idea.prov}</span>
          </div>
        </div>
        <button type="button" className="hl-btn hl-btn-line" onClick={() => { touched.current = true; setI(n => n + 1); }}>
          <span className="hl-ico">{I.shuffle}</span>{t("q.otra")}
        </button>
        <small className="hl-note">{t("q.nota")}</small>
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
          <div className="hl-embers"><Embers count={90} /></div>
          <div className="hl-hoguera" aria-hidden />
          <div className="hl-hero-l">
            <Logo size={150} ignite style={{ fontSize: "clamp(96px, 12vw, 168px)" }} />
            <p className="hl-tag">{t("h.tag")}</p>
            <p className="hl-sub">{t("h.sub")}</p>
            <div className="hl-acc">
              <a className="hl-btn hl-btn-fire lg" href="#descarga">{t("h.cta")}<span className="hl-ico arrow">{I.arrow}</span></a>
              <a className="hl-btn hl-btn-line" href="/app">{t("h.cta2")}</a>
            </div>
          </div>
          <div className="hl-hero-r">
            <Notifications t={t} />
            <div className="hl-phone">
              <div className="hl-phone-screen">
                <HypeProvider><HypeApp framed /></HypeProvider>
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
