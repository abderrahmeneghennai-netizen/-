// Construit web/bank/makkah.json et web/bank/madinah.json.
//   node scripts/build-bank.js           lieux documentés + OpenStreetMap (internet requis)
//   node scripts/build-bank.js --seed    lieux documentés seulement (sans internet)
import { mkdir, writeFile } from 'node:fs/promises';
import { overpassQuery, toRecord, CATEGORIES } from '../web/lib.js';
import { PLACES, CONSULTED } from '../web/data.js';

const SEED = process.argv.includes('--seed');
const CITIES = { makkah: [21.42250, 39.82611], madinah: [24.46833, 39.61083] };
const RADIUS = Number(process.env.RADIUS || 8000);
const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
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

async function part(cat, c) {
  const body = new URLSearchParams({ data: overpassQuery(cat, c, RADIUS, 30000, 180) });
  for (let round = 0; round < 4; round++) {
    for (const url of MIRRORS) {
      try {
        const res = await fetch(url, { method: 'POST', body, headers: { 'user-agent': 'rafiq-al-haramain-bank-builder/2.0' }, signal: AbortSignal.timeout(200000) });
        if (!res.ok) { console.log('  ', url, 'HTTP', res.status); continue; }
        const json = await res.json();
        if (json.remark && /timed out|out of memory|runtime error/i.test(json.remark)) { console.log('  ', url, json.remark); continue; }
        return json.elements;
      } catch (e) { console.log('  ', url, e.message); }
    }
    await wait(5000 * (round + 1));
  }
  throw new Error('échec : ' + cat);
}

await mkdir(new URL('../web/bank/', import.meta.url), { recursive: true });
for (const [city, c] of Object.entries(CITIES)) {
  const places = landmarks(city), seen = new Set();
  if (!SEED) for (const cat of Object.keys(CATEGORIES)) {
    let n = 0;
    for (const e of await part(cat, c)) {
      const r = toRecord(e);
      if (r && !seen.has(r.id)) { seen.add(r.id); places.push(r); n++; }
    }
    console.log(city, cat, n); await wait(2000);
  }
  const out = { at: Date.now(), center: c, radius: SEED ? 0 : RADIUS, license: SEED ? 'Sources citées sur chaque fiche' : 'Données OpenStreetMap © contributeurs, ODbL ; lieux documentés : sources citées', places };
  await writeFile(new URL(`../web/bank/${city}.json`, import.meta.url), JSON.stringify(out));
  console.log(city, places.length, 'lieux');
}
