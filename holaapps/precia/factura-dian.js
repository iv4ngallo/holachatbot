/* PrecIA · lee el PDF de factura electrónica que entrega la DIAN («Representación Gráfica»), sin IA y sin subirlo a ningún servidor.
   Recibe el texto con sus posiciones (pdf.js) y devuelve comercio, fecha, total e ítems. Probado en scraper/test/factura-dian.test.mjs. */

// La DIAN protege el PDF con el NIT del vendedor. Se prueban estos y los que la persona ya haya usado.
export const COMERCIOS = { 901370428: 'Mercacentro', 900276962: 'D1', 900480569: 'Ara', 890900608: 'Éxito', 890107487: 'Olímpica', 900155107: 'Jumbo', 900059238: 'Makro', 890900943: 'Alkosto' };

const sinT = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MARCAS = ['Mercacentro', 'Yogo Yogo', 'Nutri Day', 'Aunt Jemima', 'Constancia', 'Rica', 'Guadalupe', 'Manantial', 'Mechas Locas', 'Capibell', 'Glade', 'Bimbo', 'Moto', 'Capri', 'Flips', 'Frutiño', 'Zenú', 'Eterna', 'Nova', 'Ion', 'Frutícola',
  'Colanta', 'Alpina', 'Alquería', 'Parmalat', 'Rama', 'Diana', 'Roa', 'Doria', 'La Muñeca', 'Noel', 'Ramo', 'Colcafé', 'Sello Rojo', 'Águila Roja', 'Nescafé', 'Postobón', 'Coca Cola', 'Familia', 'Scott', 'Colgate', 'Protex', 'Dove', 'Fab', 'Ariel', 'Top', 'Axion', 'Fruco', 'San Jorge', 'Van Camps', 'Super Ricas', 'Margarita', 'Corona', 'Milo', 'Haz de Oros', 'Pan', 'Santa Clara', 'Ranchera', 'Zenu', 'Latti'];
const ABREV = [[/\bmerm\./g, 'mermelada'], [/\bdet\./g, 'detergente'], [/\bliq\./g, 'líquido'], [/\bliquido\b/g, 'líquido'], [/\bsalsa t\./g, 'salsa de tomate'], [/\bmayo\b/g, 'mayonesa'], [/\bd\.\s*crema/g, 'doble crema'], [/\bjamon\b/g, 'jamón'], [/\blimon\b/g, 'limón'], [/\blacteo\b/g, 'lácteo'], [/\bcafe\b/g, 'café'], [/\bclasica\b/g, 'clásica'], [/\bbasics\b/g, 'básica'], [/\bhumedas\b/g, 'húmedas'], [/\bfrijoles\b/g, 'fríjoles'], [/\bmani\b/g, 'maní'], [/\bjabon\b/g, 'jabón'], [/\bpinguinos\b/g, 'pingüinos'], [/\bcidron\b/g, 'cidrón'], [/\bmelocoton\b/g, 'melocotón'], [/\bplastico\b/g, 'plástico'], [/\binstantaneo\b/g, 'instantáneo']];
const UNI = { kg: ['g', 1000], kilo: ['g', 1000], g: ['g', 1], gr: ['g', 1], l: ['ml', 1000], lt: ['ml', 1000], ml: ['ml', 1], und: ['und', 1], un: ['und', 1] };
const U = '(kg|kilo|gr|g|lt|l|ml|und|un)';
const numero = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
const plata = /^-?[\d.]+,\d{2}$/;

