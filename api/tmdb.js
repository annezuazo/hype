// Intermediario con TMDB: la clave vive aquí, en Vercel, y nunca llega al navegador.
// La app llama a /api/tmdb?path=trending/all/week&... y esta función pide los datos a TMDB.
//
// En Vercel → Settings → Environment Variables:
//   TMDB_TOKEN = tu "API Read Access Token" de TMDB (tipo Secret)

const TMDB = "https://api.themoviedb.org/3/";

// Solo dejamos pasar las consultas que usa la app
const ALLOWED = [
  /^trending\/(all|movie|tv)\/(day|week)$/,
  /^search\/(multi|movie|tv)$/,
  /^(movie|tv)\/\d+$/,
  /^(movie|tv)\/\d+\/watch\/providers$/,
  /^tv\/\d+\/season\/\d+$/,
  /^(movie|tv)\/\d+\/recommendations$/,
  /^search\/person$/,
  /^person\/\d+$/,
  /^discover\/(movie|tv)$/,
  /^watch\/providers\/(movie|tv)$/,
  /^genre\/(movie|tv)\/list$/,
];

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "method_not_allowed" });
    return;
  }
  const token = process.env.TMDB_TOKEN;
  if (!token) {
    res.status(503).json({ error: "missing_token" });
    return;
  }

  const url = new URL(req.url, "http://localhost");
  const path = (url.searchParams.get("path") || "").replace(/^\/+/, "");
  if (!ALLOWED.some(r => r.test(path))) {
    res.status(400).json({ error: "path_not_allowed" });
    return;
  }

  const target = new URL(TMDB + path);
  for (const [k, v] of url.searchParams) {
    if (k !== "path" && k !== "api_key") target.searchParams.set(k, v);
  }
  if (!target.searchParams.has("language")) target.searchParams.set("language", "es-ES");

  try {
    const r = await fetch(target, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } });
    const body = await r.text();
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    // Se guarda en la caché de Vercel: más rápido y menos llamadas a TMDB
    if (r.ok) res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    res.status(r.status).send(body);
  } catch {
    res.status(502).json({ error: "tmdb_unreachable" });
  }
}
