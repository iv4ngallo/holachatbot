// Hola Gamers · función "link-preview" (Supabase Edge Function)
// Recibe { url } de un usuario con sesión, descarga la página con protecciones contra SSRF y devuelve sus metadatos
// (imagen, descripción, sitio, autor, fecha...). verify_jwt = false: el JWT se valida aquí mismo.
import { createClient } from "npm:@supabase/supabase-js@2";
import { parseMeta } from "./parse.ts";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const okOrigin = (u: string) => {
  try {
    const h = new URL(u);
    return (["holaibague.co", "www.holaibague.co"].includes(h.hostname) && h.protocol === "https:") || h.hostname === "localhost";
  } catch { return false; }
};
const cors = (req: Request) => {
  const o = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin": okOrigin(o) ? o : "https://holaibague.co",
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
};
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });

// ---- protección SSRF: solo http(s) en puertos estándar y solo hacia direcciones públicas ----
function ipPrivada(ip: string): boolean {
  if (ip.includes(":")) {
    const x = ip.toLowerCase();
    if (x === "::1" || x === "::" || x.startsWith("fe80") || x.startsWith("fc") || x.startsWith("fd")) return true;
    const v4 = x.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return v4 ? ipPrivada(v4[1]) : false;
  }
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !(n >= 0 && n <= 255))) return true;
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}
async function hostSeguro(u: URL): Promise<boolean> {
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  if (u.port && u.port !== "80" && u.port !== "443") return false;
  if (u.username || u.password) return false;
  const h = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!h || h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || !h.includes(".") && !h.includes(":")) return false;
  if (/^[\d.]+$/.test(h) || h.includes(":")) return !ipPrivada(h);
  const ips: string[] = [];
  for (const t of ["A", "AAAA"] as const) {
    try { ips.push(...(await Deno.resolveDns(h, t))); } catch { /* sin registro de ese tipo */ }
  }
  return ips.length > 0 && ips.every((i) => !ipPrivada(i));
}

async function leer(res: Response, max: number): Promise<Uint8Array> {
  const r = res.body?.getReader();
  if (!r) return new Uint8Array();
  const partes: Uint8Array[] = [];
  let n = 0;
  while (n < max) {
    const { done, value } = await r.read();
    if (done || !value) break;
    partes.push(value); n += value.length;
  }
  try { await r.cancel(); } catch { /* ya cerrado */ }
  const o = new Uint8Array(Math.min(n, max));
  let p = 0;
  for (const x of partes) { const t = x.subarray(0, o.length - p); o.set(t, p); p += t.length; if (p >= o.length) break; }
  return o;
}

async function descargar(inicial: URL): Promise<{ html: string; final: string } | { error: string }> {
  let u = inicial;
  for (let salto = 0; salto < 5; salto++) {
    if (!(await hostSeguro(u))) return { error: "url_no_permitida" };
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 7000);
    let res: Response;
    try {
      res = await fetch(u.href, {
        redirect: "manual", signal: ctl.signal,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; HolaGamersLinkPreview/1.0; +https://holaibague.co)", "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5", "Accept-Language": "es-CO,es;q=0.9,en;q=0.7" },
      });
    } catch { clearTimeout(t); return { error: "no_disponible" }; }
    clearTimeout(t);
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      try { u = new URL(loc ?? "", u); } catch { return { error: "no_disponible" }; }
      continue;
    }
    if (!res.ok) return { error: "no_disponible" };
    const tipo = (res.headers.get("content-type") || "").toLowerCase();
    if (tipo.startsWith("image/")) return { html: `<html><head><meta property="og:image" content="${u.href.replace(/"/g, "%22")}"><title>${u.pathname.split("/").pop() ?? ""}</title></head></html>`, final: u.href };
    if (tipo && !/html|xml/.test(tipo)) return { error: "no_es_pagina" };
    const bytes = await leer(res, 600_000);
    const cs = tipo.match(/charset=([\w-]+)/i)?.[1] ?? new TextDecoder("utf-8").decode(bytes.subarray(0, 4096)).match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] ?? "utf-8";
    let html: string;
    try { html = new TextDecoder(cs).decode(bytes); } catch { html = new TextDecoder("utf-8").decode(bytes); }
    return { html, final: u.href };
  }
  return { error: "demasiadas_redirecciones" };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "metodo" }, 405);
  const tk = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data, error } = tk ? await admin.auth.getUser(tk) : { data: null, error: true };
  if (error || !data?.user) return json(req, { error: "sin_sesion" }, 401);
  let url: URL;
  try {
    const b = await req.json();
    url = new URL(String(b.url ?? "").trim());
  } catch { return json(req, { error: "url_invalida" }, 400); }
  const r = await descargar(url);
  if ("error" in r) return json(req, { error: r.error, dominio: url.hostname.replace(/^www\./, "") });
  return json(req, { ok: true, vista: parseMeta(r.html, r.final) });
});
