// Génère la banque embarquée : web/bank/makkah.json et web/bank/madinah.json.
// À lancer UNE fois sur un ordinateur connecté à Internet : node scripts/build-bank.js
// Puis : npm run apk -> l'APK contient la banque, l'utilisateur n'a rien à télécharger.
import { mkdir, writeFile } from 'node:fs/promises';
import { overpassQuery, compactElement, CATEGORIES } from '../web/lib.js';

const CITIES = { makkah: [21.42250, 39.82611], madinah: [24.46833, 39.61083] };
const RADIUS = Number(process.env.RADIUS || 8000);
const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function part(cat, c) {
  const body = new URLSearchParams({ data: overpassQuery(cat, c, RADIUS, 30000, 180) });
  for (let round = 0; round < 4; round++) {
    for (const url of MIRRORS) {
      try {
        const res = await fetch(url, { method: 'POST', body, headers: { 'user-agent': 'rafiq-al-haramain-bank-builder/1.0' }, signal: AbortSignal.timeout(200000) });
        if (!res.ok) { console.log('  ', url, 'HTTP', res.status); continue; }
        const json = await res.json();
        if (json.remark && /timed out|out of memory|runtime error/i.test(json.remark)) { console.log('  ', url, json.remark); continue; }
        return json.elements.map(compactElement);
      } catch (e) { console.log('  ', url, e.message); }
    }
    await wait(5000 * (round + 1));
  }
  console.warn('AVERTISSEMENT : catégorie indisponible, elle sera vide :', cat);
  return [];
}

await mkdir(new URL('../web/bank/', import.meta.url), { recursive: true });
for (const [city, c] of Object.entries(CITIES)) {
  const data = {};
  for (const cat of Object.keys(CATEGORIES)) {
    data[cat] = await part(cat, c);
    console.log(city, cat, data[cat].length);
    await wait(2000);
  }
  await writeFile(new URL(`../web/bank/${city}.json`, import.meta.url), JSON.stringify({ at: Date.now(), center: c, radius: RADIUS, source: 'OpenStreetMap contributors (ODbL)', data }));
  console.log('Banque sauvegardée :', city);
}
console.log('Banque écrite dans web/bank/. Lancez maintenant : npm run apk');
