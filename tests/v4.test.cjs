// Tests v4.0: Analítica comercial (tipo de cliente, colocación por sector, recompra, semaforización) y Limpiador de Datos.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');

global.window = global;
global.document = { addEventListener() {} };
global.localStorage = { getItem: () => null, setItem: () => {} };

const root = path.join(__dirname, '..');
const files = [
  'config/defaults.js',
  'js/services/master-data.js',
  'js/core/store.js',
  'js/core/import.js',
  'js/core/model.js',
  'js/core/import-plan.js',
  'js/core/analytics.js',
  'js/core/ui.js',
  'js/core/xlsx-export.js',
  'js/core/stat-charts.js',
  'js/services/recovery.js',
  'js/services/commercial.js',
  'js/services/cleaner.js',
  'js/services/master-bulk.js',
  'js/modules/sales.js',
  'js/modules/advisors.js',
  'js/modules/customers.js',
  'js/modules/insights.js',
  'js/modules/admin.js',
  'js/modules/masters.js',
  'js/modules/recovery-v3.js',
  'js/modules/commercial-views.js',
  'js/modules/cleaner.js'
];
for (const f of files) {
  vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
}

const N = NB;
const st = N.store.get();

// Seed synthetic commercial dataset covering all traffic lights, sectors, repurchase, and dirty records
const rucFlota = '20100000001';
const rucDist = '20100000002';
const rucGrifo = '20100000003';
const rucTaller = '20100000004';
const rucSinClas = '20100000005';

st.profiles = {
  [rucFlota]: { name: 'Transportes Alfa S.A.C.', advisor: 'SILVANA AGUILAR', segment: 'FLOTA', sector: 'FLOTA' },
  [rucDist]: { name: 'Distribuidora Beta', advisor: 'VICTOR CHAVEZ', segment: 'DISTRIBUIDOR' }, // missing sector -> cleaner syncs
  [rucGrifo]: { name: 'Grifo Gamma', advisor: 'SILVANA AGUILAR', segment: 'GRIFO', sector: 'GRIFO' },
  [rucTaller]: { name: 'Taller Delta', advisor: 'VICTOR CHAVEZ', segment: 'TALLER', sector: 'TALLER' },
  [rucSinClas]: { name: 'Cliente Sin Sector', advisor: 'INGRID IPANAQUE' }
};
st.products = {
  'UREA A GRANEL NORBLUE': { brand: 'NORBLUE', category: 'DEF', saleUnit: 'LT', conversionFactor: 1, resultUnit: 'LT', factor: 1 },
  'BALDE X 5 GL STORM - ROJO 50/50': { brand: 'STORM', category: 'Refrigerante', saleUnit: 'UND', conversionFactor: 5, resultUnit: 'GL', factor: null }
};
st.master = {
  ...N.masterData.empty(),
  source: 'TEST_V4',
  mora: [{ id: rucGrifo, invoice: 'F001-10', status: 'VENCIDO', balance: 1200, daysLate: 15, currency: 'PEN', priority: 'MEDIA', action: 'Recordatorio' }],
  negativeBase: [{ id: rucTaller, reason: 'Mora > 90 días', action: 'Contado', status: 'ACTIVO', daysLate: 95 }],
  creditScores: [{ id: rucFlota, code: 'C001', cutDate: '2026-11-30', score: 92, level: 'EXCELENTE', decision: 'APROBAR CREDITO', maxMoraDays: 0 }]
};

let ln = 1;
const mkRow = (id, client, date, inv, adv, prod, qty, pen, currency = 'PEN') => ({
  line: ++ln, id, client, date, invoice: inv, advisor: adv, product: prod, qty, payment: 'CONTADO', currency, pen, usd: null, issues: []
});

st.rows = [
  // Flota: frequent repeat buyer (6 dates) -> Verde
  mkRow(rucFlota, 'Transportes Alfa S.A.C.', '2026-06-01', 'F01-1', 'SILVANA AGUILAR', 'UREA A GRANEL NORBLUE', 1000, 3500),
  mkRow(rucFlota, 'Transportes Alfa S.A.C.', '2026-07-01', 'F01-2', 'SILVANA AGUILAR', 'UREA A GRANEL NORBLUE', 1000, 3500),
  mkRow(rucFlota, 'Transportes Alfa S.A.C.', '2026-08-01', 'F01-3', 'SILVANA AGUILAR', 'UREA A GRANEL NORBLUE', 1000, 3500),
  mkRow(rucFlota, 'Transportes Alfa S.A.C.', '2026-09-01', 'F01-4', 'SILVANA AGUILAR', 'UREA A GRANEL NORBLUE', 1000, 3500),
  mkRow(rucFlota, 'Transportes Alfa S.A.C.', '2026-10-01', 'F01-5', 'SILVANA AGUILAR', 'UREA A GRANEL NORBLUE', 1000, 3500),
  mkRow(rucFlota, 'Transportes Alfa S.A.C.', '2026-11-25', 'F01-6', 'SILVANA AGUILAR', 'UREA A GRANEL NORBLUE', 1200, 4200),
  // Distribuidora: 1 purchase long ago + name variant + duplicate row for cleaner test
  mkRow(rucDist, 'DISTRIBUIDORA BETA  ', '2026-02-10', 'F01-7', 'VICTOR CHAVEZ', 'BALDE X 5 GL STORM - ROJO 50/50', 10, 1500, 'S/'),
  mkRow(rucDist, 'DISTRIBUIDORA BETA  ', '2026-02-10', 'F01-7', 'VICTOR CHAVEZ', 'BALDE X 5 GL STORM - ROJO 50/50', 10, 1500, 'S/'),
  // Grifo: active buyer but has 15d mora -> Naranja
  mkRow(rucGrifo, 'Grifo Gamma', '2026-10-15', 'F01-8', 'SILVANA AGUILAR', 'UREA A GRANEL NORBLUE', 500, 1800),
  mkRow(rucGrifo, 'Grifo Gamma', '2026-11-20', 'F01-9', 'SILVANA AGUILAR', 'UREA A GRANEL NORBLUE', 500, 1800),
  // Taller: in Base Negativa -> Rojo
  mkRow(rucTaller, 'Taller Delta', '2026-11-18', 'F01-10', 'VICTOR CHAVEZ', 'BALDE X 5 GL STORM - ROJO 50/50', 5, 750)
];

