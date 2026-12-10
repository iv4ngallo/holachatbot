// Hola Apps · función "admin-usuarios" (Supabase Edge Function). Solo para el superadmin de Hola Gamers.
// Acciones: listar, crear, editar, avatar, clave, bloquear, reactivar, apps, rol, eliminar, registro.
// verify_jwt = false: el JWT se valida aquí y se comprueba en la base que quien llama sea superadmin.
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const APPS = ["precia", "agendia", "organic", "habitos", "platia", "numerica", "palabritas", "gamers", "readyflipgo"];
const BAN = "876000h";

const okOrigin = (u: string) => {
  try { const h = new URL(u); return (["holaibague.co", "www.holaibague.co"].includes(h.hostname) && h.protocol === "https:") || h.hostname === "localhost"; } catch { return false; }
};
const cors = (req: Request) => ({
  "Access-Control-Allow-Origin": okOrigin(req.headers.get("origin") || "") ? req.headers.get("origin")! : "https://holaibague.co",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin",
});
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });
const isUuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const isMail = (s: unknown): s is string => typeof s === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 254;
const nombreOk = (s: unknown) => typeof s === "string" ? s.trim().slice(0, 60) : "";
const msg = (e: { message?: string; code?: string } | null) => {
  const m = String(e?.message || "").toLowerCase();
  if (m.includes("already") || e?.code === "email_exists") return "Ya existe una cuenta con ese correo.";
  if (m.includes("password") || e?.code === "weak_password") return "La contraseña es muy débil: usa al menos 8 caracteres con letras y números.";
  if (m.includes("foreign key") || m.includes("violates")) return "No se pudo eliminar: la cuenta tiene datos enlazados en otra app.";
  return "No se pudo completar la acción.";
};

