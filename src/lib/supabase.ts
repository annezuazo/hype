import { tr } from "../i18n";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Claves en Vercel → Settings → Environment Variables (tipo Config, son públicas):
//   VITE_SUPABASE_URL       https://xxxx.supabase.co
//   VITE_SUPABASE_ANON_KEY  la clave "anon" / "publishable"
// Sin ellas, HYPE funciona sin cuentas (todo se guarda solo en el móvil).

// Limpia la dirección: si se pegó con "/rest/v1/" u otra cosa detrás, nos quedamos solo con https://xxxx.supabase.co
export function cleanUrl(raw?: string) {
  const v = (raw ?? "").trim();
  if (!v) return undefined;
  const m = v.match(/https?:\/\/[^/\s]+/);
  return m ? m[0] : undefined;
}
const url = cleanUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined);
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const cloud: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;

export function authError(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return tr("Correo o contraseña incorrectos.");
  if (m.includes("already registered") || m.includes("already been registered")) return tr("Ya hay una cuenta con ese correo. Entra con ella.");
  if (m.includes("email not confirmed")) return tr("Confirma tu correo: te enviamos un enlace al registrarte.");
  if (m.includes("rate limit")) return tr("Demasiados intentos. Espera un minuto y vuelve a probar.");
  if (m.includes("password")) return tr("La contraseña no vale: mínimo 8 caracteres y un número.");
  if (m.includes("fetch")) return tr("Sin conexión. Revisa internet y vuelve a probar.");
  return tr("Algo ha fallado: {0}", msg);
}