// 1. Test Cleaner Diagnose & Clean
const diag = N.cleaner.diagnose(st);
assert.equal(diag.exactDuplicates, 1, 'Should detect 1 exact duplicate row');
assert.equal(diag.missingSectorSync, 1, 'Should detect 1 profile missing sector sync');
assert.equal(diag.unclassifiedClients, 1, 'Should detect 1 unclassified client');
assert.ok(diag.whitespaceText >= 2, 'Should detect whitespace/currency alias issues');

const cleaned = N.cleaner.clean(st);
assert.equal(cleaned.summary.removedDuplicates, 1);
assert.equal(cleaned.summary.syncedSectors, 1);
assert.equal(cleaned.next.rows.length, st.rows.length - 1);
assert.equal(cleaned.next.profiles[rucDist].sector, 'DISTRIBUIDOR');
assert.equal(cleaned.next.rows.find(r => r.invoice === 'F01-7').currency, 'PEN');
assert.equal(cleaned.next.cleanLog.length, 1);

const exportMat = N.cleaner.exportCleanedSalesMatrix(cleaned.next.rows);
assert.equal(exportMat[0].length, 11, 'Export matrix must match ventas_historicas.xlsx 11-column schema');
assert.equal(exportMat[0][0], 'Cliente');
assert.equal(exportMat[0][9], 'Total factura S/ (una vez)');

// Apply cleaned state for commercial analytics checks
N.store.replace(cleaned.next);
const m = N.model.build(N.store.get().rows);
const f = { year: '2026', currency: 'PEN', compare: true };
const s = N.model.selection(m, f);
const cs = N.analytics.customers(m, f, s);
const ctx = { m, f, s, cs, c: 'PEN' };

// 2. Test Traffic Light (Semaforización)
const tl = N.commercial.trafficLight(m, f, s, 'PEN');
assert.equal(tl.find(x => x.id === rucFlota).light, 'Verde', 'Frequent healthy client should be Verde');
assert.equal(tl.find(x => x.id === rucGrifo).light, 'Naranja', 'Client with 15d mora should be Naranja');
assert.equal(tl.find(x => x.id === rucTaller).light, 'Rojo', 'Client in Base Negativa should be Rojo');
assert.equal(tl.find(x => x.id === rucDist).light, 'Amarillo', 'One-time client without mora should be Amarillo');
assert.equal(tl.find(x => x.id === rucSinClas).light, 'Gris', 'Client without purchases should be Gris');

// 3. Test Client Types & Sector Placement
const ct = N.commercial.clientTypes(m, f, s, 'PEN');
assert.ok(ct.byClassification.some(x => x.label === 'FLOTA' && x.revenue === 21700));
assert.ok(ct.byLifecycle.some(x => x.label === 'Frecuente / VIP' && x.totalClients === 1));

const sp = N.commercial.sectorPlacement(m, f, s, 'PEN');
assert.equal(sp.summary[0].sector, 'FLOTA');
assert.equal(sp.summary[0].liters, 6200);
assert.ok(sp.familyMatrix.some(r => r.sector === 'DISTRIBUIDOR' && r.counts.Refrigerante === 1));

// 4. Test Repurchase Analytics
const rp = N.commercial.repurchase(m, f, s, 'PEN');
assert.equal(rp.kpis.buyers, 4);
assert.equal(rp.kpis.repeatBuyers, 2);
assert.equal(rp.kpis.repurchaseRate, 50);
assert.ok(rp.kpis.repeatRevenue > 0);
assert.ok(rp.monthly.length >= 6);

// 5. Render EVERY registered widget across all pages (including all new v4 widgets)
const widgetIds = Object.keys(N.widgets);
assert.ok(widgetIds.length >= 65, `Expected >=65 widgets, got ${widgetIds.length}`);
for (const w of Object.values(N.widgets)) {
  for (const type of w.types.length ? w.types : ['']) {
    const html = w.render(ctx, { type });
    assert.equal(typeof html, 'string', `Widget ${w.id} did not return HTML string`);
    assert.ok(html.length > 0, `Widget ${w.id} returned empty string`);
  }
}

console.log(`OK v4.0: limpiador de datos, tipo de cliente, colocación por sector, recompra, semaforización integral y ${widgetIds.length} widgets renderizados sin errores.`);
