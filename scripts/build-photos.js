// Ajoute à la banque les photos Wikimedia Commons à licence libre (CC0, CC BY, CC BY-SA, domaine public).
// Chaque photo est copiée dans web/photos/ (donc dans l'APK) avec son auteur et sa licence.
//   node scripts/build-photos.js   (internet requis ; à lancer après build-bank.js)
import { createHash } from 'node:crypto';
import { PLACES } from '../data.js';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { FREE_LICENSE, commonsFile } from '../web/lib.js';

const UA = { 'user-agent': 'rafiq-al-haramain-photo-builder/2.0 (offline pilgrim guide)' };
const API = 'https://commons.wikimedia.org/w/api.php';
const WD = 'https://www.wikidata.org/w/api.php';
const strip = (h) => String(h || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const j = async (url) => {
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(60000) }); if (r.ok) return await r.json(); console.log('HTTP', r.status); } catch (e) { console.log(e.message); }
    await new Promise((ok) => setTimeout(ok, 3000 * (i + 1)));
  }
  console.log('requête abandonnée :', url.slice(0, 90)); return {};   // jamais bloquant
};

async function wikidataImages(ids) {           // Q-id -> "File:..." (propriété P18)
  const out = {};
  for (const ch of chunk(ids, 50)) {
    const d = await j(`${WD}?action=wbgetentities&format=json&props=claims&ids=${ch.join('|')}`);
    for (const [q, e] of Object.entries(d.entities || {})) {
      const v = e.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
      if (v) out[q] = 'File:' + v;
    }
  }
  return out;
}
async function wikipediaImages(titles) {       // titre d'article en -> "File:..."
  const out = {};
  for (const ch of chunk(titles, 40)) {
    const d = await j(`https://en.wikipedia.org/w/api.php?action=query&format=json&prop=pageimages&piprop=name&titles=${encodeURIComponent(ch.join('|'))}`);
    for (const pg of Object.values(d.query?.pages || {})) if (pg.pageimage) out[pg.title.replace(/ /g, '_')] = 'File:' + pg.pageimage;
  }
  return out;
}
async function fileInfo(files) {               // "File:..." -> {url, license, artist, page}
  const out = {};
  for (const ch of chunk(files, 40)) {
    const d = await j(`${API}?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=520&titles=${encodeURIComponent(ch.join('|'))}`);
    for (const pg of Object.values(d.query?.pages || {})) {
      const ii = pg.imageinfo?.[0]; if (!ii) continue;
      const m = ii.extmetadata || {};
      out[pg.title] = { url: ii.thumburl || ii.url, license: strip(m.LicenseShortName?.value), artist: strip(m.Artist?.value) || 'Auteur inconnu', page: ii.descriptionurl };
    }
  }
  return out;
}

const cities = ['makkah', 'madinah'];
const banks = {};
for (const c of cities) banks[c] = JSON.parse(await readFile(new URL(`../web/bank/${c}.json`, import.meta.url), 'utf8'));
const all = cities.flatMap((c) => banks[c].places);

const wdIds = [...new Set(all.filter((p) => p.wd).map((p) => p.wd))];
const wikiTitle = (p) => /wikipedia\.org\/wiki\//.test(p.source?.url || '') ? decodeURIComponent(p.source.url.split('/wiki/')[1]) : null;
const wpTitles = [...new Set([...all.filter((p) => p.src === 'curated'), ...PLACES].map(wikiTitle).filter(Boolean))];
const byWd = wdIds.length ? await wikidataImages(wdIds) : {};
const byWp = wpTitles.length ? await wikipediaImages(wpTitles) : {};
const fileOf = (p) => commonsFile(p.commons) || byWd[p.wd] || (p.src === 'curated' && byWp[decodeURIComponent((p.source?.url || '').split('/wiki/')[1] || '')]) || null;