// Palabras que ayudan a saber si un renglón partió una palabra («MERCACE|NTRO») o no («NUTRI|DAY»).
const BASE = 'yogo bolsa constancia dp limon comun kilo naranja jugo miel malla jamon rica ideal alimento lacteo nutri day cuchareable salchicha pan extra galleta mercacentro tacos toallitas humedas alcohol cafe instantaneo blanqueador arroz agua manantial pet gas caramelo mechas locas surtido salsa jabon liquido avena tisanas suavizante glade aceite repuesto fresh lemon baby pinguinos bimbo cookies cream lavaplatos limpiapisos alegria mani moto pancakes aunt jemima solo leche queso crema stelar tajado capri metalizada vainilla panelada panela con bolsa reutilizable ecologica cereal flips choco avellanas aroma floral entera gelatina frutino tripack frijoles zenu precio especial papel esponja eterna cauchos de plastico mayo clasica doypack manzana mixta fruticola servilleta nova botella ion';
function unir(renglones, conoce) {
  return renglones.reduce((t, r) => {
    if (!t) return r;
    const a = t.match(/[^\s/*.-]*$/)[0], b = r.match(/^[^\s/*.-]*/)[0], A = sinT(a), B = sinT(b);
    const letras = /[a-zñ]$/.test(A) && /^[a-zñ]/.test(B);
    let junto = false;
    if (/\d$/.test(a) && (/^\d/.test(b) || /^\*/.test(r))) junto = true;
    else if (!a || !b) junto = !a && /\/$/.test(t);
    else if (letras && !UNI[B]) junto = conoce(A + B) || B.length === 1 || (!conoce(A) && !(conoce(B) && B.length > 3));
    return t + (junto ? '' : ' ') + r;
  }, '');
}
// Reparte los renglones de la descripción entre las filas: cada grupo queda centrado en la altura de su fila.
function repartir(renglones, filas) {
  const n = renglones.length, m = filas.length, C = Array.from({ length: m + 1 }, () => Array(n + 1).fill(Infinity)), de = C.map((f) => f.map(() => 0)); C[0][0] = 0;
  for (let i = 1; i <= m; i++) for (let j = i; j <= n; j++) for (let k = 1; k <= Math.min(5, j); k++) {
    const g = renglones.slice(j - k, j), c = C[i - 1][j - k] + Math.abs((g[0].y + g[k - 1].y) / 2 - filas[i - 1].y);
    if (c < C[i][j]) { C[i][j] = c; de[i][j] = k; }
  }
  if (!Number.isFinite(C[m][n])) return null;
  const out = []; for (let i = m, j = n; i > 0; i--) { out.unshift(renglones.slice(j - de[i][j], j).map((r) => r.s)); j -= de[i][j]; }
  return out;
}
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// «YOGO YOGO BOLSA 1000 g/FRESA» -> nombre, marca y contenido de cada unidad.
export function interpretar(desc) {
  let s = ` ${desc} `, pres = null, m;
  const quitar = (x) => { s = s.slice(0, x.index) + ' ' + s.slice(x.index + x[0].length); };
  if ((m = s.match(new RegExp(`(\\d+)\\s*\\*\\s*(\\d+(?:\\.\\d+)?)\\s*${U}\\b`, 'i')))) { const [u, f] = UNI[m[3].toLowerCase()]; pres = { c: +(m[1] * m[2] * f).toFixed(3), u, detalle: `${m[1]} x ${m[2]} ${m[3].toLowerCase()}` }; quitar(m); }
  else if ((m = s.match(new RegExp(`\\*?\\s*(\\d+(?:\\.\\d+)?)\\s*${U}\\b`, 'i')))) { const [u, f] = UNI[m[2].toLowerCase()]; pres = { c: +(m[1] * f).toFixed(3), u }; quitar(m); }
  else if ((m = s.match(/\*\s*(\d+)\b/))) { pres = { c: Number(m[1]), u: 'und' }; quitar(m); }
  const kilo = !pres && /\bkilo\b/i.test(s); s = s.replace(/\bkilo\b/i, ' ');
  if (pres) s = s.replace(/\s\d{1,3}\s*$/, ' '); // unidades por caja, al final
  s = sinT(s).replace(/\//g, ' ').replace(/\b(dp|doypack|und|lv|uht)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const marca = MARCAS.find((b) => ` ${s} `.includes(` ${sinT(b)} `)) || '';
  ABREV.forEach(([a, b]) => { s = s.replace(a, b); });
  const corto = marca ? ` ${s} `.replace(` ${sinT(marca)} `, ' ').replace(/\s+/g, ' ').trim() : s;
  if (marca === 'Yogo Yogo') return { nombre: `Yogur ${corto.replace(/\bbolsa\b/, '').trim()}`.trim(), marca, pres, kilo };
  return { nombre: mayus((corto.length >= 3 ? corto : s).slice(0, 60)), marca, pres, kilo };
}

export function leerDian(paginas, vocabulario = []) {
  const voc = new Set([...BASE.split(' '), ...MARCAS.flatMap((b) => sinT(b).split(' ')), ...vocabulario.map(sinT)]), conoce = (w) => voc.has(w);
  const texto = paginas.map((p) => { const ls = new Map(); p.forEach((i) => { const y = Math.round(i.y * 2); ls.set(y, [...(ls.get(y) || []), i]); }); return [...ls].sort((a, b) => b[0] - a[0]).map(([, l]) => l.sort((a, b) => a.x - b.x).map((i) => i.s).join(' ')).join('\n'); }).join('\n');
  if (!/Código Único de Factura|Representación Gráfica/i.test(texto) || !/Detalles de Productos/i.test(texto)) return null;
  const dato = (re) => (texto.match(re) || [])[1]?.trim() || null;
  const nit = (dato(/Nit del Emisor:\s*([\d.]+)/i) || '').replace(/\D/g, ''); const f = texto.match(/Fecha de Emisi[oó]n:\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  const razon = dato(/Nombre Comercial:\s*([^\n]+?)(?:\s{2,}|\n)/i) || dato(/Raz[oó]n Social:\s*([^\n]+)/i) || '';
  const tienda = COMERCIOS[nit] || razon.replace(/\b(supermercados?|almacenes|s\.?a\.?s?\.?)\b/gi, ' ').replace(/[.\s]+$/, '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  const total = numero((texto.match(/Total factura \(=\)[^\d\n]*([\d.]+,\d{2})/i) || [])[1] || '0');
  const items = [];
  for (const p of paginas) {
    const filas = p.filter((i) => i.x < 50 && /^\d{1,3}$/.test(i.s)).map((i) => ({ y: i.y, n: Number(i.s), cod: p.find((c) => Math.abs(c.y - i.y) < 2 && c.x >= 50 && c.x < 78 && /^[\w.-]+$/.test(c.s))?.s }))
      .filter((r) => r.cod && p.some((c) => Math.abs(c.y - r.y) < 2 && c.x > 520 && plata.test(c.s))).sort((a, b) => b.y - a.y);
    if (!filas.length) continue;
    const arriba = filas[0].y + 30, abajo = filas[filas.length - 1].y - 24;
    const enc = p.find((i) => /^Descripción$/.test(i.s)), tope = enc ? Math.min(arriba, enc.y - 4) : arriba, notas = p.find((i) => /^Notas Finales/.test(i.s)), piso = notas ? Math.max(abajo, notas.y + 4) : abajo;
    const porY = new Map(); p.filter((i) => i.x >= 78 && i.x < 163 && i.y < tope && i.y > piso).forEach((i) => { const y = [...porY.keys()].find((k) => Math.abs(k - i.y) < 2) ?? i.y; porY.set(y, [...(porY.get(y) || []), i]); });
    const reng = [...porY].sort((a, b) => b[0] - a[0]).map(([y, l]) => ({ y, s: l.sort((a, b) => a.x - b.x).map((i) => i.s).join(' ') }));
    const grupos = repartir(reng, filas); if (!grupos) return null;
    filas.forEach((r, k) => {
      const v = p.filter((c) => Math.abs(c.y - r.y) < 2 && plata.test(c.s)), en = (a, b) => v.filter((c) => c.x >= a && c.x < b).reduce((t, c) => t + numero(c.s), 0);
      const cant = en(180, 226), uni = en(230, 288), neto = en(526, 600), precio = Math.round(neto + en(412, 455) + en(481, 512)); if (!(neto > 0)) return;
      const desc = unir(grupos[k], conoce).replace(/\s+/g, ' ').trim(), q = interpretar(desc);
      const entero = Math.abs(cant - Math.round(cant)) < 0.001, n = entero ? Math.max(1, Math.round(cant)) : 1; let cantidad, unidad, nota = '', pres = null;
      if (!entero || q.kilo) { cantidad = Math.round((uni > 0 && !entero ? neto / uni : cant) * 1000); unidad = 'g'; } // pesado: la factura redondea la cantidad, el valor no
      else if (q.pres && q.pres.u !== 'und') { cantidad = +(q.pres.c * n).toFixed(3); unidad = q.pres.u; pres = { c: q.pres.c, u: q.pres.u, n }; if (q.pres.detalle) nota = q.pres.detalle; }
      else { cantidad = n; unidad = 'und'; if (q.pres && q.pres.c > 1) nota = `${n > 1 ? 'Paquetes' : 'Paquete'} de ${q.pres.c} und`; if (n > 1) pres = { c: 1, u: 'und', n }; }
      items.push({ codigo: r.cod, desc, nombre: q.nombre, marca: q.marca, cantidad, unidad, precio, nota, pres });
    });
  }
  if (!items.length) return null;
  const suma = items.reduce((t, i) => t + i.precio, 0);
  return { numero: dato(/Número de Factura:\s*(\S+)/i), cufe: dato(/\b([0-9a-f]{96})\b/i), nit, tienda, fecha: f ? `${f[3]}-${f[2]}-${f[1]}` : null, total: Math.round(total) || null, suma, cuadra: Math.abs(suma - total) <= items.length, items };
}
