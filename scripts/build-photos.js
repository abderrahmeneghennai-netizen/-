// Photos libres (Wikimedia Commons / Wikipédia / Wikidata) pour les lieux de la banque, plusieurs par lieu.
//   node scripts/build-photos.js     (internet requis ; à lancer après build-bank.js)
// Règles : licence libre uniquement (CC0, CC BY, CC BY-SA, domaine public) ; auteur et licence conservés ;
// une même image (même fichier Commons OU même contenu) n'est jamais attribuée à deux lieux ;
// aucune photo générique : un lieu sans photo fiable reste « Photo indisponible ».
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, unlink, stat, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { FREE_LICENSE, commonsFile } from '../web/lib.js';
import { PLACES, CONSULTED } from '../web/data.js';
import { EXTRA, WP_FOR_CURATED, BOX, COVERS, COVER_SEARCH } from './landmarks-extra.js';

const UA = { 'user-agent': 'rafiq-al-haramain-photo-builder/3.0 (https://github.com/abderrahmeneghennai-netizen; offline pilgrim guide)' };
const MAX_PER_PLACE = Number(process.env.MAX_PHOTOS || 2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (h) => String(h || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const log = [];
const say = (...a) => { const s = a.join(' '); log.push(s); console.log(s); };

let last = 0;
async function get(url, binary = false) {
  for (let i = 0; i < 7; i++) {
    const wait = Math.max(0, last + 1000 - Date.now()); if (wait) await sleep(wait); last = Date.now();
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(90000) });
      if (r.ok) return binary ? Buffer.from(await r.arrayBuffer()) : await r.json();
      if (r.status === 404) return null;
      const ra = Number(r.headers.get('retry-after')) || 0;
      console.log('  HTTP', r.status, url.slice(0, 80)); await sleep(Math.max(ra * 1000, 4000 * (i + 1)));
    } catch (e) { console.log('  ', e.message); await sleep(4000 * (i + 1)); }
  }
  return null;
}
const WP = (l) => `https://${l}.wikipedia.org/w/api.php`;
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const WD = 'https://www.wikidata.org/w/api.php';
const q = (o) => new URLSearchParams({ format: 'json', ...o }).toString();

