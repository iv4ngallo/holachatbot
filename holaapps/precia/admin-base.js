/* PrecIA · administrador de la base central (productos y precios). Se carga solo para el superadmin.
   El permiso real lo aplica Supabase (ver supabase-admin.sql); ocultar el menú es solo comodidad. */
let x, d, productos = [], precios = new Map(), ofertas = [], descartes = new Set(), propuestas = [], sel = new Set();
const TABS = ['productos', 'aprobar', 'consultar'];
const TIENDAS = { jumbo: 'Jumbo' }; // cadenas cuyos términos no prohíben la consulta automática
const con = { cargando: false, datos: null, error: '' };
const v = { origen: 'listas', deshacer: null, tab: 'productos', q: '', cat: '', estado: 'activos', ficha: null, borrar: null, marca: null, ocupado: false, aviso: '', error: '' };
const UNIDADES = ['kg', 'g', 'L', 'ml', 'und'];
const $ = (s) => d.querySelector(s);
const num = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
const dia = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota' });
const fecha = (t) => { const f = new Date(t); return isNaN(f) ? '' : dia.format(f); };
const cats = () => x.estado().cats.filter((c) => c.tipo === 'mercado');
const nomCat = (id) => cats().find((c) => c.id === id)?.nombre || 'Sin categoría';
const ultimo = (k) => (precios.get(k) || [])[0];
const base = (p) => x.aBase(p.cantidad, p.unidad);
const pum = (p) => { const b = base(p); const u = p.precio / b.val; return `PUM: $ ${num.format(u < 100 ? u : Math.round(u))} por ${{ masa: 'g', vol: 'ml', conteo: 'und' }[b.dim]}`; };
const SIN = 'Sin marca'; // frutas, verduras y lo que no trae marca: así se distingue de lo que falta por llenar
const viejo = (p) => { const u = ultimo(p.key); return !!u && x.vencido(p.categoria, p.key, u.fecha); };
const faltaMarca = (k) => (precios.get(k) || []).some((p) => !p.marca);
const MARCAS_LISTAS = ['Mercacentro', 'Bimbo', 'Super Ricas', 'Scott', 'Glacial', 'Glade', 'Colanta', 'Rama'];
// Marca del ítem o la que ya trae escrita en el nombre. Si no es seguro, queda vacía para que la escribas.
function marcaDe(i) {
  if (i.marca) return i.marca;
  if (['frutas', 'verduras'].includes(i.cat)) return SIN;
  const n = ` ${x.norm(i.nombre).replace(/\bmm?c+entro\b/g, 'mercacentro')} `;
  return MARCAS_LISTAS.find((m) => n.includes(` ${x.norm(m)} `)) || '';
}
const firma = (p) => [p.producto_key, p.tienda || '', x.norm(p.marca || ''), Number(p.cantidad), p.unidad, p.precio].join('|');
const contenido = (p) => `${num.format(p.cantidad)} ${p.unidad}`;