const curatedFileOf = (p) => { const title = wikiTitle(p); return title ? byWp[title] || null : null; };
const files = [...new Set([...all.map(fileOf), ...PLACES.map(curatedFileOf)].filter(Boolean))];
const info = await fileInfo(files);
await mkdir(new URL('../web/photos/', import.meta.url), { recursive: true });
let kept = 0, refused = 0;
const done = {};
for (const p of all) {
  const f = fileOf(p); if (!f) continue;
  const i = info[f];
  if (!i || !FREE_LICENSE.test(i.license)) { refused++; continue; }
  const name = 'p' + createHash('sha1').update(f).digest('hex').slice(0, 20) + '.jpg';
  if (!done[f]) {
    try {
      const r = await fetch(i.url, { headers: UA, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      await writeFile(new URL(`../web/photos/${name}`, import.meta.url), Buffer.from(await r.arrayBuffer()));
      done[f] = name; await new Promise((r2) => setTimeout(r2, 300));
    } catch (e) { console.log('photo ignorée', f, e.message); continue; }
  }
  p.photo = 'photos/' + done[f]; p.credit = { artist: i.artist, license: i.license, page: i.page }; kept++;
}

// Photos de remplacement par catégorie et par ville : une photo illustrative réutilisable
// lorsque Commons/Wikidata ne fournit pas de photo propre au lieu. Maximum 1 photo par catégorie/ville.
const categoryTerms = {
  landmarks: 'Mecca Medina holy sites architecture',
  mosques: 'mosque architecture',
  hotels: 'hotel building',
  restaurants: 'restaurant dining',
  medical: 'hospital building',
  pharmacy: 'pharmacy building',
  transport: 'public transport station',
  toilets: 'public restroom facility',
  water: 'drinking water fountain'
};
async function commonsSearch(query) {
  const params = new URLSearchParams({
    action: 'query', format: 'json', list: 'search',
    srnamespace: '6', srlimit: '8', srsearch: query
  });
  const d = await j(`${API}?${params}`);
  return (d.query?.search || []).map(x => x.title).filter(Boolean);
}
async function downloadLicensed(file, meta) {
  if (!meta || !FREE_LICENSE.test(meta.license)) return null;
  const name = 'p' + createHash('sha1').update(file).digest('hex').slice(0, 20) + '.jpg';
  try {
    const r = await fetch(meta.url, { headers: UA, signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    await writeFile(new URL(`../web/photos/${name}`, import.meta.url), Buffer.from(await r.arrayBuffer()));
    return { name, credit: { artist: meta.artist, license: meta.license, page: meta.page } };
  } catch (e) { console.log('photo illustrative ignorée', file, e.message); return null; }
}
let illustrative = 0;
for (const city of cities) {
  const missingByCat = [...new Set(banks[city].places.filter(p => !p.photo).map(p => p.cat))];
  for (const cat of missingByCat) {
    const term = categoryTerms[cat];
    if (!term) continue;
    const query = `filetype:bitmap ${term} ${city === 'makkah' ? 'Mecca Saudi Arabia' : 'Medina Saudi Arabia'}`;
    const candidates = await commonsSearch(query);
    if (!candidates.length) continue;
    const metas = await fileInfo(candidates);
    let selected = null;
    for (const file of candidates) {
      const downloaded = await downloadLicensed(file, metas[file]);
      if (downloaded) { selected = { file, ...downloaded }; break; }
    }
    if (!selected) continue;
    for (const p of banks[city].places) {
      if (p.cat === cat && !p.photo) {
        p.photo = 'photos/' + selected.name;
        p.photo_kind = 'illustrative';
        p.credit = selected.credit;
        illustrative++;
      }
    }
    console.log(city, cat, 'photo illustrative partagée');
  }
}
// Photos des fiches principales affichées dans l'écran « Lieux ».
const curatedPhotos = {};
for (const p of PLACES) {
  const f = curatedFileOf(p), i = f && info[f];
  if (!f || !i || !FREE_LICENSE.test(i.license)) continue;
  const name = 'p' + createHash('sha1').update(f).digest('hex').slice(0, 20) + '.jpg';
  if (!done[f]) {
    try {
      const r = await fetch(i.url, { headers: UA, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      await writeFile(new URL('../web/photos/' + name, import.meta.url), Buffer.from(await r.arrayBuffer()));
      done[f] = name;
    } catch (e) { console.log('photo du lieu ignorée', p.id, e.message); continue; }
  }
  curatedPhotos[p.id] = { path: 'photos/' + done[f], credit: i.artist, license: i.license, page: i.page };
}
await writeFile(new URL('../web/curated-photos.json', import.meta.url), JSON.stringify(curatedPhotos, null, 2));
console.log('photos des fiches principales : ' + Object.keys(curatedPhotos).length + '/' + PLACES.length);
console.log(`photos illustratives attribuées : ${illustrative}`);
for (const c of cities) await writeFile(new URL(`../web/bank/${c}.json`, import.meta.url), JSON.stringify(banks[c]));
console.log(`photos intégrées : ${kept} ; refusées (licence non libre ou absente) : ${refused}`);