const inBox = (city, c) => c && BOX[city] && c[0] >= BOX[city].lat[0] && c[0] <= BOX[city].lat[1] && c[1] >= BOX[city].lon[0] && c[1] <= BOX[city].lon[1];
async function qidOf(lang, title) {
  const d = await get(`${WP(lang)}?${q({ action: 'query', prop: 'pageprops', ppprop: 'wikibase_item', redirects: 1, titles: title })}`);
  const pg = Object.values(d?.query?.pages || {})[0];
  return pg?.pageprops?.wikibase_item ? { qid: pg.pageprops.wikibase_item, title: pg.title } : null;
}
async function entities(ids) {
  const out = {};
  for (const ch of chunk(ids, 40)) {
    const d = await get(`${WD}?${q({ action: 'wbgetentities', ids: ch.join('|'), props: 'claims|sitelinks' })}`);
    for (const [id, e] of Object.entries(d?.entities || {})) {
      const c = e.claims || {}, v = (p) => c[p]?.[0]?.mainsnak?.datavalue?.value;
      const co = v('P625');
      out[id] = { coord: co ? [co.latitude, co.longitude] : null, cat: v('P373') || null, p18: v('P18') ? 'File:' + v('P18') : null,
        titles: { en: e.sitelinks?.enwiki?.title, ar: e.sitelinks?.arwiki?.title, fr: e.sitelinks?.frwiki?.title } };
    }
  }
  return out;
}
async function articleImages(lang, title) {
  const d = await get(`${WP(lang)}?${q({ action: 'query', prop: 'images', imlimit: 60, titles: title })}`);
  const pg = Object.values(d?.query?.pages || {})[0];
  return (pg?.images || []).map((x) => x.title).filter((t) => /\.jpe?g$/i.test(t));
}
async function extract(lang, title) {
  const d = await get(`${WP(lang)}?${q({ action: 'query', prop: 'extracts', exintro: 1, explaintext: 1, exsentences: 3, redirects: 1, titles: title })}`);
  const pg = Object.values(d?.query?.pages || {})[0];
  return strip(pg?.extract || '') || null;
}
async function categoryFiles(cat) {
  const d = await get(`${COMMONS}?${q({ action: 'query', list: 'categorymembers', cmtitle: 'Category:' + cat, cmtype: 'file', cmlimit: 300 })}`);
  return (d?.query?.categorymembers || []).map((x) => x.title).filter((t) => /\.jpe?g$/i.test(t));
}
async function searchFiles(query) {
  const d = await get(`${COMMONS}?${q({ action: 'query', list: 'search', srnamespace: 6, srlimit: 20, srsearch: query + ' filetype:bitmap' })}`);
  return (d?.query?.search || []).map((x) => x.title).filter((t) => /\.jpe?g$/i.test(t));
}
const info = {};
async function fileInfo(files) {
  const need = files.filter((f) => !(f in info));
  for (const ch of chunk(need, 20)) {
    const d = await get(`${COMMONS}?${q({ action: 'query', prop: 'imageinfo|categories', cllimit: 'max', iiprop: 'url|size|mime|extmetadata', iiurlwidth: 960, titles: ch.join('|') })}`);
    for (const f of ch) info[f] = null;
    for (const pg of Object.values(d?.query?.pages || {})) {
      const ii = pg.imageinfo?.[0]; if (!ii) continue;
      const m = ii.extmetadata || {};
      info[pg.title] = { url: ii.thumburl || ii.url, w: ii.width, h: ii.height, bytes: ii.size, mime: ii.mime, cats: (pg.categories || []).map((x) => x.title).join(' '), desc: strip(m.ImageDescription?.value) + ' ' + strip(m.ObjectName?.value), license: strip(m.LicenseShortName?.value), artist: strip(m.Artist?.value) || 'Auteur inconnu', page: ii.descriptionurl };
    }
  }
}
const BAD = /map|logo|flag|icon|diagram|plan[_ .]|coat|locator|stamp|poster|drawing|painting|calligraph|screenshot|schema|sketch|render|banknote|coin/i;
const BADCAT = /paint|miniature|manuscript|illustrat|drawing|\bmaps?\b|coin|numismat|diagram|engraving|lithograph|postage|banknote|calligraph|logo|flag of/i;
const BADDESC = /\b(coin|medal|dinar|riyal note|miniature|manuscript|illustration|painting)\b/i;
const KEY = /mecca|makkah|mekka|la mecque|medina|madinah|al-madinah|m[eé]dine|saudi|hejaz|hijaz|kaaba|ka'ba|hajj|umrah|arafa[th]?|muzdalifah|\bmina\b|zamzam|haram|masjid|mosque|مكة|المدينة|السعودية|الكعبة|الحرم|مسجد/i;
const good = (f, must) => {
  const i = info[f]; if (!(i && i.mime === 'image/jpeg' && i.w >= 700 && FREE_LICENSE.test(i.license) && !BAD.test(f))) return false;
  const text = `${f} ${i.cats} ${i.desc}`;
  if (BADCAT.test(i.cats) || BADDESC.test(f + ' ' + i.desc)) return false;
  if (!KEY.test(text)) return false;                       // doit se rattacher à La Mecque / Médine / aux lieux saints
  return !must || new RegExp(must, 'i').test(text);        // et, si demandé, au lieu précis
};

// ---- lecture de la banque
const cities = ['makkah', 'madinah'];
const banks = {};
for (const c of cities) banks[c] = JSON.parse(await readFile(new URL(`../web/bank/${c}.json`, import.meta.url), 'utf8'));
const byId = {};
for (const c of cities) for (const p of banks[c].places) byId[p.id] = p;

// ---- lieux principaux (fiches data.js + lieux demandés)
const targets = [
  ...PLACES.map((p) => ({ id: p.id, city: p.city, wp: WP_FOR_CURATED[p.id] || {}, cat: WP_FOR_CURATED[p.id]?.cat, search: WP_FOR_CURATED[p.id]?.search, files: WP_FOR_CURATED[p.id]?.files, must: WP_FOR_CURATED[p.id]?.must, extra: false })),
  ...EXTRA.map((e) => ({ ...e, extra: true }))
];
const ORDER = ['black-stone', 'maqam', 'safa-marwa', 'masaa', 'zamzam', 'hira', 'nour', 'thawr', 'jinn', 'taneem', 'mualla', 'jamarat', 'rahma', 'muzdalifah', 'mina', 'arafat', 'kaaba', 'haram',
  'green-dome', 'rawdah', 'quba', 'qiblatayn', 'ghamama', 'jumuah', 'uthman-well', 'seven-mosques', 'hejaz-station', 'uhud', 'baqi', 'nabawi'];
targets.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

