/* PrecIA · administrador de la base central (productos y precios). Se carga solo para el superadmin.
   El permiso real lo aplica Supabase (ver supabase-admin.sql); ocultar el menú es solo comodidad. */
let x, d, productos = [], precios = new Map(), propuestas = [], sel = new Set();
const v = { tab: 'productos', q: '', cat: '', estado: 'activos', ficha: null, borrar: null, marca: null, ocupado: false, aviso: '', error: '' };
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
const faltaMarca = (k) => (precios.get(k) || []).some((p) => !p.marca);
const MARCAS_LISTAS = ['Mercacentro', 'Bimbo', 'Super Ricas', 'Scott', 'Glacial', 'Glade', 'Colanta', 'Rama'];
// Marca del ítem o la que ya trae escrita en el nombre. Si no es seguro, queda vacía para que la escribas.
function marcaDe(i) {
  if (i.marca) return i.marca;
  if (['frutas', 'verduras'].includes(i.cat)) return SIN;
  const n = ` ${x.norm(i.nombre).replace(/\bmm?c+entro\b/g, 'mercacentro')} `;
  return MARCAS_LISTAS.find((m) => n.includes(` ${x.norm(m)} `)) || '';
}
const contenido = (p) => `${num.format(p.cantidad)} ${p.unidad}`;

async function todo(tabla, orden, asc) {
  const filas = [];
  for (let i = 0; ; i += 1000) {
    const r = await x.sb.from(tabla).select('*').order(orden, { ascending: asc }).order(tabla === 'precia_precios' ? 'id' : 'key', { ascending: asc }).range(i, i + 999);
    if (r.error) throw r.error;
    filas.push(...r.data); if (r.data.length < 1000) return filas;
  }
}
async function cargar() {
  const [a, b] = await Promise.all([todo('precia_productos', 'nombre', true), todo('precia_precios', 'fecha', false)]);
  productos = a; precios = new Map();
  b.forEach((p) => { p.cantidad = Number(p.cantidad); if (!precios.has(p.producto_key)) precios.set(p.producto_key, []); precios.get(p.producto_key).push(p); });
  proponer();
}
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
    const conPrecio = i.precio > 0 && b.val > 0 && !!f;
    const item = { key, nombre: p ? p.nombre : i.nombre, categoria: i.cat, cantidad: i.cantidad, unidad: i.unidad, precio: conPrecio ? Math.round(i.precio) : null, marca: marcaDe(i), fecha: f && new Date(f).toISOString(), nuevo: !p };
    if (!p) { propuestas.push(item); return; }
    if (!conPrecio || !p.activo) return;
    const c = (precios.get(key) || []).find((q) => base(q).dim === b.dim);
    if (c && (new Date(c.fecha) >= new Date(f) || Math.abs(c.precio / base(c).val / (i.precio / b.val) - 1) < 0.005)) return;
    propuestas.push({ ...item, antes: c || null });
  });
  propuestas.sort((a, b) => (b.nuevo - a.nuevo) || a.nombre.localeCompare(b.nombre, 'es'));
  sel = new Set([...sel].filter((k) => propuestas.some((p) => p.key === k)));
}
const conCat = (p) => cats().some((c) => c.id === p.categoria);
const lista = (p) => conCat(p) && (!p.precio || !!p.marca); // se puede aprobar sin revisar
function filtrados() {
  const q = x.norm(v.q);
  return productos.filter((p) => (v.estado === 'todos' || (v.estado === 'sinmarca' ? p.activo && faltaMarca(p.key) : p.activo === (v.estado === 'activos'))) && (!v.cat || p.categoria === v.cat)
    && (!q || x.norm(p.nombre).includes(q) || (p.alias || []).some((a) => x.norm(a).includes(q)) || (precios.get(p.key) || []).some((c) => x.norm(c.marca || '').includes(q))));
}
const opciones = (arr, val) => arr.map(([id, n]) => `<option value="${x.esc(id)}"${id === val ? ' selected' : ''}>${x.esc(n)}</option>`).join('');
const mensajes = () => `${v.error ? `<p class="pr-error" role="alert">${x.esc(v.error)}</p>` : ''}${v.aviso ? `<p class="bc-ok" role="status">${x.esc(v.aviso)}</p>` : ''}`;

