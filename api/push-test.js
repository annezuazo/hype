// POST /api/push-test  (con la sesión del usuario) → manda un aviso de prueba a sus móviles
import { admin, pushToUser, vapid } from "./_lib/server.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const db = admin();
  if (!db || !vapid()) return res.status(503).json({ error: "not_configured" });
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) return res.status(401).json({ error: "unauthorized" });
  try {
    const r = await pushToUser(db, data.user.id, {
      title: "Aviso de prueba 🔥",
      body: "Así te avisaremos cuando algo de tu radar llegue a tus plataformas.",
      url: "/?ir=radar",
      tag: "hype-test",
    });
    return res.status(200).json(r);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "send_failed" });
  }
}