const usedFile = new Map(), usedHash = new Map(), dhashes = [];
function dhash(path) {
  try {
    const px = execFileSync('convert', [path, '-colorspace', 'Gray', '-resize', '9x8!', '-depth', '8', 'gray:-']);
    let bits = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits.push(px[y * 9 + x] > px[y * 9 + x + 1] ? 1 : 0);
    return bits;
  } catch { return null; }
}
const ham = (a, b) => a.reduce((n, v, i) => n + (v !== b[i]), 0);
await mkdir(new URL('../web/photos/', import.meta.url), { recursive: true });
const report = { at: new Date().toISOString(), places: {}, unresolved: [], duplicatesRefused: [] };
let seq = 0;

async function saveFile(f, owner) {
  if (usedFile.has(f)) { report.duplicatesRefused.push(`${f} (déjà pour ${usedFile.get(f)}, refusé pour ${owner})`); return null; }
  const i = info[f]; const raw = await get(i.url, true); if (!raw) return null;
  const tmp = new URL(`../web/photos/tmp${seq++}.jpg`, import.meta.url);
  await writeFile(tmp, raw);
  try { execFileSync('convert', [tmp.pathname, '-auto-orient', '-resize', '880x880>', '-strip', '-interlace', 'Plane', '-quality', '72', tmp.pathname]); } catch { /* garde l'original */ }
  const bytes = await readFile(tmp), dh = dhash(tmp.pathname); await unlink(tmp);
  const h = createHash('sha1').update(bytes).digest('hex');
  if (usedHash.has(h)) { report.duplicatesRefused.push(`${f} : contenu identique à ${usedHash.get(h)} (refusé pour ${owner})`); return null; }
  // quasi-doublon : même prise de vue (empreinte visuelle très proche) dans le même lieu ou ailleurs
  if (dh) {
    const near = dhashes.find((x) => ham(x.bits, dh) <= (x.owner === owner ? 10 : 5));
    if (near) { report.duplicatesRefused.push(`${f} : quasi-doublon de ${near.file} (${near.owner}), refusé pour ${owner}`); return null; }
  }
  const name = 'p' + h.slice(0, 16) + '.jpg';
  await writeFile(new URL(`../web/photos/${name}`, import.meta.url), bytes);
  usedFile.set(f, owner); usedHash.set(h, f); if (dh) dhashes.push({ bits: dh, owner, file: f });
  return { path: 'photos/' + name, artist: i.artist, license: i.license, page: i.page, title: f, hash: h };
}

