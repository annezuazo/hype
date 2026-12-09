// POST /api/delete-account (con la sesión del usuario) → borra la cuenta y todos sus datos.
// Las tablas tienen "on delete cascade", así que al borrar el usuario se borra todo lo suyo.
import { admin } from "./_lib/server.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const db = admin();
  if (!db) return res.status(503).json({ error: "not_configured" });
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) return res.status(401).json({ error: "unauthorized" });
  const { error: delError } = await db.auth.admin.deleteUser(data.user.id);
  if (delError) { console.error(delError); return res.status(500).json({ error: "delete_failed" }); }
  return res.status(200).json({ ok: true });
}
