// Construit web/bank/makkah.json et web/bank/madinah.json.
//   node scripts/build-bank.js           lieux documentés + OpenStreetMap (internet requis)
//   node scripts/build-bank.js --seed    lieux documentés seulement (sans internet)
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { overpassQuery, toRecord, CATEGORIES } from '../web/lib.js';
import { PLACES, CONSULTED } from '../web/data.js';

const SEED = process.argv.includes('--seed');
const CITIES = { makkah: [21.42250, 39.82611], madinah: [24.46833, 39.61083] };
const RADIUS = Number(process.env.RADIUS || 8000);
const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const LIC = 'Données OpenStreetMap © contributeurs, ODbL ; lieux documentés : sources citées';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function landmarks(city) {
  return PLACES.filter((p) => p.city === city).map((p) => ({
    id: 'lm-' + p.id, cat: 'landmarks', sub: p.kind,
    name: { ar: p.text.ar.name, fr: p.text.fr.name, en: p.text.en.name },
    desc: { ar: p.text.ar.desc, fr: p.text.fr.desc, en: p.text.en.desc },
    ...(p.coord ? { lat: p.coord[0], lon: p.coord[1] } : {}), ...(p.within ? { within: p.within } : {}),
    src: 'curated', source: p.source, consulted: CONSULTED, verified: !!p.coord
  }));
}

const FETCH_CATS = (process.env.CATS || 'mosques,hotels,restaurants,medical,pharmacy,transport,toilets,water').split(',');
const MIRRORS2 = [...MIRRORS, 'https://overpass.openstreetmap.fr/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const CACHE = new URL('../.bank-cache/', import.meta.url);

// Une requête, avec plusieurs serveurs et des délais progressifs. Renvoie null si tout échoue (jamais d'exception).
async function ask(cat, c, radius, rounds) {
  const body = new URLSearchParams({ data: overpassQuery(cat, c, radius, 30000, 120) });
  for (let round = 0; round < rounds; round++) {
    for (const url of MIRRORS2) {
      try {
        const res = await fetch(url, { method: 'POST', body, headers: { 'user-agent': 'rafiq-al-haramain-bank-builder/3.0' }, signal: AbortSignal.timeout(150000) });
        if (!res.ok) { console.log('  ', new URL(url).host, 'HTTP', res.status); continue; }
        const json = await res.json();
        if (json.remark && /timed out|out of memory|runtime error/i.test(json.remark)) { console.log('  ', new URL(url).host, json.remark.slice(0, 60)); continue; }
        return json.elements || [];
      } catch (e) { console.log('  ', new URL(url).host, e.message); }
    }
    await wait(8000 * (round + 1));
  }
  return null;
}
// Requête complète ; en cas d'échec, découpage en 4 zones plus petites.
async function part(cat, c) {
  const whole = await ask(cat, c, RADIUS, 3);
  if (whole) return { elements: whole, mode: 'complet' };
  console.log('  découpage en 4 zones :', cat);
  const d = RADIUS / 2 / 111320, dl = d / Math.cos(c[0] * Math.PI / 180), out = []; let ok = 0;
  for (const [sy, sx] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const r = await ask(cat, [c[0] + sy * d, c[1] + sx * dl], Math.round(RADIUS * 0.72), 3);
    if (r) { ok++; out.push(...r); }
  }
  return ok ? { elements: out, mode: ok === 4 ? 'zones' : `partiel ${ok}/4` } : null;
}
async function cached(city, cat) { try { return JSON.parse(await readFile(new URL(`${city}-${cat}.json`, CACHE))); } catch { return null; } }

await mkdir(new URL('../web/bank/', import.meta.url), { recursive: true });
await mkdir(CACHE, { recursive: true });
const report = { at: new Date().toISOString(), cities: {} };
for (const [city, c] of Object.entries(CITIES)) {
  const places = landmarks(city), seen = new Set(), rep = report.cities[city] = { ok: {}, missing: [] };
  if (!SEED) for (const cat of FETCH_CATS) {
    let got = await cached(city, cat);
    if (!got) {
      const r = await part(cat, c);
      if (r) { got = r; await writeFile(new URL(`${city}-${cat}.json`, CACHE), JSON.stringify(r)); }
    } else console.log(city, cat, 'déjà téléchargé');
    if (!got) { rep.missing.push(cat); console.log(city, cat, 'MANQUANT'); continue; }
    let n = 0;
    for (const e of got.elements) { const r = toRecord(e); if (r && !seen.has(r.id)) { seen.add(r.id); places.push(r); n++; } }
    rep.ok[cat] = { lieux: n, mode: got.mode }; console.log(city, cat, n, got.mode);
    // sauvegarde immédiate de ce qui est déjà récupéré
    await writeFile(new URL(`../web/bank/${city}.json`, import.meta.url), JSON.stringify({ at: Date.now(), center: c, radius: RADIUS, license: LIC, places }));
    await wait(1500);
  }
  // doublons de position + nom identiques (même lieu saisi deux fois)
  const keys = new Set(); const uniq = places.filter((p) => { if (p.lat == null || !p.name) return true; const k = `${p.cat}|${p.lat.toFixed(4)}|${p.lon.toFixed(4)}|${p.name.ar || p.name.x || p.name.fr || ''}`; if (keys.has(k)) return false; keys.add(k); return true; });
  rep.total = uniq.length; rep.gps = uniq.filter((p) => p.lat != null).length;
  const out = { at: Date.now(), center: c, radius: SEED ? 0 : RADIUS, license: SEED ? 'Sources citées sur chaque fiche' : LIC, places: uniq };
  await writeFile(new URL(`../web/bank/${city}.json`, import.meta.url), JSON.stringify(out));
  console.log(city, uniq.length, 'lieux');
}
await writeFile(new URL('../bank-build.json', import.meta.url), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
// Ne jamais bloquer la compilation : les catégories manquantes sont indiquées dans le rapport.
process.exit(0);