async function todo(tabla, orden, asc) {
  const filas = [];
  for (let i = 0; ; i += 1000) {
    const r = await x.sb.from(tabla).select('*').order(orden, { ascending: asc }).order(tabla === 'precia_productos' ? 'key' : 'id', { ascending: asc }).range(i, i + 999);
    if (r.error) throw r.error;
    filas.push(...r.data); if (r.data.length < 1000) return filas;
  }
}
async function cargar() {
  const [a, b, o, q] = await Promise.all([todo('precia_productos', 'nombre', true), todo('precia_precios', 'fecha', false), todo('precia_ofertas', 'id', true), todo('precia_descartes', 'id', true)]);
  ofertas = o; descartes = new Set(q.map(claveDescarte));
  productos = a; precios = new Map();
  b.forEach((p) => { p.cantidad = Number(p.cantidad); if (!precios.has(p.producto_key)) precios.set(p.producto_key, []); precios.get(p.producto_key).push(p); });
  proponer();
}
const claveDescarte = (o) => `${o.producto_key}|${o.cadena_id}|${o.producto_encontrado}`;
// Lo que está en tus listas de Mercado y la base central no tiene: productos nuevos o precios más recientes.
function proponer() {
  const e = x.estado(), vistos = new Map();
  e.listas.filter((l) => (l.tipo || 'mercado') === 'mercado' && !l.ejemplo).sort((a, b) => String(b.mes).localeCompare(String(a.mes)))
    .forEach((l) => l.items.forEach((i) => { const a = vistos.get(i.key); if (!a || (!(a.precio > 0) && i.precio > 0)) vistos.set(i.key, i); }));
  propuestas = [];
  vistos.forEach((i, key) => {
    const p = productos.find((c) => c.key === key); const b = x.aBase(i.cantidad, i.unidad);
    const h = e.precios?.[key]?.[b.dim]?.h; let f = h?.length ? h[h.length - 1][0] : null;
    if (f && f.length === 10) f += 'T12:00:00Z'; // fechas de solo día: mediodía para no correrse en Bogotá
    const conPrecio = i.precio > 0 && b.val > 0 && !!f && !i.precioEst; // precioEst: salió de la base central, no se vuelve a proponer
    const item = { rid: key, origen: 'listas', key, nombre: p ? p.nombre : i.nombre, categoria: i.cat, ...(i.pres && i.pres.u === i.unidad && Math.abs(i.pres.c * i.pres.n - i.cantidad) < 0.01 ? { cantidad: i.pres.c, unidad: i.unidad, precio: conPrecio ? Math.round(i.precio / i.pres.n) : null } : { cantidad: i.cantidad, unidad: i.unidad, precio: conPrecio ? Math.round(i.precio) : null }), tienda: i.tienda || null, marca: marcaDe(i), fecha: f && new Date(f).toISOString(), nuevo: !p };
    if (!p) { propuestas.push(item); return; }
    if (!conPrecio || !p.activo) return;
    const c = (precios.get(key) || []).find((q) => base(q).dim === b.dim);
    if (c && (new Date(c.fecha) >= new Date(f) || Math.abs(c.precio / base(c).val / (i.precio / b.val) - 1) < 0.005)) return;
    propuestas.push({ ...item, antes: c || null });
  });
  // Lo que trajo la consulta a las tiendas y todavía no está aprobado ni descartado.
  const ya = new Set([...precios.values()].flat().map((p) => firma(p)));
  const repetida = new Set();
  ofertas.filter((o) => TIENDAS[o.cadena_id] && o.estado === 'ok' && o.precio > 0 && o.presentacion_tamano > 0 && !descartes.has(claveDescarte(o))).forEach((o) => {
    const p = productos.find((c) => c.key === o.producto_key); if (!p?.activo) return;
    const item = { rid: `of${o.id}`, origen: 'tiendas', key: p.key, nombre: p.nombre, categoria: p.categoria, cantidad: Number(o.presentacion_tamano), unidad: o.presentacion_unidad, precio: o.precio, marca: o.marca || '', tienda: TIENDAS[o.cadena_id], fecha: new Date(o.consultado_en).toISOString(), nuevo: false, oferta: o };
    const k = firma({ ...item, producto_key: p.key }); if (ya.has(k) || repetida.has(k)) return; repetida.add(k);
    // La tienda no dio marca y tú la escribiste al aprobar: ya está aprobado.
    if (!item.marca && (precios.get(p.key) || []).some((q) => q.tienda === item.tienda && q.cantidad === item.cantidad && q.unidad === item.unidad && q.precio === item.precio)) return;
    item.antes = (precios.get(p.key) || []).find((q) => q.tienda === item.tienda && x.norm(q.marca || '') === x.norm(item.marca) && q.cantidad === item.cantidad && q.unidad === item.unidad) || null;
    propuestas.push(item);
  });
  propuestas.sort((a, b) => (b.nuevo - a.nuevo) || a.nombre.localeCompare(b.nombre, 'es'));
  sel = new Set([...sel].filter((k) => propuestas.some((p) => p.rid === k)));
}
const conCat = (p) => cats().some((c) => c.id === p.categoria);
const lista = (p) => conCat(p) && (!p.precio || !!p.marca); // se puede aprobar sin revisar
function filtrados() {
  const q = x.norm(v.q);
  return productos.filter((p) => (v.estado === 'todos' || (v.estado === 'vencidos' ? p.activo && viejo(p) : v.estado === 'sinmarca' ? p.activo && faltaMarca(p.key) : p.activo === (v.estado === 'activos'))) && (!v.cat || p.categoria === v.cat)
    && (!q || x.norm(p.nombre).includes(q) || (p.alias || []).some((a) => x.norm(a).includes(q)) || (precios.get(p.key) || []).some((c) => x.norm(c.marca || '').includes(q))));
}
const opciones = (arr, val) => arr.map(([id, n]) => `<option value="${x.esc(id)}"${id === val ? ' selected' : ''}>${x.esc(n)}</option>`).join('');
const mensajes = () => `${v.error ? `<p class="pr-error" role="alert">${x.esc(v.error)}</p>` : ''}${v.aviso ? `<p class="bc-ok" role="status">${x.esc(v.aviso)}</p>` : ''}`;