for (const t of targets) {
  const rep = report.places[t.id] = { city: t.city, resolved: null, qid: null, category: null, photos: 0 };
  // 1. élément Wikidata : titre candidat valide ET situé dans la zone de la ville (sinon rejeté)
  let ent = null, qid = null;
  for (const lang of ['en', 'ar', 'fr']) for (const title of t.wp[lang] || []) {
    const r = await qidOf(lang, title); if (!r) continue;
    const e = (await entities([r.qid]))[r.qid];
    if (e.coord && !inBox(t.city, e.coord)) { say(`REJET ${t.id} : ${lang}:${r.title} (${r.qid}) hors de la zone ${t.city}`); continue; }
    ent = e; qid = r.qid; rep.resolved = `${lang}:${r.title}`; break;
  }
  if (!ent && !(t.commonsSearch || []).length && !(t.cat || []).length) { report.unresolved.push(t.id); say(`NON RÉSOLU ${t.id}`); continue; }
  rep.qid = qid; rep.category = ent?.cat || null;
  // 2. enregistrement du lieu (nouveaux lieux : coordonnées, textes et source viennent de Wikidata/Wikipédia)
  let rec = byId['lm-' + t.id];
  if (t.extra && !rec && ent) {
    const desc = {};
    for (const l of ['ar', 'fr', 'en']) if (ent.titles[l]) { const x = await extract(l, ent.titles[l]); if (x) desc[l] = x; }
    rec = { id: 'lm-' + t.id, cat: 'landmarks', sub: t.kind, name: t.name, desc, src: 'curated',
      source: { name: 'Wikipédia / Wikidata (texte CC BY-SA 4.0)', url: `https://www.wikidata.org/wiki/${qid}` }, consulted: CONSULTED, verified: !!ent.coord };
    if (ent.coord) { rec.lat = +ent.coord[0].toFixed(6); rec.lon = +ent.coord[1].toFixed(6); }
    banks[t.city].places.push(rec); byId[rec.id] = rec;
  }
  if (!rec) { report.unresolved.push(t.id + ' (sans fiche)'); continue; }
  if (rec.lat == null && ent?.coord && inBox(t.city, ent.coord)) { rec.lat = +ent.coord[0].toFixed(6); rec.lon = +ent.coord[1].toFixed(6); rec.approx = true; rec.coordSource = `Wikidata ${qid}`; }
  // 3. candidats photo, par ordre de fiabilité éditoriale
  let cand = [...(t.files || [])];
  if (ent?.p18) cand.push(ent.p18);
  if (ent && !t.noArticle) for (const lang of ['en', 'ar', 'fr']) if (ent.titles[lang]) cand.push(...await articleImages(lang, ent.titles[lang]));
  cand = [...new Set(cand)];
  await fileInfo(cand);
  let pool = cand.filter((f) => good(f, t.must));
  const cats = [...new Set([ent?.cat, ...(t.cat || [])].filter(Boolean))];
  for (const cname of cats) if (pool.length < MAX_PER_PLACE * 2) {
    const cf = [...new Set(await categoryFiles(cname))].filter((f) => !cand.includes(f));
    await fileInfo(cf);
    const extra = cf.filter((f) => good(f, t.must)).filter((f) => info[f].w >= 1200 && info[f].w / info[f].h >= 1.15 && info[f].w / info[f].h <= 2.4).sort((a, b) => info[b].bytes - info[a].bytes);
    pool.push(...extra);
  }
  const searches = [...(t.commonsSearch || []), ...(t.search || [])];
  if (pool.length < 4 && searches.length) {
    for (const s of searches) { const sf = await searchFiles(s); await fileInfo(sf); pool.push(...sf.filter((f) => good(f, t.must))); }
  }
  pool = [...new Set(pool)];
  // 4. téléchargement
  const photos = [];
  for (const f of pool) { if (photos.length >= MAX_PER_PLACE) break; const ph = await saveFile(f, t.id); if (ph) photos.push(ph); await sleep(400); }
  if (photos.length) {
    rec.photos = photos.map(({ hash, ...r }) => r); rec.photo = photos[0].path;
    rec.credit = { artist: photos[0].artist, license: photos[0].license, page: photos[0].page };
  }
  rep.photos = photos.length; rep.files = photos.map((p) => p.title);
  say(`${t.id} : ${rep.resolved || 'recherche Commons'} ${qid || ''} catégorie=${rep.category || '-'} → ${photos.length} photo(s)`);
}

// ---- photos de couverture des villes : fichiers épinglés, sinon candidats à choisir (clairs, de jour, grande taille)
const mean = (path) => { try { return Number(execFileSync('convert', [path, '-colorspace', 'Gray', '-format', '%[fx:mean]', 'info:']).toString()); } catch { return 0.5; } };
for (const c of cities) {
  const pins = COVERS[c] || [];
  if (pins.length) {
    await fileInfo(pins);
    const pin = pins.find((f) => info[f] && info[f].mime === 'image/jpeg' && FREE_LICENSE.test(info[f].license));
    if (!pin) { say(`COUVERTURE ${c} : aucun fichier épinglé utilisable`); continue; }
    const raw = await get(info[pin].url, true); if (!raw) continue;
    const out = new URL(`../web/photos/cover-${c}.jpg`, import.meta.url);
    await writeFile(out, raw);
    try { execFileSync('convert', [out.pathname, '-auto-orient', '-resize', '960x960>', '-strip', '-interlace', 'Plane', '-quality', '74', out.pathname]); } catch { /* original */ }
    banks[c].cover = { path: `photos/cover-${c}.jpg`, artist: info[pin].artist, license: info[pin].license, page: info[pin].page, title: pin };
    say(`COUVERTURE ${c} : ${pin}`);
  } else {
    const cs = COVER_SEARCH[c]; let pool = [];
    for (const cat of cs.cats) pool.push(...await categoryFiles(cat));
    for (const qy of cs.queries) pool.push(...await searchFiles(qy));
    pool = [...new Set(pool)]; await fileInfo(pool);
    const ok = pool.filter((f) => good(f) && info[f].w >= 2000 && info[f].w / info[f].h >= 1.3 && info[f].w / info[f].h <= 2.2).sort((a, b) => info[b].bytes - info[a].bytes).slice(0, 24);
    const dir = new URL(`../cover-candidates/${c}/`, import.meta.url); await mkdir(dir, { recursive: true });
    let n = 0; const lines = [];
    for (const f of ok) {
      if (n >= 12) break;
      const raw = await get(info[f].url, true); if (!raw) continue;
      const out = new URL(`${String(n + 1).padStart(2, '0')}.jpg`, dir); await writeFile(out, raw);
      const m = mean(out.pathname); if (m < 0.38 || m > 0.82) { await unlink(out); continue; }   // ni trop sombre ni délavé
      lines.push(`${String(n + 1).padStart(2, '0')}\t${f}\t${info[f].w}x${info[f].h}\tluminosité ${m.toFixed(2)}\t${info[f].license}`); n++;
    }
    await writeFile(new URL('list.txt', dir), lines.join('\n') + '\n');
    say(`COUVERTURE ${c} : ${n} candidats proposés (aucun fichier épinglé)`); lines.forEach((l) => say('  ' + l));
  }
}