function filasProductos() {
  const fs = filtrados();
  $('#bc-cuenta').textContent = `${fs.length} de ${productos.length} productos`;
  $('#bc-filas').innerHTML = fs.length ? fs.map((p) => { const u = ultimo(p.key); return `<li><button type="button" class="bc-fila" data-ficha="${x.esc(p.key)}">
    <span class="pr-nom"><strong>${x.esc(p.nombre)}</strong>${u ? `<span class="bc-marca${u.marca ? '' : ' bc-falta'}">${x.esc(u.marca || 'Falta la marca')}</span>` : ''}<span class="pr-sub">${x.esc(nomCat(p.categoria))} · ${contenido(p)}${p.activo ? '' : ' · Archivado'}</span></span>
    <span class="bc-val num">${u ? `<strong>${x.cop(u.precio)}</strong><span class="pr-sub">${contenido(u)} · ${fecha(u.fecha)}</span>` : '<span class="pr-sub">Sin precio</span>'}</span></button></li>`; }).join('')
    : '<li class="bc-vacio">Ningún producto coincide. Cambia la búsqueda o los filtros.</li>';
}
function vistaProductos() {
  return `${mensajes()}<div class="bc-filtros">
    <label class="ed-campo bc-ancho"><span>Buscar por producto o marca</span><input class="campo" id="bc-q" type="search" value="${x.esc(v.q)}" autocomplete="off"></label>
    <label class="ed-campo"><span>Categoría</span><select class="campo" id="bc-cat">${opciones([['', 'Todas'], ...cats().map((c) => [c.id, c.nombre])], v.cat)}</select></label>
    <label class="ed-campo"><span>Estado</span><select class="campo" id="bc-estado">${opciones([['activos', 'Activos'], ['archivados', 'Archivados'], ['sinmarca', 'Falta la marca'], ['todos', 'Todos']], v.estado)}</select></label></div>
    <div class="bc-barra"><span id="bc-cuenta" class="pr-sub" aria-live="polite"></span><button class="btn primario mini" type="button" data-nuevo>${x.icon('plus')}Nuevo producto</button></div>
    <ul class="pr-lista" id="bc-filas"></ul>`;
}
function vistaAprobar() {
  if (!propuestas.length) return `${mensajes()}<p class="bc-vacio">Todo está al día. Cuando agregues un producto nuevo o cambie un precio en tus listas de Mercado, aparecerá aquí.</p>`;
  const ap = propuestas.filter(lista), todos = ap.length && ap.every((p) => sel.has(p.key));
  return `${mensajes()}<p class="pr-intro">Productos y precios de tus listas de Mercado que la base central todavía no tiene. Nada se guarda allá hasta que lo apruebes. Para aprobar un precio, escribe la marca; si no tiene, escribe «Sin marca».</p>
    <div class="bc-barra"${ap.length ? '' : ' hidden'}><button class="btn sec mini" type="button" data-todos>${todos ? 'Quitar selección' : `Seleccionar los ${ap.length}`}</button>
    <button class="btn primario mini" type="button" data-aprobar ${sel.size && !v.ocupado ? '' : 'disabled'}>${v.ocupado ? 'Guardando…' : `Aprobar ${sel.size || ''}`.trim()}</button></div>
    <ul class="pr-lista">${propuestas.map((p) => `<li class="pr-fila${sel.has(p.key) ? ' sel' : ''}"><input type="checkbox" data-sel="${x.esc(p.key)}" aria-label="Seleccionar ${x.esc(p.nombre)}"${sel.has(p.key) ? ' checked' : ''}${lista(p) ? '' : ' disabled'}>
      <span class="pr-nom"><strong>${x.esc(p.nombre)}</strong><span class="pr-sub">${p.nuevo ? `Producto nuevo · ${conCat(p) ? x.esc(nomCat(p.categoria)) : 'falta la categoría'}` : p.antes ? `Precio anterior: ${x.cop(p.antes.precio)} por ${contenido(p.antes)}` : 'Sin precio en la base central'}</span>
      <span class="pr-sub num">${p.precio ? `${x.cop(p.precio)} por ${contenido(p)} · ${fecha(p.fecha)}` : `${contenido(p)} · sin precio`}</span>
      ${p.precio ? `<label class="bc-mk"><span>Marca${p.marca ? '' : ' (falta)'}</span><input class="campo" data-marca="${x.esc(p.key)}" maxlength="60" value="${x.esc(p.marca)}"></label>` : ''}</span>
      ${p.nuevo ? `<button class="btn sec mini" type="button" data-revisar="${x.esc(p.key)}" aria-label="Revisar ${x.esc(p.nombre)}">Revisar</button>` : '<span></span>'}</li>`).join('')}</ul>`;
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
  c.innerHTML = v.ficha ? vistaFicha() : v.tab === 'productos' ? vistaProductos() : vistaAprobar();
  if (!v.ficha && v.tab === 'productos') filasProductos();
  if (arriba) c.scrollTop = 0;
}
const decir = (aviso, error = '') => { v.aviso = aviso; v.error = error; if (aviso) x.anunciar(aviso); };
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
  const ps = propuestas.filter((p) => sel.has(p.key)), nuevos = ps.filter((p) => p.nuevo), conPrecio = ps.filter((p) => p.precio);
  await guardar(async () => {
    if (nuevos.length) exigir(await x.sb.from('precia_productos').insert(nuevos.map((p) => ({ key: p.key, nombre: p.nombre, categoria: p.categoria, cantidad: p.cantidad, unidad: p.unidad, alias: [] }))).select('key'));
    if (conPrecio.length) exigir(await x.sb.from('precia_precios').insert(conPrecio.map((p) => filaPrecio(p.key, p))).select('id'));
  }, `Listo: ${nuevos.length} ${nuevos.length === 1 ? 'producto nuevo' : 'productos nuevos'} y ${conPrecio.length} ${conPrecio.length === 1 ? 'precio guardado' : 'precios guardados'}.`);
  pintar(true);
}
function contarSel() {
  const ap = propuestas.filter(lista), b = $('[data-aprobar]'), t = $('[data-todos]'); if (!b) return;
  b.textContent = `Aprobar ${sel.size || ''}`.trim(); b.disabled = !sel.size; b.parentElement.hidden = !ap.length;
  t.textContent = ap.length && ap.every((p) => sel.has(p.key)) ? 'Quitar selección' : `Seleccionar los ${ap.length}`;
}
function crear() {
  const st = document.createElement('style');
  st.textContent = `dialog.dlg-base[open]{display:grid;grid-template-rows:auto auto minmax(0,1fr)}dialog.dlg-base{height:min(88vh,880px)}@media(max-width:640px){dialog.dlg-base{height:calc(100dvh - 20px)}}
  .dlg-base form{padding:0;margin-top:12px}.dlg-base h3{margin:22px 0 0;font-size:16px}.dlg-base .ins-tabs[hidden]{display:none}.dlg-base .dg-body{grid-row:3;overflow:auto}
  .bc-filtros{display:grid;grid-template-columns:1fr 1fr;gap:10px}.bc-ancho{grid-column:1/-1}.bc-barra,.bc-acc{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin:12px 0}.bc-acc{justify-content:flex-start}.bc-barra[hidden]{display:none}
  .bc-fila,.bc-precio{display:flex;width:100%;gap:12px;align-items:center;justify-content:space-between;text-align:left;padding:10px 12px;min-height:56px;border:1px solid var(--line);border-radius:var(--r-md);background:var(--surface);color:var(--ink)}
  .bc-fila{cursor:pointer}.bc-fila:hover{border-color:var(--brand)}.bc-val{display:grid;justify-items:end;text-align:right;flex:none}.bc-vacio{padding:24px 8px;text-align:center;color:var(--ink-2)}
  .bc-ok{margin:0 0 12px;padding:10px 12px;border-radius:10px;background:var(--ok-soft);color:var(--ok)!important;font-weight:600;font-size:13.5px}.bc-rojo{color:var(--danger)!important;border-color:var(--danger)!important}.bc-conf{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end}
  dialog.dlg-base .pr-fila{grid-template-columns:auto minmax(0,1fr) auto}dialog.dlg-base .pr-fila>*{grid-column:auto;grid-row:auto}.bc-marca{font-weight:600;font-size:13px;color:var(--brand)}.bc-falta{color:var(--warn);font-weight:600}.bc-mk{display:grid;gap:4px;font-size:12.5px;font-weight:600;color:var(--ink-2)}.bc-mk .campo{min-height:44px;font-weight:400}.bc-cm{justify-self:start;margin-top:4px}.dlg-base .bc-mform{display:grid;gap:8px;margin-top:6px}.dlg-base [data-volver]{margin-bottom:12px}`;
  document.head.append(st);
  d = document.createElement('dialog'); d.className = 'dlg-grande dlg-base'; d.id = 'dlg-base'; d.setAttribute('aria-labelledby', 'bc-titulo');
  d.innerHTML = `<div class="dg-head"><div><p class="eyebrow">Super admin</p><h2 id="bc-titulo">Base central</h2></div><button class="icon-btn" type="button" data-cerrar aria-label="Cerrar">${x.icon('close')}</button></div>
    <div class="ins-tabs" role="tablist" aria-label="Vistas de la base central"><button type="button" role="tab" data-tab="productos" aria-controls="bc-cuerpo">Productos</button><button type="button" role="tab" data-tab="aprobar" aria-controls="bc-cuerpo">Por aprobar</button></div>
    <div class="dg-body" id="bc-cuerpo" role="tabpanel"></div>`;
  document.body.append(d);
  d.addEventListener('input', (e) => { if (e.target.id === 'bc-q') { v.q = e.target.value; filasProductos(); } });
  d.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.marca) { // no se redibuja: conserva el foco y lo que estás escribiendo
      const p = propuestas.find((q) => q.key === t.dataset.marca), c = $(`[data-sel="${CSS.escape(p.key)}"]`); p.marca = t.value.trim();
      t.previousElementSibling.textContent = `Marca${p.marca ? '' : ' (falta)'}`; c.disabled = !lista(p); if (c.disabled) { c.checked = false; sel.delete(p.key); c.closest('li').classList.remove('sel'); }
      contarSel(); return;
    }
    if (t.id === 'bc-cat') { v.cat = t.value; filasProductos(); } else if (t.id === 'bc-estado') { v.estado = t.value; filasProductos(); }
    else if (t.dataset.sel) { t.checked ? sel.add(t.dataset.sel) : sel.delete(t.dataset.sel); t.closest('li').classList.toggle('sel', t.checked); contarSel(); }
  });
  d.addEventListener('submit', (e) => { e.preventDefault(); if (v.ocupado) return; if (e.target.id === 'bc-form') enviarProducto(e.target); else if (e.target.id === 'bc-precio') enviarPrecio(e.target); else enviarMarca(e.target); });
  d.addEventListener('keydown', (e) => { const t = e.target.closest('[data-tab]'); if (t && ['ArrowLeft', 'ArrowRight'].includes(e.key)) { e.preventDefault(); v.tab = v.tab === 'productos' ? 'aprobar' : 'productos'; decir(''); pintar(true); $(`[data-tab="${v.tab}"]`).focus(); } });
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
    if ('cerrar' in s) d.close();
    else if ('reintentar' in s) iniciar();
    else if (v.ocupado) return;
    else if (s.tab) { v.tab = s.tab; decir(''); pintar(true); }
    else if (s.ficha) abrirFicha(fichaDe(s.ficha));
    else if ('nuevo' in s) abrirFicha({ nuevo: true, nombre: productos.some((p) => x.norm(p.nombre) === x.norm(v.q)) ? '' : v.q.trim(), categoria: v.cat, cantidad: 1, unidad: 'und', alias: [] });
    else if (s.revisar) { const p = propuestas.find((q) => q.key === s.revisar); abrirFicha({ nuevo: true, key: p.key, nombre: p.nombre, categoria: conCat(p) ? p.categoria : '', cantidad: p.cantidad, unidad: p.unidad, alias: [], propuesta: p }); }
    else if ('volver' in s) { const k = v.ficha.key; v.ficha = null; decir(''); pintar(true); ($(`[data-ficha="${CSS.escape(k || '')}"]`) || $('[data-nuevo]') || $('[data-tab="aprobar"]')).focus(); }
    else if ('todos' in s) { const ap = propuestas.filter(lista); if (ap.every((p) => sel.has(p.key))) sel.clear(); else ap.forEach((p) => sel.add(p.key)); pintar(); $('[data-todos]').focus(); }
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
  Object.assign(v, { tab: 'productos', q: '', cat: '', estado: 'activos', ficha: null, borrar: null, ocupado: false, aviso: '', error: '' }); sel.clear();
  if (!d.open) d.showModal(); return iniciar();
}
