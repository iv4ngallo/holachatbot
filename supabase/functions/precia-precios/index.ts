// PrecIA: lanza la consulta de precios (GitHub Actions) desde la app. Solo para el superadmin.
// Secreto necesario: PRECIA_GH_TOKEN (token de GitHub limitado al repo, con permiso «Actions: read and write»).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const FLUJO = "https://api.github.com/repos/iv4ngallo/holachatbot/actions/workflows/precios.yml";
const ESPERA_MIN = 60; // mínimo entre consultas, para no cargar el sitio de la tienda
const CORS = {
  "Access-Control-Allow-Origin": "https://holaibague.co",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (estado: number, mensaje: string) =>
  new Response(JSON.stringify({ mensaje }), { status: estado, headers: { ...CORS, "Content-Type": "application/json" } });

const datos = (d: unknown) => new Response(JSON.stringify(d), { status: 200, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return responder(405, "Método no permitido.");
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data } = await sb.auth.getUser(jwt);
  // app_metadata solo lo cambia el servidor: es el mismo rol de superadmin de Hola Apps.
  if (data?.user?.app_metadata?.superadmin !== true) return responder(403, "Solo el super admin puede consultar precios.");
  const { accion } = await req.json().catch(() => ({ accion: "" }));
  if (accion !== "estado" && accion !== "consultar") return responder(400, "Acción no válida.");
  const token = Deno.env.get("PRECIA_GH_TOKEN");
  if (!token && accion === "estado") return datos({ configurada: false, ultima: null });
  if (!token) return responder(503, "Falta configurar el token de GitHub en Supabase.");

  const h = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "precia" };
  const r = await fetch(`${FLUJO}/runs?per_page=1`, { headers: h });
  if (!r.ok) return responder(502, "GitHub no respondió. Revisa el token.");
  const ultima = (await r.json()).workflow_runs?.[0];
  if (accion === "estado") return datos({ configurada: true, ultima: ultima ? { estado: ultima.status, resultado: ultima.conclusion, fecha: ultima.created_at } : null });
  if (ultima && ultima.status !== "completed") return responder(409, "Ya hay una consulta en curso.");
  // Si falló en menos de 3 minutos (por ejemplo, por claves faltantes) no alcanzó a consultar la tienda: se puede reintentar.
  const falloRapido = ultima?.conclusion === "failure" && Date.parse(ultima.updated_at) - Date.parse(ultima.created_at) < 180_000;
  if (ultima && !falloRapido && Date.now() - Date.parse(ultima.created_at) < ESPERA_MIN * 60_000) {
    return responder(429, `Hubo una consulta hace menos de ${ESPERA_MIN} minutos. Intenta más tarde.`);
  }
  const d = await fetch(`${FLUJO}/dispatches`, {
    method: "POST",
    headers: h,
    body: JSON.stringify({ ref: "main", inputs: { cadenas: "jumbo", categoria: "lacteos", limite: "100", dry_run: "false", sonda: "false", debug: "false" } }),
  });
  if (!d.ok) return responder(502, "GitHub no aceptó la consulta. Revisa los permisos del token.");
  return responder(202, "Consulta iniciada. Tarda varios minutos; los precios llegarán a «Por aprobar».");
});