// ---- doublons : une fiche OpenStreetMap qui porte le même Wikidata qu'un lieu principal est fusionnée dans celui-ci
const lmQids = new Set(Object.values(report.places).map((r) => r.qid).filter(Boolean));
for (const c of cities) {
  const before = banks[c].places.length;
  banks[c].places = banks[c].places.filter((p) => !(p.src === 'osm' && p.wd && lmQids.has(p.wd)));
  if (before !== banks[c].places.length) say(`${c} : ${before - banks[c].places.length} fiche(s) OpenStreetMap fusionnée(s) avec un lieu principal (même Wikidata)`);
}
// ---- autres lieux (hôtels, etc.) : une photo seulement si OpenStreetMap la relie à Commons ou Wikidata
const others = cities.flatMap((c) => banks[c].places).filter((p) => !p.id.startsWith('lm-') && (p.commons || p.wd));
const wdEnt = await entities([...new Set(others.filter((p) => p.wd).map((p) => p.wd))]);
let otherKept = 0;
for (const p of others) {
  const f = commonsFile(p.commons) || wdEnt[p.wd]?.p18; if (!f) continue;
  await fileInfo([f]); if (!good(f)) continue;
  const ph = await saveFile(f, p.id); if (!ph) continue;
  const { hash, ...r } = ph; p.photos = [r]; p.photo = ph.path; p.credit = { artist: ph.artist, license: ph.license, page: ph.page }; otherKept++;
}

for (const c of cities) await writeFile(new URL(`../web/bank/${c}.json`, import.meta.url), JSON.stringify(banks[c]));

// ---- contrôles et rapport
const files = (await readdir(new URL('../web/photos/', import.meta.url))).filter((f) => /^p[0-9a-f]+\.jpg$/.test(f));
let bytes = 0; for (const f of files) bytes += (await stat(new URL(`../web/photos/${f}`, import.meta.url))).size;
const landmarks = cities.flatMap((c) => banks[c].places).filter((p) => p.id.startsWith('lm-'));
const withPhoto = landmarks.filter((p) => p.photo), without = landmarks.filter((p) => !p.photo).map((p) => p.id);
const all = cities.flatMap((c) => banks[c].places).filter((p) => p.photos);
const refs = all.flatMap((p) => p.photos.map((x) => x.path));
const missingFiles = refs.filter((r) => !files.includes(r.replace('photos/', '')));
const dupRefs = refs.length - new Set(refs).size;
const lines = [
  `RAPPORT PHOTOS ${report.at}`,
  `Lieux principaux : ${landmarks.length} ; avec photo : ${withPhoto.length} ; sans photo : ${without.length}`,
  `Photos uniques dans web/photos : ${files.length} (${(bytes / 1048576).toFixed(1)} Mo) ; références dans la banque : ${refs.length} ; références en double : ${dupRefs} ; fichiers manquants : ${missingFiles.length}`,
  `Photos d'autres lieux (liées par OpenStreetMap) : ${otherKept}`,
  `Doublons refusés pendant la construction : ${report.duplicatesRefused.length}`,
  '', 'Lieux sans photo : ' + (without.join(', ') || 'aucun'), 'Non résolus : ' + (report.unresolved.join(', ') || 'aucun'), '',
  ...Object.entries(report.places).map(([id, r]) => `${id}\t${r.photos} photo(s)\t${r.resolved || '-'}\t${r.qid || '-'}\tcatégorie ${r.category || '-'}`),
  '', 'Doublons refusés :', ...report.duplicatesRefused, '', 'Journal :', ...log];
await writeFile(new URL('../photo-report.txt', import.meta.url), lines.join('\n') + '\n');
await writeFile(new URL('../photo-report.json', import.meta.url), JSON.stringify({ ...report, landmarks: landmarks.length, withPhoto: withPhoto.length, without, uniquePhotos: files.length, dupRefs, missingFiles }, null, 1));
console.log(lines.slice(0, 8).join('\n'));
process.exit(0);