async function log(por: string, accion: string, objetivo?: string | null, correo?: string | null, detalle?: unknown) {
  await admin.from("admin_registro").insert({ por, accion, objetivo: objetivo ?? null, correo: correo ?? null, detalle: detalle ?? null });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "metodo" }, 405);
  const tk = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: au, error: ae } = tk ? await admin.auth.getUser(tk) : { data: null, error: true };
  if (ae || !au?.user) return json(req, { error: "Tu sesión expiró. Vuelve a entrar." }, 401);
  const yo = au.user.id;
  const { data: rol } = await admin.from("gamers_roles").select("rol").eq("user_id", yo).maybeSingle();
  if (rol?.rol !== "superadmin") return json(req, { error: "Solo el superadmin puede usar este panel." }, 403);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json(req, { error: "Solicitud inválida." }, 400); }
  const id = b.id;
  const accion = String(b.accion || "");
  const necesitaId = ["editar", "avatar", "clave", "bloquear", "reactivar", "apps", "rol", "eliminar"].includes(accion);
  if (necesitaId && !isUuid(id)) return json(req, { error: "Usuario inválido." }, 400);
  const protegido = necesitaId && id === yo && ["bloquear", "rol", "eliminar", "apps"].includes(accion);
  if (protegido) return json(req, { error: "No puedes hacer eso sobre tu propia cuenta." }, 400);

  let objetivo: { id: string; email?: string } | null = null;
  if (necesitaId) {
    const { data, error } = await admin.auth.admin.getUserById(id as string);
    if (error || !data?.user) return json(req, { error: "Ese usuario ya no existe." }, 404);
    objetivo = { id: data.user.id, email: data.user.email };
  }

  switch (accion) {
    case "listar": {
      const usuarios: Record<string, unknown>[] = [];
      for (let p = 1; p <= 10; p++) {
        const { data, error } = await admin.auth.admin.listUsers({ page: p, perPage: 200 });
        if (error) return json(req, { error: "No se pudo leer la lista de usuarios." }, 500);
        for (const u of data.users) {
          const m = (u.user_metadata ?? {}) as Record<string, unknown>, a = (u.app_metadata ?? {}) as Record<string, unknown>;
          usuarios.push({
            id: u.id, correo: u.email ?? "", nombre: (m.nombre as string) || "", avatar: typeof m.avatar_url === "string" ? m.avatar_url : "",
            avatar_icono: typeof m.avatar_icono === "string" ? m.avatar_icono : "", avatar_color: typeof m.avatar_color === "string" ? m.avatar_color : "",
            creado: u.created_at, ultimo: u.last_sign_in_at ?? null, confirmado: !!u.email_confirmed_at,
            bloqueado: !!u.banned_until && new Date(u.banned_until).getTime() > Date.now(),
            apps_off: Array.isArray(m.apps_deshabilitadas) ? m.apps_deshabilitadas : [],
            apps_bloq: Array.isArray(a.apps_bloqueadas) ? a.apps_bloqueadas : [],
          });
        }
        if (data.users.length < 200) break;
      }
      const { data: roles } = await admin.from("gamers_roles").select("user_id,rol");
      const rm = new Map((roles ?? []).map((r: { user_id: string; rol: string }) => [r.user_id, r.rol]));
      const { data: pf } = await admin.from("gamers_perfiles").select("user_id,nombre");
      const pm = new Map((pf ?? []).map((r: { user_id: string; nombre: string }) => [r.user_id, r.nombre]));
      for (const u of usuarios) { u.rol = rm.get(u.id as string) ?? "miembro"; u.nombre_gamers = pm.get(u.id as string) ?? ""; }
      return json(req, { ok: true, usuarios, apps: APPS });
    }
    case "crear": {
      const correo = String(b.correo || "").trim().toLowerCase(), clave = String(b.clave || ""), nombre = nombreOk(b.nombre);
      if (!isMail(correo)) return json(req, { error: "Escribe un correo válido." }, 400);
      if (clave.length < 8) return json(req, { error: "La contraseña debe tener al menos 8 caracteres." }, 400);
      const { data, error } = await admin.auth.admin.createUser({ email: correo, password: clave, email_confirm: true, user_metadata: nombre ? { nombre } : {} });
      if (error || !data?.user) return json(req, { error: msg(error) }, 400);
      await log(yo, "crear", data.user.id, correo, { nombre });
      return json(req, { ok: true, id: data.user.id });
    }
    case "editar": {
      const patch: Record<string, unknown> = {};
      if (b.correo !== undefined) { const c = String(b.correo).trim().toLowerCase(); if (!isMail(c)) return json(req, { error: "Escribe un correo válido." }, 400); patch.email = c; patch.email_confirm = true; }
      if (b.nombre !== undefined) {
        const { data: cur } = await admin.auth.admin.getUserById(id as string);
        patch.user_metadata = { ...(cur?.user?.user_metadata ?? {}), nombre: nombreOk(b.nombre) };
      }
      if (!Object.keys(patch).length) return json(req, { error: "No hay cambios." }, 400);
      const { error } = await admin.auth.admin.updateUserById(id as string, patch);
      if (error) return json(req, { error: msg(error) }, 400);
      await admin.from("perfiles").update({ ...(patch.email ? { email: patch.email } : {}), ...(b.nombre !== undefined ? { nombre: nombreOk(b.nombre) } : {}) }).eq("id", id as string);
      await log(yo, "editar", id as string, objetivo!.email, { correo: patch.email, nombre: b.nombre });
      return json(req, { ok: true });
    }
    case "avatar": {
      // Ícono y color de la librería de la suite (suite.js valida que existan al pintarlos). quitarFoto borra la foto subida.
      const icono = b.icono == null || b.icono === "" ? null : String(b.icono), color = b.color == null || b.color === "" ? null : String(b.color);
      if (icono !== null && !/^[a-z0-9-]{1,32}$/.test(icono)) return json(req, { error: "Ícono inválido." }, 400);
      if (color !== null && !/^#[0-9a-f]{6}$/i.test(color)) return json(req, { error: "Color inválido." }, 400);
      const { data: cur } = await admin.auth.admin.getUserById(id as string);
      const m = { ...(cur?.user?.user_metadata ?? {}) } as Record<string, unknown>;
      const vieja = typeof m.avatar_url === "string" ? m.avatar_url : "";
      m.avatar_icono = icono; m.avatar_color = color;
      if (b.quitarFoto === true) m.avatar_url = "";
      const { error } = await admin.auth.admin.updateUserById(id as string, { user_metadata: m });
      if (error) return json(req, { error: msg(error) }, 400);
      if (b.quitarFoto === true && vieja) {
        const k = "/storage/v1/object/public/avatars/", i = vieja.indexOf(k);
        const ruta = i < 0 ? "" : decodeURIComponent(vieja.slice(i + k.length).split("?")[0]);
        if (ruta.startsWith(id + "/")) await admin.storage.from("avatars").remove([ruta]);
      }
      await log(yo, "avatar", id as string, objetivo!.email, { icono, color, quitarFoto: b.quitarFoto === true });
      return json(req, { ok: true });
    }
    case "clave": {
      const clave = String(b.clave || "");
      if (clave.length < 8) return json(req, { error: "La contraseña debe tener al menos 8 caracteres." }, 400);
      const { error } = await admin.auth.admin.updateUserById(id as string, { password: clave });
      if (error) return json(req, { error: msg(error) }, 400);
      await log(yo, "clave", id as string, objetivo!.email);
      return json(req, { ok: true });
    }
    case "bloquear": case "reactivar": {
      const { data: r } = await admin.from("gamers_roles").select("rol").eq("user_id", id as string).maybeSingle();
      if (r?.rol === "superadmin") return json(req, { error: "No se puede bloquear al superadmin." }, 400);
      const { error } = await admin.auth.admin.updateUserById(id as string, { ban_duration: accion === "bloquear" ? BAN : "none" });
      if (error) return json(req, { error: msg(error) }, 400);
      await log(yo, accion, id as string, objetivo!.email, { motivo: nombreOk(b.motivo) });
      return json(req, { ok: true });
    }
    case "apps": {
      const lista = Array.isArray(b.bloqueadas) ? (b.bloqueadas as unknown[]).filter((x): x is string => typeof x === "string" && APPS.includes(x)) : null;
      if (!lista) return json(req, { error: "Lista de apps inválida." }, 400);
      const { data: cur } = await admin.auth.admin.getUserById(id as string);
      const am = { ...(cur?.user?.app_metadata ?? {}), apps_bloqueadas: [...new Set(lista)] };
      const { error } = await admin.auth.admin.updateUserById(id as string, { app_metadata: am });
      if (error) return json(req, { error: msg(error) }, 400);
      await log(yo, "apps", id as string, objetivo!.email, { bloqueadas: am.apps_bloqueadas });
      return json(req, { ok: true });
    }
    case "rol": {
      const nuevo = String(b.rol || "");
      if (!["miembro", "admin"].includes(nuevo)) return json(req, { error: "Rol inválido." }, 400);
      const { data: r } = await admin.from("gamers_roles").select("rol").eq("user_id", id as string).maybeSingle();
      if (r?.rol === "superadmin") return json(req, { error: "El rol del superadmin no se cambia desde aquí." }, 400);
      const q = nuevo === "miembro" ? admin.from("gamers_roles").delete().eq("user_id", id as string) : admin.from("gamers_roles").upsert({ user_id: id, rol: "admin", actualizado_en: new Date().toISOString() });
      const { error } = await q;
      if (error) return json(req, { error: msg(error) }, 400);
      await log(yo, "rol", id as string, objetivo!.email, { rol: nuevo });
      return json(req, { ok: true });
    }
    case "eliminar": {
      const { data: r } = await admin.from("gamers_roles").select("rol").eq("user_id", id as string).maybeSingle();
      if (r?.rol === "superadmin") return json(req, { error: "No se puede eliminar al superadmin." }, 400);
      if (String(b.confirmar || "").toLowerCase() !== (objetivo!.email || "").toLowerCase()) return json(req, { error: "Escribe el correo exacto para confirmar." }, 400);
      const { error } = await admin.auth.admin.deleteUser(id as string);
      if (error) return json(req, { error: msg(error) }, 400);
      await log(yo, "eliminar", id as string, objetivo!.email);
      return json(req, { ok: true });
    }
    case "registro": {
      const { data, error } = await admin.from("admin_registro").select("id,por,objetivo,correo,accion,detalle,creado_en").order("creado_en", { ascending: false }).limit(100);
      if (error) return json(req, { error: "No se pudo leer el registro." }, 500);
      return json(req, { ok: true, registro: data });
    }
    default: return json(req, { error: "Acción desconocida." }, 400);
  }
});
