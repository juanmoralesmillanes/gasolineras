#!/usr/bin/env node
// Descarga los precios de todas las gasolineras de España del servicio REST oficial del
// Ministerio para la Transición Ecológica (Geoportal de Hidrocarburos) y guarda una versión
// compacta en data/estaciones.json. Además añade el resumen del día (medias nacionales y por provincia) a data/historico.json.
// Uso: node scripts/descargar-precios.mjs [archivo-local.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compact, daySummary, saveHistory } from './medias.mjs';
import { descargarXls, leerXls } from './geoportal-xls.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// El Ministerio movió el servicio a energia.serviciosmin.gob.es en diciembre de 2026; el dominio antiguo (503) queda de respaldo.
const RUTA = '/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/';
const HOSTS = ['https://energia.serviciosmin.gob.es', 'https://sedeaplicaciones.minetur.gob.es'];

async function main() {
  let raw;
  if (process.argv[2]) raw = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  else {
    let last;
    for (let i = 0; i < 2; i++) {
      const url = HOSTS[i % HOSTS.length] + RUTA;
      try {
        const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(60000) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        raw = JSON.parse(await r.text()); break;
      } catch (e) { last = e; console.error(`  ${url} → ${e.message} ${e.cause?.code || ''}`); await new Promise(ok => setTimeout(ok, 5000)); }
    }

  }
  let out, fecha;
  if (raw) {
    if ((raw.ListaEESSPrecio || []).length < 5000) throw new Error(`Respuesta sospechosa: solo ${(raw.ListaEESSPrecio || []).length} estaciones`);
    out = compact(raw).filter(e => e.lat && e.lon);
    fecha = raw.Fecha; // "14/11/2026 8:34:56"
  } else {
    console.log('  El servicio REST no responde; se usa el Excel oficial del Geoportal.');
    const previas = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/estaciones.json'), 'utf8')).estaciones;
    out = await leerXls(await descargarXls(), previas);
    if (out.length < 5000) throw new Error(`Excel sospechoso: solo ${out.length} estaciones`);
    // el Excel se regenera cada hora: se usa la hora de la descarga (Madrid)
    const f = Object.fromEntries(new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    fecha = `${f.day}/${f.month}/${f.year} ${f.hour}:${f.minute}:${f.second}`;
  }
  fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
  // una gasolinera por línea: así git guarda solo las diferencias de cada día
  out.sort((a, b) => a.id.localeCompare(b.id));
  fs.writeFileSync(path.join(ROOT, 'data/estaciones.json'), `{"fecha":${JSON.stringify(fecha)},"estaciones":[\n${out.map(e => JSON.stringify(e)).join(',\n')}\n]}\n`);

  // histórico: medias nacionales y por provincia, y la más barata del día
  const [d, m, y] = fecha.split(' ')[0].split('/');
  const sum = daySummary(`${y}-${m}-${d}`, out);
  saveHistory(fs, path.join(ROOT, 'data/historico.json'), [sum]);
  const avg = sum;
  console.log(`✓ ${out.length} gasolineras · precios del ${fecha} · media G95 ${avg.g95} · diésel ${avg.ga}`);
}
main().catch(e => { console.error('✗ No se pudieron descargar los precios:', e.message); process.exit(1); });
