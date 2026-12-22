// Fuente alternativa: el Excel oficial del Geoportal de Gasolineras (mismo Ministerio, mismos datos).
// No trae IDEESS ni los códigos de municipio, así que se recuperan emparejando cada fila con la última
// lista guardada (posición + dirección + rótulo). Las estaciones nuevas reciben un id "g…" estable.
import crypto from 'node:crypto';

const XLS = 'https://geoportalgasolineras.es/resources/files/preciosEESS_es.xls';
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const n = v => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
const km = (a, b) => { const r = Math.PI / 180, x = (a.lon - b.lon) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (a.lat - b.lat) * r; return 6371 * Math.hypot(x, y); };

// cabecera normalizada → clave de combustible
const FUEL = {
  'precio gasolina 95 e5': 'g95', 'precio gasoleo a': 'ga', 'precio gasoleo a habitual': 'ga', 'precio gasolina 98 e5': 'g98', 'precio gasoleo premium': 'gap',
  'precio gasolina 95 e10': 'g95e10', 'precio gasolina 95 e5 premium': 'g95p', 'precio gasolina 98 e10': 'g98e10', 'precio gasoleo b': 'gb',
  'precio gases licuados del petroleo': 'glp', 'precio gas natural comprimido': 'gnc', 'precio gas natural licuado': 'gnl', 'precio hidrogeno': 'h2',
  'precio adblue': 'adblue', 'precio diesel renovable': 'dr', 'precio gasolina renovable': 'gr'
};

export async function descargarXls() {
  const r = await fetch(XLS, { signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error('Geoportal HTTP ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}

export async function leerXls(buf, actuales, antiguas = []) {
  // las antiguas son gasolineras que en su día tuvieron precio y dejaron de comunicarlo: sirven para recuperar su id
  const ids = new Set(actuales.map(e => e.id));
  const previas = [...actuales, ...antiguas.filter(e => !ids.has(e.id))];
  const { default: XLSX } = await import('xlsx');
  const wb = XLSX.read(buf, { type: 'buffer' });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
  const hi = rows.findIndex(r => r.some(c => norm(c) === 'municipio') && r.some(c => norm(c) === 'latitud'));
  if (hi < 0) throw new Error('Cabecera no reconocida: ' + JSON.stringify(rows.slice(0, 5)).slice(0, 600));
  const H = rows[hi].map(norm);
  console.log('  Antes de la cabecera:', JSON.stringify(rows.slice(0, hi)).slice(0, 300));
  console.log('  Columnas:', H.join(' | '));
  const col = (...names) => H.findIndex(h => names.includes(h));
  const C = { prov: col('provincia'), mun: col('municipio'), loc: col('localidad'), cp: col('codigo postal', 'c p', 'cp'), d: col('direccion'), m: col('margen'), lon: H.findIndex(h => h.startsWith('longitud')), lat: col('latitud'), r: col('rotulo'), v: col('tipo venta'), h: col('horario'), toma: col('toma de datos') };
  for (const k of ['prov', 'mun', 'd', 'lon', 'lat', 'r', 'v', 'h']) if (C[k] < 0) throw new Error('Falta la columna ' + k);
  const F = H.map((h, i) => [FUEL[h], i]).filter(x => x[0]);
  if (!F.some(x => x[0] === 'g95') || !F.some(x => x[0] === 'ga')) throw new Error('Faltan las columnas de precios');
  const S = (r, i) => i < 0 ? '' : String(r[i] ?? '').trim();
  const out = [];
  for (const r of rows.slice(hi + 1)) {
    const lat = n(r[C.lat]), lon = n(r[C.lon]); if (!lat || !lon) continue;
    const p = {}; for (const [k, i] of F) { const v = n(r[i]); if (v && v > 0) p[k] = Math.round(v * 1000) / 1000; }
    if (!Object.keys(p).length) continue;
    out.push({ prov: S(r, C.prov), r: S(r, C.r), d: S(r, C.d), cp: S(r, C.cp).padStart(5, '0'), loc: S(r, C.loc), mun: S(r, C.mun), lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5, h: S(r, C.h), m: S(r, C.m), v: S(r, C.v), p });
  }

  // códigos de municipio y provincia, a partir de la lista anterior
  const idm = new Map(), grid = new Map(), cell = (a, b) => `${Math.floor(a * 50)}|${Math.floor(b * 50)}`;
  for (const e of previas) { idm.set(`${e.idp}|${norm(e.mun)}`, e); const c = cell(e.lat, e.lon); (grid.get(c) || grid.set(c, []).get(c)).push(e); }
  // candidatos a menos de 300 m, de mejor a peor; cada estación anterior solo se usa una vez
  const pares = [];
  out.forEach((e, i) => {
    const a = Math.floor(e.lat * 50), b = Math.floor(e.lon * 50);
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (const q of grid.get(`${a + x}|${b + y}`) || []) {
      const d = km(e, q), dir = norm(e.d) === norm(q.d); if (d > 0.3 && !(dir && d < 3)) continue;
      pares.push([(dir ? 4 : 0) + (norm(e.r) === norm(q.r) ? 2 : 0) + (e.m && e.m === q.m ? 1 : 0) - Math.min(d, 1), i, q]);
    }
  });
  pares.sort((a, b) => b[0] - a[0]);
  const de = new Map(), usada = new Set();
  for (const [s, i, q] of pares) { if (s < -0.15) continue; if (de.has(i) || usada.has(q.id)) continue; de.set(i, q); usada.add(q.id); }
  let nuevas = 0, sinMun = 0; const res = [];
  out.forEach((e, i) => {
    const q = de.get(i); let { prov, ...x } = e;
    if (q) { res.push({ id: q.id, ...x, mun: q.mun, loc: q.loc || x.loc, idm: q.idm, idp: q.idp, ccaa: q.ccaa }); return; }
    const m = idm.get(`${x.cp.slice(0, 2)}|${norm(x.mun)}`); if (!m) { sinMun++; return; }
    nuevas++;
    res.push({ id: 'g' + crypto.createHash('sha1').update(`${x.lat}|${x.lon}|${norm(x.d)}`).digest('hex').slice(0, 8), ...x, mun: m.mun, idm: m.idm, idp: m.idp, ccaa: m.ccaa });
  });
  console.log(`  Geoportal: ${out.length} filas · ${de.size} emparejadas · ${nuevas} nuevas · ${sinMun} sin municipio conocido (omitidas)`);
  if (sinMun) console.log('  Omitidas:', JSON.stringify([...new Set(out.filter((e, i) => !de.has(i) && !idm.get(`${e.cp.slice(0, 2)}|${norm(e.mun)}`)).map(e => `${e.cp} ${e.mun}`))]));
  if (de.size < actuales.length * 0.9) throw new Error('Se han emparejado muy pocas gasolineras; no se guarda nada');
  // fecha de generación del archivo, p. ej. "22/12/2026 21:00"
  const fm = JSON.stringify(rows.slice(0, hi)).match(/(\d{2}\/\d{2}\/\d{4}) (\d{1,2}:\d{2})/);
  // mismo orden de campos que compact()
  const lista = res.map(e => ({ id: e.id, r: e.r, d: e.d, cp: e.cp, loc: e.loc, mun: e.mun, idm: e.idm, idp: e.idp, ccaa: e.ccaa, lat: e.lat, lon: e.lon, h: e.h, m: e.m, v: e.v, p: e.p }));
  return { lista, fecha: fm ? `${fm[1]} ${fm[2]}:00` : null };
}