function filasProductos() {
  const fs = filtrados();
  $('#bc-cuenta').textContent = `${fs.length} de ${productos.length} productos`;
  $('#bc-filas').innerHTML = fs.length ? fs.map((p) => { const u = ultimo(p.key); return `<li><button type="button" class="bc-fila" data-ficha="${x.esc(p.key)}">
    <span class="pr-nom"><strong>${x.esc(p.nombre)}</strong>${u ? `<span class="bc-marca${u.marca ? '' : ' bc-falta'}">${x.esc(u.marca || 'Falta la marca')}</span>` : ''}<span class="pr-sub">${x.esc(nomCat(p.categoria))} · ${contenido(p)}${p.activo ? '' : ' · Archivado'}</span></span>
    <span class="bc-val num">${u ? `<strong>${x.cop(u.precio)}</strong><span class="pr-sub">${contenido(u)} · ${fecha(u.fecha)}</span>${viejo(p) ? '<span class="bc-falta pr-sub">Por renovar</span>' : ''}` : '<span class="pr-sub">Sin precio</span>'}</span></button></li>`; }).join('')
    : '<li class="bc-vacio">Ningún producto coincide. Cambia la búsqueda o los filtros.</li>';
}
function vistaProductos() {
  return `${mensajes()}<div class="bc-filtros">
    <label class="ed-campo bc-ancho"><span>Buscar por producto o marca</span><input class="campo" id="bc-q" type="search" value="${x.esc(v.q)}" autocomplete="off"></label>
    <label class="ed-campo"><span>Categoría</span><select class="campo" id="bc-cat">${opciones([['', 'Todas'], ...cats().map((c) => [c.id, c.nombre])], v.cat)}</select></label>
    <label class="ed-campo"><span>Estado</span><select class="campo" id="bc-estado">${opciones([['activos', 'Activos'], ['archivados', 'Archivados'], ['vencidos', 'Por renovar'], ['sinmarca', 'Falta la marca'], ['todos', 'Todos']], v.estado)}</select></label></div>
    <div class="bc-barra"><span id="bc-cuenta" class="pr-sub" aria-live="polite"></span><button class="btn primario mini" type="button" data-nuevo>${x.icon('plus')}Nuevo producto</button></div>
    <ul class="pr-lista" id="bc-filas"></ul>`;
}
const visibles = () => propuestas.filter((p) => p.origen === v.origen);
function vistaAprobar() {
  const ps = visibles(), ap = ps.filter(lista), todos = ap.length && ap.every((p) => sel.has(p.rid)), tienda = v.origen === 'tiendas', cuenta = (o) => propuestas.filter((p) => p.origen === o).length;
  return `${mensajes()}${v.deshacer ? '<button class="btn sec mini bc-deshacer" type="button" data-deshacer>Deshacer descarte</button>' : ''}
    <div class="segmentado bc-seg" role="group" aria-label="Origen de los precios"><button type="button" data-origen="listas" aria-pressed="${!tienda}">De tus listas (${cuenta('listas')})</button><button type="button" data-origen="tiendas" aria-pressed="${tienda}">De Jumbo (${cuenta('tiendas')})</button></div>
    ${!ps.length ? `<p class="bc-vacio">${tienda ? 'No hay precios de tiendas por revisar. Búscalos en «Consultar precios».' : 'Todo está al día. Cuando agregues un producto nuevo o cambie un precio en tus listas de Mercado, aparecerá aquí.'}</p>` : `
    <p class="pr-intro">${tienda ? 'Revisa que cada producto de la tienda sea el mismo de la base central. Si no lo es, descártalo y no volverá a aparecer.' : 'Productos y precios de tus listas de Mercado que la base central todavía no tiene.'} Nadie más los ve hasta que los apruebes. Para aprobar un precio, escribe la marca; si no tiene, escribe «Sin marca».</p>
    <div class="bc-barra"${ap.length ? '' : ' hidden'}><button class="btn sec mini" type="button" data-todos>${todos ? 'Quitar selección' : `Seleccionar los ${ap.length}`}</button>
    <button class="btn primario mini" type="button" data-aprobar ${sel.size && !v.ocupado ? '' : 'disabled'}>${v.ocupado ? 'Guardando…' : `Aprobar ${sel.size || ''}`.trim()}</button></div>
    <ul class="pr-lista">${ps.map((p) => `<li class="pr-fila${sel.has(p.rid) ? ' sel' : ''}"><input type="checkbox" data-sel="${x.esc(p.rid)}" aria-label="Seleccionar ${x.esc(tienda ? p.oferta.producto_encontrado : p.nombre)}"${sel.has(p.rid) ? ' checked' : ''}${lista(p) ? '' : ' disabled'}>
      <span class="pr-nom"><strong>${x.esc(p.nombre)}</strong>${tienda ? `<span class="pr-sub">En ${x.esc(p.tienda)}: ${x.esc(p.oferta.producto_encontrado)}</span>` : ''}<span class="pr-sub">${p.nuevo ? `Producto nuevo · ${conCat(p) ? x.esc(nomCat(p.categoria)) : 'falta la categoría'}` : p.antes ? `Precio anterior: ${x.cop(p.antes.precio)} por ${contenido(p.antes)}` : tienda ? 'Precio nuevo' : 'Sin precio en la base central'}</span>
      <span class="pr-sub num">${p.precio ? `${x.cop(p.precio)} por ${contenido(p)} · ${fecha(p.fecha)}` : `${contenido(p)} · sin precio`}</span>
      ${tienda && /^https:\/\//.test(p.oferta.url || '') ? `<a class="pr-sub" href="${x.esc(p.oferta.url)}" target="_blank" rel="noopener noreferrer">Ver en la tienda</a>` : ''}
      ${p.precio ? `<label class="bc-mk"><span>Marca${p.marca ? '' : ' (falta)'}</span><input class="campo" data-marca="${x.esc(p.rid)}" maxlength="60" value="${x.esc(p.marca)}"></label>` : ''}</span>
      ${p.nuevo ? `<button class="btn sec mini" type="button" data-revisar="${x.esc(p.rid)}" aria-label="Revisar ${x.esc(p.nombre)}">Revisar</button>` : tienda ? `<button class="btn sec mini" type="button" data-descartar="${x.esc(p.rid)}" aria-label="Descartar ${x.esc(p.oferta.producto_encontrado)}">Descartar</button>` : '<span></span>'}</li>`).join('')}</ul>`}`;
}
const hora = (t) => new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }).format(new Date(t));
function vistaConsultar() {
  const c = con.datos, u = c?.ultima, corre = u && u.estado !== 'completed', falta = c && !c.configurada;
  const texto = con.cargando && !c ? 'Revisando el estado…' : falta ? 'Falta el token de GitHub en Supabase (PRECIA_GH_TOKEN). Sin él no se puede iniciar la consulta.' : !u ? (c ? 'Todavía no se ha hecho ninguna consulta.' : '') : corre ? `Consulta en curso (empezó el ${hora(u.fecha)}). Puedes cerrar esta ventana y volver después.`
    : u.resultado === 'success' ? `La última consulta terminó bien (${hora(u.fecha)}).` : `La última consulta falló (${hora(u.fecha)}). Revisa que SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY estén en los secretos de GitHub.`;
  const n = propuestas.filter((p) => p.origen === 'tiendas').length;
  return `${mensajes()}<p class="pr-intro">Busca precios en el sitio de Jumbo y los deja en «Por aprobar». Los usuarios solo ven los que tú apruebes.</p>
    <ul class="bc-datos"><li><strong>Tienda:</strong> Jumbo</li><li><strong>Productos:</strong> Lácteos y huevos</li><li><strong>Duración:</strong> varios minutos, porque consulta con pausas</li><li><strong>Límite:</strong> una consulta por hora</li></ul>
    ${con.error ? `<p class="pr-error" role="alert">${x.esc(con.error)}</p>` : ''}${texto ? `<p class="bc-estado${falta || (u && !corre && u.resultado !== 'success') ? ' mal' : ''}" role="status">${x.esc(texto)}</p>` : ''}
    <div class="bc-acc"><button class="btn primario" type="button" data-consultar ${con.cargando || corre || falta ? 'disabled' : ''}>${corre ? 'Consulta en curso' : 'Consultar precios'}</button><button class="btn sec" type="button" data-estado ${con.cargando ? 'disabled' : ''}>Actualizar estado</button></div>
    ${n ? `<button class="btn sec mini" type="button" data-irtiendas>Revisar ${n} ${n === 1 ? 'precio' : 'precios'} por aprobar</button>` : ''}`;
}
async function llamarConsulta(accion) {
  if (con.cargando) return;
  con.cargando = true; con.error = ''; if (accion === 'consultar') decir(''); if (v.tab === 'consultar') pintar();
  try {
    const r = await x.sb.functions.invoke('precia-precios', { method: 'POST', body: { accion } });
    if (r.error) { const c = await r.error.context?.json?.().catch(() => null); throw Object.assign(new Error(), { mensaje: c?.mensaje }); }
    if (accion === 'consultar') { decir(r.data.mensaje); con.datos = { configurada: true, ultima: { estado: 'queued', fecha: new Date().toISOString() } }; }
    else { con.datos = r.data; await cargar(); }
  } catch (e) { con.error = e.mensaje || 'No pude conectarme con el servicio de consulta. Inténtalo de nuevo.'; }
  con.cargando = false; if (v.tab === 'consultar' && !v.ficha) pintar();
}
function vistaFicha() {
  const f = v.ficha, hist = f.nuevo ? [] : precios.get(f.key) || [];
  return `<button class="btn sec mini" type="button" data-volver>Volver</button>${mensajes()}
    <form id="bc-form" novalidate><div class="ed-grid">
      <label class="ed-campo ed-ancho"><span>Nombre</span><input class="campo" name="nombre" maxlength="60" required value="${x.esc(f.nombre)}"></label>
      <label class="ed-campo ed-ancho"><span>Categoría</span><select class="campo" name="categoria">${opciones([['', 'Elige una categoría'], ...cats().map((c) => [c.id, c.nombre])], f.categoria)}</select></label>
      <label class="ed-campo"><span>Contenido habitual</span><input class="campo num" name="cantidad" type="number" min="0" step="any" inputmode="decimal" value="${f.cantidad ?? ''}"></label>
      <label class="ed-campo"><span>Unidad</span><select class="campo" name="unidad">${opciones(UNIDADES.map((u) => [u, u]), f.unidad)}</select></label>
      <label class="ed-campo ed-ancho"><span>Otros nombres, separados por coma (opcional)</span><input class="campo" name="alias" maxlength="300" value="${x.esc((f.alias || []).join(', '))}"></label></div>
      ${f.propuesta?.precio ? `<label class="ed-campo"><span>Marca (si no tiene, escribe «Sin marca»)</span><input class="campo" name="marca" maxlength="60" value="${x.esc(f.propuesta.marca)}"></label><p class="pr-sub">También se guardará su precio: ${x.cop(f.propuesta.precio)} por ${contenido(f.propuesta)}.</p>` : ''}
      <div class="bc-acc"><button class="btn primario" type="submit" ${v.ocupado ? 'disabled' : ''}>${f.nuevo ? 'Crear producto' : 'Guardar cambios'}</button>
      ${f.nuevo ? '' : `<button class="btn sec" type="button" data-archivar ${v.ocupado ? 'disabled' : ''}>${f.activo ? 'Archivar' : 'Reactivar'}</button>`}</div></form>
    ${f.nuevo ? '' : `<section aria-labelledby="bc-hp"><h3 id="bc-hp">Precios</h3>
      <form id="bc-precio" novalidate><div class="ed-grid">
        <label class="ed-campo"><span>Precio en pesos</span><input class="campo num" name="precio" type="number" min="1" step="1" inputmode="numeric"></label>
        <label class="ed-campo"><span>Tienda (opcional)</span><input class="campo" name="tienda" maxlength="60"></label>
        <label class="ed-campo"><span>Contenido</span><input class="campo num" name="cantidad" type="number" min="0" step="any" inputmode="decimal" value="${hist[0]?.cantidad ?? f.cantidad}"></label>
        <label class="ed-campo"><span>Unidad</span><select class="campo" name="unidad">${opciones(UNIDADES.map((u) => [u, u]), hist[0]?.unidad ?? f.unidad)}</select></label>
        <label class="ed-campo ed-ancho"><span>Marca (si no tiene, escribe «Sin marca»)</span><input class="campo" name="marca" maxlength="60"></label></div>
        <div class="bc-acc"><button class="btn sec" type="submit" ${v.ocupado ? 'disabled' : ''}>Agregar precio</button></div></form>
      <ul class="pr-lista">${hist.length ? hist.map((p, i) => `<li class="bc-precio"><span class="pr-nom"><strong class="num">${x.cop(p.precio)} por ${contenido(p)}${i ? '' : ' <span class="pr-fuente cad">Vigente</span>'}</strong>
        <span class="pr-sub">${p.marca ? '' : '<span class="bc-falta">Falta la marca</span> · '}${[p.marca, p.tienda, fecha(p.fecha)].filter(Boolean).map(x.esc).join(' · ')}</span><span class="pr-sub num">${pum(p)}</span>
        ${v.marca === p.id ? `<form class="bc-mform" data-id="${p.id}" novalidate><label class="bc-mk"><span>Marca</span><input class="campo" name="marca" maxlength="60" value="${x.esc(p.marca || '')}"></label><span class="bc-conf"><button class="btn sec mini" type="button" data-nomarca>Cancelar</button><button class="btn primario mini" type="submit">Guardar marca</button></span></form>` : `<button class="btn sec mini bc-cm" type="button" data-cmarca="${p.id}">${p.marca ? 'Cambiar marca' : 'Agregar marca'}</button>`}</span>
        ${v.borrar === p.id ? `<span class="bc-conf"><button class="btn sec mini" type="button" data-noborrar>Cancelar</button><button class="btn sec mini bc-rojo" type="button" data-borrar-si="${p.id}">Sí, eliminar</button></span>` : `<button class="btn sec mini" type="button" data-borrar="${p.id}" aria-label="Eliminar el precio de ${x.cop(p.precio)}">Eliminar</button>`}</li>`).join('') : '<li class="bc-vacio">Todavía no tiene precios.</li>'}</ul></section>`}`;
}
function pintar(arriba) {
  const c = $('#bc-cuerpo');
  $('.ins-tabs').hidden = !!v.ficha;
  d.querySelectorAll('[data-tab]').forEach((b) => { const a = b.dataset.tab === v.tab; b.setAttribute('aria-selected', a); b.tabIndex = a ? 0 : -1; });
  $('[data-tab="aprobar"]').textContent = `Por aprobar${propuestas.length ? ` (${propuestas.length})` : ''}`;
  $('#bc-titulo').textContent = v.ficha ? (v.ficha.nuevo ? 'Nuevo producto' : v.ficha.original) : 'Base central';
  c.innerHTML = v.ficha ? vistaFicha() : v.tab === 'productos' ? vistaProductos() : v.tab === 'aprobar' ? vistaAprobar() : vistaConsultar();
  if (!v.ficha && v.tab === 'productos') filasProductos();
  if (arriba) c.scrollTop = 0;
}
const decir = (aviso, error = '') => { v.deshacer = null; v.aviso = aviso; v.error = error; if (aviso) x.anunciar(aviso); };
function abrirFicha(f) { v.ficha = f; v.borrar = null; v.marca = null; decir(''); pintar(true); $('[name="nombre"]')?.focus({ preventScroll: true }); if (!f.nuevo) $('[data-volver]').focus(); }
const fichaDe = (key) => { const p = productos.find((q) => q.key === key); return { ...p, cantidad: Number(p.cantidad), original: p.nombre, nuevo: false }; };
const fallo = (e) => (e?.code === '42501' || e?.code === 'PGRST116' ? 'Tu cuenta no tiene permiso de super admin para este cambio.' : e?.code === '23505' ? 'Ese registro ya existe en la base central.' : 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.');
async function guardar(accion, ok) {
  if (v.ocupado) return false;
  v.ocupado = true; decir(''); pintar();
  let bien = false;
  try { await accion(); bien = true; } catch (e) { console.warn('PrecIA base central', e); decir('', fallo(e)); }
  if (bien) { try { await cargar(); decir(ok); } catch (e) { decir('', 'Se guardó, pero no pude recargar la base. Cierra y vuelve a abrir esta ventana.'); } }
  v.ocupado = false; return bien;
}
const exigir = (r) => { if (r.error) throw r.error; return r.data; };
const filaPrecio = (key, p) => ({ producto_key: key, cantidad: p.cantidad, unidad: p.unidad, precio: p.precio, marca: p.marca || null, tienda: p.tienda || null, ...(p.fecha ? { fecha: p.fecha } : {}) });

async function enviarProducto(form) {
  const f = v.ficha, g = Object.fromEntries(new FormData(form));
  Object.assign(f, { nombre: g.nombre.trim().replace(/\s+/g, ' '), categoria: g.categoria, cantidad: Number(g.cantidad), unidad: g.unidad, alias: [...new Set(g.alias.split(',').map((a) => a.trim()).filter(Boolean))] });
  const mal = (m, campo) => { decir('', m); pintar(true); $(`#bc-form [name="${campo}"]`)?.focus({ preventScroll: true }); };
  if (!f.nombre) return mal('Escribe el nombre del producto.', 'nombre');
  if (!f.categoria) return mal('Elige una categoría.', 'categoria');
  if (!(f.cantidad > 0)) return mal('El contenido debe ser mayor que cero.', 'cantidad');
  const key = f.key || x.clave(f.nombre), mios = [f.nombre, ...f.alias].map(x.norm);
  const choca = productos.find((p) => (f.nuevo || p.key !== f.key) && (p.key === key || [p.nombre, ...(p.alias || [])].some((n) => mios.includes(x.norm(n)))));
  if (choca) return mal(`Ya existe «${choca.nombre}»${choca.activo ? '' : ' (archivado)'} con ese nombre. Edita ese producto o usa otro nombre.`, 'nombre');
  if (f.propuesta?.precio) { f.propuesta.marca = g.marca.trim(); if (!f.propuesta.marca) return mal('Escribe la marca del precio. Si no tiene, escribe «Sin marca».', 'marca'); }
  const datos = { nombre: f.nombre, categoria: f.categoria, cantidad: f.cantidad, unidad: f.unidad, alias: f.alias, actualizado_en: new Date().toISOString() };
  const prop = f.propuesta;
  const ok = await guardar(async () => {
    if (!f.nuevo) { exigir(await x.sb.from('precia_productos').update(datos).eq('key', key).select('key').single()); return; }
    exigir(await x.sb.from('precia_productos').insert({ key, ...datos }).select('key').single());
    if (prop?.precio) exigir(await x.sb.from('precia_precios').insert(filaPrecio(key, prop)).select('id').single());
  }, f.nuevo ? `Producto creado: «${f.nombre}».` : `Cambios guardados en «${f.nombre}».`);
  if (ok) v.ficha = productos.some((p) => p.key === key) ? fichaDe(key) : null;
  pintar(true);
}
async function enviarPrecio(form) {
  const g = Object.fromEntries(new FormData(form)), key = v.ficha.key, p = { precio: Math.round(Number(g.precio)), cantidad: Number(g.cantidad), unidad: g.unidad, marca: g.marca.trim(), tienda: g.tienda.trim() };
  const malo = !(p.precio > 0) ? 'precio' : !(p.cantidad > 0) ? 'cantidad' : !p.marca ? 'marca' : '';
  if (malo) { decir('', malo === 'marca' ? 'Escribe la marca. Si no tiene, escribe «Sin marca».' : 'Escribe un precio y un contenido mayores que cero.'); const e = $('#bc-precio-error') || Object.assign(document.createElement('p'), { id: 'bc-precio-error', className: 'pr-error' }); e.setAttribute('role', 'alert'); e.textContent = v.error; form.prepend(e); v.error = ''; form.elements[malo].focus(); return; }
  if (await guardar(async () => exigir(await x.sb.from('precia_precios').insert(filaPrecio(key, p)).select('id').single()), `Precio agregado: ${x.cop(p.precio)} por ${contenido(p)}.`)) v.ficha = fichaDe(key);
  pintar(true);
}
async function enviarMarca(form) {
  const id = Number(form.dataset.id), marca = form.elements.marca.value.trim(), key = v.ficha.key;
  if (!marca) { form.elements.marca.setAttribute('aria-invalid', 'true'); form.querySelector('label span').textContent = 'Escribe la marca o «Sin marca»'; form.elements.marca.focus(); return; }
  if (await guardar(async () => exigir(await x.sb.from('precia_precios').update({ marca }).eq('id', id).select('id').single()), `Marca guardada: ${marca}.`)) { v.marca = null; v.ficha = fichaDe(key); }
  pintar(true);
}
async function aprobar() {
  const ps = visibles().filter((p) => sel.has(p.rid)), nuevos = ps.filter((p) => p.nuevo), conPrecio = ps.filter((p) => p.precio);
  await guardar(async () => {
    if (nuevos.length) exigir(await x.sb.from('precia_productos').insert(nuevos.map((p) => ({ key: p.key, nombre: p.nombre, categoria: p.categoria, cantidad: p.cantidad, unidad: p.unidad, alias: [] }))).select('key'));
    if (conPrecio.length) exigir(await x.sb.from('precia_precios').insert(conPrecio.map((p) => filaPrecio(p.key, p))).select('id'));
  }, `Listo: ${nuevos.length} ${nuevos.length === 1 ? 'producto nuevo' : 'productos nuevos'} y ${conPrecio.length} ${conPrecio.length === 1 ? 'precio guardado' : 'precios guardados'}.`);
  pintar(true);
}
function irTab(t) { v.tab = t; decir(''); pintar(true); if (t === 'consultar') llamarConsulta('estado'); }
async function descartar(o, quitar) {
  const tabla = x.sb.from('precia_descartes');
  const ok = await guardar(async () => exigir(quitar ? await tabla.delete().eq('id', o).select('id').single() : (v.idDescarte = (await tabla.insert({ producto_key: o.producto_key, cadena_id: o.cadena_id, producto_encontrado: o.producto_encontrado }).select('id').single()))), quitar ? 'Descarte deshecho.' : `Descartado: «${o.producto_encontrado}».`);
  if (ok && !quitar) v.deshacer = v.idDescarte.data.id;
  pintar(!ok || !quitar); (v.deshacer ? $('[data-deshacer]') : $('[data-origen="tiendas"]'))?.focus({ preventScroll: true });
}
function contarSel() {
  const ap = visibles().filter(lista), b = $('[data-aprobar]'), t = $('[data-todos]'); if (!b) return;
  b.textContent = `Aprobar ${sel.size || ''}`.trim(); b.disabled = !sel.size; b.parentElement.hidden = !ap.length;
  t.textContent = ap.length && ap.every((p) => sel.has(p.rid)) ? 'Quitar selección' : `Seleccionar los ${ap.length}`;
}
function crear() {
  const st = document.createElement('style');
  st.textContent = `dialog.dlg-base[open]{display:grid;grid-template-rows:auto auto minmax(0,1fr)}dialog.dlg-base{height:min(88vh,880px)}@media(max-width:640px){dialog.dlg-base{height:calc(100dvh - 20px)}}
  .dlg-base form{padding:0;margin-top:12px}.dlg-base h3{margin:22px 0 0;font-size:16px}.dlg-base .ins-tabs[hidden]{display:none}.dlg-base .dg-body{grid-row:3;overflow:auto}
  .bc-filtros{display:grid;grid-template-columns:1fr 1fr;gap:10px}.bc-ancho{grid-column:1/-1}.bc-barra,.bc-acc{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin:12px 0}.bc-acc{justify-content:flex-start}.bc-barra[hidden]{display:none}
  .bc-fila,.bc-precio{display:flex;width:100%;gap:12px;align-items:center;justify-content:space-between;text-align:left;padding:10px 12px;min-height:56px;border:1px solid var(--line);border-radius:var(--r-md);background:var(--surface);color:var(--ink)}
  .bc-fila{cursor:pointer}.bc-fila:hover{border-color:var(--brand)}.bc-val{display:grid;justify-items:end;text-align:right;flex:none}.bc-vacio{padding:24px 8px;text-align:center;color:var(--ink-2)}
  .bc-ok{margin:0 0 12px;padding:10px 12px;border-radius:10px;background:var(--ok-soft);color:var(--ok)!important;font-weight:600;font-size:13.5px}.bc-rojo{color:var(--danger)!important;border-color:var(--danger)!important}.bc-conf{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end}
  dialog.dlg-base .pr-fila{grid-template-columns:auto minmax(0,1fr) auto}dialog.dlg-base .pr-fila>*{grid-column:auto;grid-row:auto}.bc-seg{display:flex;margin:0 0 12px}.bc-seg button{flex:1}.bc-datos{display:grid;gap:6px;margin:0 0 14px;padding:12px 14px;list-style:none;border:1px solid var(--line);border-radius:var(--r-md);font-size:14px}.bc-estado{margin:0;padding:10px 12px;border-radius:10px;background:var(--surface-2);font-size:13.5px}.bc-estado.mal{background:var(--warn-soft);color:var(--warn)!important;font-weight:600}.bc-deshacer{margin-bottom:12px}.dlg-base .ins-tabs button{padding-inline:6px;line-height:1.2}.bc-marca{font-weight:600;font-size:13px;color:var(--brand)}.bc-falta{color:var(--warn);font-weight:600}.bc-mk{display:grid;gap:4px;font-size:12.5px;font-weight:600;color:var(--ink-2)}.bc-mk .campo{min-height:44px;font-weight:400}.bc-cm{justify-self:start;margin-top:4px}.dlg-base .bc-mform{display:grid;gap:8px;margin-top:6px}.dlg-base [data-volver]{margin-bottom:12px}`;
  document.head.append(st);
  d = document.createElement('dialog'); d.className = 'dlg-grande dlg-base'; d.id = 'dlg-base'; d.setAttribute('aria-labelledby', 'bc-titulo');
  d.innerHTML = `<div class="dg-head"><div><p class="eyebrow">Super admin</p><h2 id="bc-titulo">Base central</h2></div><button class="icon-btn" type="button" data-cerrar aria-label="Cerrar">${x.icon('close')}</button></div>
    <div class="ins-tabs" role="tablist" aria-label="Vistas de la base central"><button type="button" role="tab" data-tab="productos" aria-controls="bc-cuerpo">Productos</button><button type="button" role="tab" data-tab="aprobar" aria-controls="bc-cuerpo">Por aprobar</button><button type="button" role="tab" data-tab="consultar" aria-controls="bc-cuerpo">Consultar precios</button></div>
    <div class="dg-body" id="bc-cuerpo" role="tabpanel"></div>`;
  document.body.append(d);
  d.addEventListener('input', (e) => { if (e.target.id === 'bc-q') { v.q = e.target.value; filasProductos(); } });
  d.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.marca) { // no se redibuja: conserva el foco y lo que estás escribiendo
      const p = propuestas.find((q) => q.rid === t.dataset.marca), c = $(`[data-sel="${CSS.escape(p.rid)}"]`); p.marca = t.value.trim();
      t.previousElementSibling.textContent = `Marca${p.marca ? '' : ' (falta)'}`; c.disabled = !lista(p); if (c.disabled) { c.checked = false; sel.delete(p.rid); c.closest('li').classList.remove('sel'); }
      contarSel(); return;
    }
    if (t.id === 'bc-cat') { v.cat = t.value; filasProductos(); } else if (t.id === 'bc-estado') { v.estado = t.value; filasProductos(); }
    else if (t.dataset.sel) { t.checked ? sel.add(t.dataset.sel) : sel.delete(t.dataset.sel); t.closest('li').classList.toggle('sel', t.checked); contarSel(); }
  });
  d.addEventListener('submit', (e) => { e.preventDefault(); if (v.ocupado) return; if (e.target.id === 'bc-form') enviarProducto(e.target); else if (e.target.id === 'bc-precio') enviarPrecio(e.target); else enviarMarca(e.target); });
  d.addEventListener('keydown', (e) => { const t = e.target.closest('[data-tab]'); if (t && ['ArrowLeft', 'ArrowRight'].includes(e.key)) { e.preventDefault(); irTab(TABS[(TABS.indexOf(v.tab) + (e.key === 'ArrowRight' ? 1 : 2)) % 3]); $(`[data-tab="${v.tab}"]`).focus(); } });
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
    if ('cerrar' in s) d.close();
    else if ('reintentar' in s) iniciar();
    else if (v.ocupado) return;
    else if (s.tab) { irTab(s.tab); $(`[data-tab="${s.tab}"]`).focus(); }
    else if (s.origen) { v.origen = s.origen; sel.clear(); decir(''); pintar(true); $(`[data-origen="${s.origen}"]`).focus(); }
    else if ('irtiendas' in s) { v.origen = 'tiendas'; sel.clear(); irTab('aprobar'); $('[data-origen="tiendas"]').focus(); }
    else if ('consultar' in s) llamarConsulta('consultar');
    else if ('estado' in s) llamarConsulta('estado');
    else if (s.descartar) descartar(propuestas.find((q) => q.rid === s.descartar).oferta);
    else if ('deshacer' in s) descartar(v.deshacer, true);
    else if (s.ficha) abrirFicha(fichaDe(s.ficha));
    else if ('nuevo' in s) abrirFicha({ nuevo: true, nombre: productos.some((p) => x.norm(p.nombre) === x.norm(v.q)) ? '' : v.q.trim(), categoria: v.cat, cantidad: 1, unidad: 'und', alias: [] });
    else if (s.revisar) { const p = propuestas.find((q) => q.rid === s.revisar); abrirFicha({ nuevo: true, key: p.key, nombre: p.nombre, categoria: conCat(p) ? p.categoria : '', cantidad: p.cantidad, unidad: p.unidad, alias: [], propuesta: p }); }
    else if ('volver' in s) { const k = v.ficha.key; v.ficha = null; decir(''); pintar(true); ($(`[data-ficha="${CSS.escape(k || '')}"]`) || $('[data-nuevo]') || $('[data-tab="aprobar"]')).focus(); }
    else if ('todos' in s) { const ap = visibles().filter(lista); if (ap.every((p) => sel.has(p.rid))) sel.clear(); else ap.forEach((p) => sel.add(p.rid)); pintar(); $('[data-todos]').focus(); }
    else if ('aprobar' in s) aprobar();
    else if ('archivar' in s) { const f = v.ficha, a = !f.activo; if (await guardar(async () => exigir(await x.sb.from('precia_productos').update({ activo: a, actualizado_en: new Date().toISOString() }).eq('key', f.key).select('key').single()), a ? `«${f.original}» está activo de nuevo.` : `«${f.original}» quedó archivado. Puedes reactivarlo cuando quieras.`)) v.ficha = fichaDe(f.key); pintar(true); }
    else if (s.cmarca || 'nomarca' in s) { const id = Number(s.cmarca) || v.marca; v.marca = s.cmarca ? id : null; decir(''); const y = $('#bc-cuerpo').scrollTop; pintar(); $('#bc-cuerpo').scrollTop = y; $(s.cmarca ? '.bc-mform [name="marca"]' : `[data-cmarca="${id}"]`).focus({ preventScroll: true }); }
    else if (s.borrar) { v.borrar = Number(s.borrar); decir(''); const y = $('#bc-cuerpo').scrollTop; pintar(); $('#bc-cuerpo').scrollTop = y; $('[data-noborrar]').focus({ preventScroll: true }); }
    else if ('noborrar' in s) { const id = v.borrar; v.borrar = null; const y = $('#bc-cuerpo').scrollTop; pintar(); $('#bc-cuerpo').scrollTop = y; $(`[data-borrar="${id}"]`).focus({ preventScroll: true }); }
    else if (s.borrarSi) { const k = v.ficha.key; if (await guardar(async () => exigir(await x.sb.from('precia_precios').delete().eq('id', Number(s.borrarSi)).select('id').single()), 'Precio eliminado.')) v.ficha = fichaDe(k); v.borrar = null; pintar(true); }
  });
}
async function iniciar() {
  $('.ins-tabs').hidden = true; $('#bc-cuerpo').innerHTML = '<p class="bc-vacio" role="status">Cargando la base central…</p>';
  try { await cargar(); pintar(true); }
  catch (e) { console.warn('PrecIA base central', e); $('#bc-cuerpo').innerHTML = '<p class="pr-error" role="alert">No pude cargar la base central. Revisa tu conexión e inténtalo de nuevo.</p><button class="btn sec" type="button" data-reintentar>Reintentar</button>'; }
}
export function abrir(ctx) {
  x = ctx; if (!d) crear();
  Object.assign(con, { cargando: false, datos: null, error: '' });
  Object.assign(v, { origen: 'listas', deshacer: null, tab: 'productos', q: '', cat: '', estado: 'activos', ficha: null, borrar: null, ocupado: false, aviso: '', error: '' }); sel.clear();
  if (!d.open) d.showModal(); return iniciar();
}
