// Hola Gamers · lectura de metadatos de una página (Open Graph, Twitter Cards, meta estándar, JSON-LD y enlaces de ícono).
// Código puro, sin red: recibe el HTML y la URL final y devuelve los datos listos para mostrar.

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—", laquo: "«", raquo: "»", iexcl: "¡", iquest: "¿", aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", uuml: "ü" };
export const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; } catch { return m; }
    }
    return ENT[e] ?? m;
  });
const clean = (s: string | undefined, max: number) => {
  if (!s) return "";
  const t = decode(s).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
};

function attrs(tag: string): Record<string, string> {
  const o: Record<string, string> = {};
  const re = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  const body = tag.replace(/^<\w+/, "").replace(/\/?>$/, "");
  while ((m = re.exec(body))) o[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  return o;
}

export function absUrl(u: string | undefined, base: string): string {
  if (!u) return "";
  try {
    const x = new URL(decode(u.trim()), base);
    return x.protocol === "https:" || x.protocol === "http:" ? x.href : "";
  } catch { return ""; }
}

function ldNodes(json: unknown, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(json)) json.forEach((j) => ldNodes(j, out));
  else if (json && typeof json === "object") {
    const o = json as Record<string, unknown>;
    out.push(o);
    if (o["@graph"]) ldNodes(o["@graph"], out);
  }
  return out;
}
const txt = (v: unknown): string => {
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return txt(v[0]);
  if (v && typeof v === "object") { const o = v as Record<string, unknown>; return txt(o.name ?? o.url ?? o["@id"]); }
  return "";
};
const imgOf = (v: unknown): string => {
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return imgOf(v[0]);
  if (v && typeof v === "object") { const o = v as Record<string, unknown>; return imgOf(o.url ?? o.contentUrl); }
  return "";
};

export type Vista = {
  url: string; canonica: string; dominio: string; sitio: string; titulo: string; descripcion: string;
  imagen: string; imagen_alt: string; imagen_ancho: number; imagen_alto: number; icono: string;
  tipo: string; autor: string; fecha: string; color: string; idioma: string; video: string;
};

export function parseMeta(html: string, finalUrl: string): Vista {
  const head = (html.match(/<head[\s\S]*?<\/head>/i)?.[0] ?? html.slice(0, 200_000));
  const meta: Record<string, string> = {};
  const links: Record<string, string>[] = [];
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const k = (a.property || a.name || a.itemprop || "").toLowerCase();
    if (k && a.content !== undefined && !(k in meta)) meta[k] = a.content;
  }
  for (const m of head.matchAll(/<link\b[^>]*>/gi)) links.push(attrs(m[0]));
  const titleTag = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const lang = html.match(/<html\b[^>]*\blang\s*=\s*["']?([\w-]+)/i)?.[1] ?? "";

  let ld: Record<string, unknown> = {};
  for (const m of html.slice(0, 400_000).matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const nodes = ldNodes(JSON.parse(m[1].trim()));
      const n = nodes.find((x) => x.headline) ?? nodes.find((x) => x.name || x.description);
      if (n) { ld = n; break; }
    } catch { /* JSON-LD mal formado: se ignora */ }
  }

  const host = (() => { try { return new URL(finalUrl).hostname.replace(/^www\./, ""); } catch { return ""; } })();
  const rel = (r: string) => links.find((l) => (l.rel || "").toLowerCase().split(/\s+/).includes(r))?.href;
  const iconRel = links.filter((l) => /(^|\s)(icon|shortcut|apple-touch-icon)(\s|$)/i.test(l.rel || "") && l.href);
  const icon = iconRel.find((l) => /apple-touch/i.test(l.rel))?.href ?? iconRel[0]?.href ?? "/favicon.ico";
  const w = parseInt(meta["og:image:width"] ?? "", 10), h = parseInt(meta["og:image:height"] ?? "", 10);

  const autorRaw = meta["author"] || meta["article:author"] || txt(ld.author) || meta["twitter:creator"] || "";
  const fechaRaw = meta["article:published_time"] || meta["og:updated_time"] || meta["date"] || txt(ld.datePublished) || "";

  return {
    url: finalUrl,
    canonica: absUrl(rel("canonical") || meta["og:url"], finalUrl) || finalUrl,
    dominio: host,
    sitio: clean(meta["og:site_name"] || meta["application-name"] || txt(ld.publisher), 80) || host,
    titulo: clean(meta["og:title"] || meta["twitter:title"] || txt(ld.headline) || txt(ld.name) || titleTag, 200),
    descripcion: clean(meta["og:description"] || meta["twitter:description"] || meta["description"] || txt(ld.description), 400),
    imagen: absUrl(meta["og:image:secure_url"] || meta["og:image"] || meta["og:image:url"] || meta["twitter:image"] || meta["twitter:image:src"] || imgOf(ld.image) || rel("image_src"), finalUrl),
    imagen_alt: clean(meta["og:image:alt"] || meta["twitter:image:alt"], 200),
    imagen_ancho: Number.isFinite(w) && w > 0 ? w : 0,
    imagen_alto: Number.isFinite(h) && h > 0 ? h : 0,
    icono: absUrl(icon, finalUrl),
    tipo: clean(meta["og:type"] || (meta["twitter:card"] ? "" : ""), 40),
    autor: /^https?:\/\//i.test(autorRaw) ? "" : clean(autorRaw, 80),
    fecha: clean(fechaRaw, 40),
    color: /^#[0-9a-f]{3,8}$/i.test((meta["theme-color"] || "").trim()) ? meta["theme-color"].trim() : "",
    idioma: clean(meta["og:locale"] || lang, 12),
    video: absUrl(meta["og:video:secure_url"] || meta["og:video:url"] || meta["og:video"] || meta["twitter:player"], finalUrl),
  };
}
