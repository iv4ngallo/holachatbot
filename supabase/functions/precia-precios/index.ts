// PrecIA: lanza la consulta de precios (GitHub Actions) desde la app. Solo para el dueño.
// Secreto necesario: PRECIA_GH_TOKEN (token de GitHub limitado al repo, con permiso «Actions: read and write»).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const DUENO = "1f99a8e6-a960-41c2-9bef-413091a33aa2";
const FLUJO = "https://api.github.com/repos/iv4ngallo/holachatbot/actions/workflows/precios.yml";
const ESPERA_MIN = 60; // mínimo entre consultas, para no cargar el sitio de la tienda
const CORS = {
  "Access-Control-Allow-Origin": "https://holaibague.co",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (estado: number, mensaje: string) =>
  new Response(JSON.stringify({ mensaje }), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder(405, "Método no permitido.");
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data } = await sb.auth.getUser(jwt);
  if (data?.user?.id !== DUENO) return responder(403, "Solo el dueño puede actualizar precios.");
  const token = Deno.env.get("PRECIA_GH_TOKEN");
  if (!token) return responder(503, "Falta configurar el token de GitHub en Supabase.");

  const h = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "precia" };
  const r = await fetch(`${FLUJO}/runs?per_page=1`, { headers: h });
  if (!r.ok) return responder(502, "GitHub no respondió. Revisa el token.");
  const ultima = (await r.json()).workflow_runs?.[0];
  if (ultima && ultima.status !== "completed") return responder(409, "Ya hay una consulta en curso.");
  if (ultima && Date.now() - Date.parse(ultima.created_at) < ESPERA_MIN * 60_000) {
    return responder(429, `Hubo una consulta hace menos de ${ESPERA_MIN} minutos. Intenta más tarde.`);
  }
  const d = await fetch(`${FLUJO}/dispatches`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ ref: "main", inputs: { cadenas: "jumbo", categoria: "lacteos", limite: "100", dry_run: "false", sonda: "false", debug: "false" } }),
  });
  if (!d.ok) return responder(502, "GitHub no aceptó la consulta. Revisa los permisos del token.");
  return responder(202, "Consulta iniciada. Tarda unos minutos; vuelve a abrir esta ventana para ver los precios.");
});
