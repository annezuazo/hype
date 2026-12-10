// POST /api/plan-push  { plan: id }  (con la sesión del usuario)
// Avisa al móvil de la otra persona: cuando le propones ver algo, o cuando te contesta que se apunta.
import { admin, pushToUser, vapid } from "./_lib/server.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const db = admin();
  if (!db || !vapid()) return res.status(200).json({ sent: 0, skipped: "not_configured" });
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) return res.status(401).json({ error: "unauthorized" });
  const me = data.user.id;
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const id = Number(body?.plan);
  if (!id) return res.status(400).json({ error: "plan" });

  const { data: plan } = await db.from("plans").select("*").eq("id", id).maybeSingle();
  if (!plan) return res.status(404).json({ error: "not_found" });
  const nameOf = async uid => (await db.from("public_profiles").select("name").eq("id", uid).maybeSingle()).data?.name || "Alguien";

  try {
    if (plan.from_user === me && plan.status === "pendiente") {
      const r = await pushToUser(db, plan.to_user, {
        title: `${await nameOf(me)} quiere verla contigo 🍿`,
        body: `«${plan.title}». ¿Te apuntas?`,
        url: "/?ir=avisos",
        tag: `hype-plan-${plan.id}`,
      });
      return res.status(200).json(r);
    }
    if (plan.to_user === me && plan.status === "si") {
      const r = await pushToUser(db, plan.from_user, {
        title: `¡${await nameOf(me)} se apunta! 🔥`,
        body: `Ya tenéis «${plan.title}» en vuestra lista.`,
        url: "/?ir=avisos",
        tag: `hype-plan-${plan.id}`,
      });
      return res.status(200).json(r);
    }
    return res.status(200).json({ sent: 0 });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "send_failed" });
  }
}
