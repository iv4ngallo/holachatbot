import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerDian, interpretar } from '../../holaapps/precia/factura-dian.js';

// Factura inventada con la misma disposición que usa el PDF de la DIAN.
const t = (s, x, y) => ({ s, x, y });
const fila = (n, cod, y, desc, cant, uni, iva, neto) => [t(String(n), 37.3, y), t(cod, 56, y), ...desc.map((d, k) => t(d, 83, y + ((desc.length - 1) / 2 - k) * 8.6)), t(cant, 200, y), t(uni, 240, y), ...(iva ? [t(iva, 420, y)] : []), t(neto, 540, y)];
const factura = (total) => [[
  t('FACTURA ELECTRÓNICA DE VENTA', 200, 810), t('Representación Gráfica', 250, 800), t('Número de Factura:', 76, 760), t('X1-20', 150, 760), t('Fecha de Emisión:', 76, 750), t('05/02/2027', 150, 750),
  t('Nombre Comercial:', 76, 600), t('ALMACENES PRUEBA S.A.S', 150, 600), t('Nit del Emisor:', 76, 590), t('900000001', 150, 590), t('Detalles de Productos', 69, 366), t('Descripción', 100.7, 332.9),
  ...fila(1, '111111', 310, ['BLANQUEADOR MERCACE', 'NTRO 1000 ml 12'], '1,00', '2.478,99', '471,01', '2.478,99'),
  ...fila(2, '222222', 290, ['LIMON COMUN KILO'], '0,52', '5.099,24', '', '2.672,00'),
  ...fila(3, '333333', 268, ['TOALLITAS HUMEDAS ME', 'RCACENTRO 80 und/SIN', 'ALCOHOL'], '2,00', '4.537,82', '1.724,37', '9.075,63'),
  ...fila(4, '444444', 248, ['LECHE MERCACENTRO LV', '1000 ml/ENTERA'], '2,00', '4.150,00', '', '8.300,00'),
], [t('Datos Totales', 69, 801), t('Total factura (=)', 300, 600), t('COP', 400, 600), t('$', 420, 600), t(total, 500, 600)]];

test('lee comercio, fecha, total e ítems del PDF de la DIAN', () => {
  const f = leerDian(factura('24.722,00'));
  assert.equal(f.tienda, 'Prueba'); assert.equal(f.nit, '900000001'); assert.equal(f.numero, 'X1-20'); assert.equal(f.fecha, '2027-02-05');
  assert.equal(f.total, 24722); assert.equal(f.suma, 24722); assert.ok(f.cuadra);
  assert.deepEqual(f.items.map((i) => [i.nombre, i.marca, i.cantidad, i.unidad, i.precio]), [
    ['Blanqueador', 'Mercacentro', 1000, 'ml', 2950], ['Limón comun', '', 524, 'g', 2672], ['Toallitas húmedas sin alcohol', 'Mercacentro', 2, 'und', 10800], ['Leche entera', 'Mercacentro', 2000, 'ml', 8300]]);
  assert.equal(f.items[2].nota, 'Paquetes de 80 und'); assert.deepEqual(f.items[3].pres, { c: 1000, u: 'ml', n: 2 });
});
test('avisa cuando la suma no cuadra y rechaza otros PDF', () => {
  assert.equal(leerDian(factura('30.000,00')).cuadra, false);
  assert.equal(leerDian([[t('Extracto bancario', 50, 800)]]), null);
});
test('interpreta paquetes y marcas', () => {
  assert.deepEqual(interpretar('GLADE ACEITE REPUESTO 3*21 ml/FRESH LEMON').pres, { c: 63, u: 'ml', detalle: '3 x 21 ml' });
  assert.deepEqual(interpretar('GALLETA CAPRI METALIZADA *24/VAINILLA').pres, { c: 24, u: 'und' });
  assert.equal(interpretar('YOGO YOGO BOLSA 1000 g/FRESA').nombre, 'Yogur fresa');
});
