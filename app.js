import { PLACES, MOSQUES, GUIDE, GUIDE_SOURCES, OFFICIAL, CONSULTED } from './data.js';
import { STR } from './i18n.js';
import { CATEGORIES, overpassQuery, parseElements, filterResults, distanceM, esc } from './lib.js';

const OVERPASS = 'https://overpass-api.de/api/interpreter';
const STYLE = 'https://tiles.openfreemap.org/styles/liberty';

const idb = (mode, fn) => new Promise((ok, ko) => {
  const r = indexedDB.open('rafiq', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onerror = () => ko(r.error);
  r.onsuccess = () => { const q = fn(r.result.transaction('kv', mode).objectStore('kv')); q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error); };
});
const packGet = (city) => idb('readonly', (o) => o.get('pack.' + city)).catch(() => null);
const packSet = (city, v) => idb('readwrite', (o) => o.put(v, 'pack.' + city));

const store = {
  get(k, d) { try { const v = localStorage.getItem('rafiq.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('rafiq.' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } }
};
const S = {
  lang: store.get('lang', 'ar'),
  theme: store.get('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  favs: store.get('favs', []), plan: store.get('plan', []), steps: store.get('steps', []),
  city: 'makkah', kind: '', q: '',
  around: { cat: 'water', radius: 1000, from: 'mosque', filters: {}, results: null, savedAt: null, center: null, error: '', loading: false },
  pack: { busy: '', info: null }, focus: null, editing: null
};

const t = (k) => STR[k]?.[S.lang] ?? k;
const $ = (s) => document.querySelector(s);
const view = $('#view');
const place = (id) => PLACES.find((p) => p.id === id);
let PLACE_PHOTOS = {};
fetch('curated-photos.json').then((r) => r.ok ? r.json() : {}).then((v) => {
  PLACE_PHOTOS = v || {};
  if (Object.keys(PLACE_PHOTOS).length && (tab === 'places' || tab === 'plan')) render();
}).catch(() => {});
const fmtDist = (m) => m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
const opt = (v, label, cur) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${label}</option>`;
const ext = (url, label, cls = 'btn') => `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${label}</a>`;
const routeUrl = (c) => `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=%3B${c[0]}%2C${c[1]}#map=16/${c[0]}/${c[1]}`;

function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.hidden = false;
  clearTimeout(toast.id); toast.id = setTimeout(() => (el.hidden = true), 2200);
}
async function share(text) {
  if (window.AndroidShare) return window.AndroidShare.share(text);
  try { if (navigator.share) return await navigator.share({ text }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast(t('copied')); } catch { prompt(t('share'), text); }
}

function placeCard(p) {
  const x = p.text[S.lang], fav = S.favs.includes(p.id);
  const d = p.coord && !p.within && p.coord !== MOSQUES[p.city] ? distanceM(MOSQUES[p.city], p.coord) : 0;
  const photo = PLACE_PHOTOS[p.id];
  const photoHtml = photo ? `<figure class="place-photo"><img src="${esc(photo.path)}" alt="${esc(x.name)}" loading="lazy"><figcaption>${esc(photo.credit)} · ${esc(photo.license)}</figcaption></figure>` : '';
  return `<article class="card" id="p-${p.id}">
    <div class="row"><h3>${esc(x.name)}</h3><button class="fav" data-act="fav" data-id="${p.id}" aria-pressed="${fav}" aria-label="${t('favorite')}">${fav ? '★' : '☆'}</button></div>
    <p class="meta">${t(p.city)} · ${t(p.kind)}${d > 100 ? ` · ${fmtDist(d)} ${t('straight')}` : ''}</p>
    ${photoHtml}
    <p>${esc(x.desc)}</p>
    ${!p.coord ? `<p class="warn">${t('noCoord')}</p>` : p.within ? `<p class="meta">${t('inside')}</p>` : ''}
    <div class="actions">
      <button class="btn gold" data-act="plan-add" data-id="${p.id}">${t('add')}</button>
      ${p.coord ? `<button class="btn" data-act="show" data-id="${p.id}">${t('showMap')}</button>${ext(routeUrl(p.coord), t('route'))}` : ''}
      <button class="btn" data-act="share" data-id="${p.id}">${t('share')}</button>
    </div>
    <p class="src">${t('source')} : ${ext(p.source.url, esc(p.source.name), 'link')}, ${t('consulted')} ${CONSULTED}</p>
  </article>`;
}

const views = {
  home() {
    return `<section class="hero"><img src="logo.svg" alt="" width="84" height="84"><h1>${t('app')}</h1><p>${t('slogan')}</p></section>
    <h2>${t('explore')}</h2>
    <div class="tiles">${Object.keys(CATEGORIES).map((c) => `<button class="tile" data-act="cat" data-id="${c}">${t(c)}</button>`).join('')}</div>
    <h2>${t('official')}</h2>
    <div class="list">${OFFICIAL.map((o) => ext(o.url, o[S.lang], 'card link-card')).join('')}</div>
    <p class="src">${t('privacy')}</p>`;
  },
  places() {
    return `<h2>${t('places')}</h2>
    <div class="seg">${['makkah', 'madinah'].map((c) => `<button data-act="city" data-id="${c}" aria-pressed="${S.city === c}">${t(c)}</button>`).join('')}</div>
    <div class="filters">
      <input id="q" type="search" placeholder="${t('search')}" value="${esc(S.q)}">
      <select id="kind">${opt('', t('all'), S.kind)}${['religious', 'historical', 'holy'].map((k) => opt(k, t(k), S.kind)).join('')}</select>
    </div><div class="list" id="list">${placeList()}</div>`;
  },
  around() {
    const a = S.around;
    return `<h2>${t('around')}</h2>
    <form id="around" class="filters">
      <label>${t('category')}<select name="cat">${Object.keys(CATEGORIES).map((c) => opt(c, t(c), a.cat)).join('')}</select></label>
      <label>${t('from')}<select name="from">${opt('mosque', t('mosque'), a.from)}${opt('me', t('me'), a.from)}</select></label>
      <label>${t('radius')}<select name="radius">${[500, 1000, 2000, 5000].map((r) => opt(r, fmtDist(r), a.radius)).join('')}</select></label>
      <div class="seg wide">${['makkah', 'madinah'].map((c) => `<button type="button" data-act="city" data-id="${c}" aria-pressed="${S.city === c}">${t(c)}</button>`).join('')}</div>
      <button class="btn gold wide" type="submit">${t('go')}</button>
    </form>
    <div class="card"><h3>${t('packTitle')}</h3><p class="meta">${t('packInfo')}</p>
      <button class="btn gold" type="button" data-act="pack" id="packbtn">${t('packBtn')} · ${t(S.city)}</button>
      <p class="meta" id="packmsg">${packMsg()}</p></div>
    <div id="results">${aroundResults()}</div>`;
  },
  map() {
    return `<h2>${t('map')} · ${t(S.city)}</h2>
    <div class="seg">${['makkah', 'madinah'].map((c) => `<button data-act="city" data-id="${c}" aria-pressed="${S.city === c}">${t(c)}</button>`).join('')}</div>
    <p class="warn" id="mapmsg" hidden>${t('mapOffline')}</p><div id="map"></div>`;
  },
  guide() {
    return `<h2>${t('guide')}</h2><p class="warn">${t('review')}</p>
    <ol class="list steps">${GUIDE.map((s, i) => {
      const x = s[S.lang], done = S.steps.includes(s.id);
      return `<li class="card${done ? ' is-done' : ''}"><h3><span class="num">${i + 1}</span> ${esc(x.name)}</h3><p>${esc(x.desc)}</p>
        ${(s.dua || []).map((d) => `<blockquote><p class="ar" lang="ar" dir="rtl">${d.ar}</p><cite>${esc(d.ref)}</cite></blockquote>`).join('')}
        <label class="check"><input type="checkbox" data-step="${s.id}"${done ? ' checked' : ''}> ${t('done')}</label></li>`;
    }).join('')}</ol>
    <button class="btn" data-act="reset">${t('reset')}</button>
    <p class="src">${t('source')} : ${GUIDE_SOURCES.map((s) => ext(s.url, s.name, 'link')).join(' · ')} (${CONSULTED})</p>`;
  },
  plan() {
    const items = [...S.plan].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '').localeCompare(b.time || ''));
    let prev = null, day = null;
    const rows = items.map((it) => {
      const p = place(it.place); if (!p) return '';
      const head = it.date !== day || prev === null ? `<h3 class="day">${it.date || t('noDate')}</h3>` : '';
      if (head) prev = null;
      const hop = prev?.coord && p.coord && prev.city === p.city && distanceM(prev.coord, p.coord) > 50
        ? `<p class="meta hop">↓ ${fmtDist(distanceM(prev.coord, p.coord))}</p>` : '';
      day = it.date; prev = p;
      return `${head}${hop}<article class="card"><h3>${esc(it.time || '')} ${esc(p.text[S.lang].name)}</h3>${it.note ? `<p>${esc(it.note)}</p>` : ''}
        <div class="actions"><button class="btn" data-act="plan-edit" data-id="${it.id}">${t('date')} / ${t('note')}</button><button class="btn" data-act="plan-del" data-id="${it.id}">${t('remove')}</button></div></article>`;
    }).join('');
    const favs = S.favs.map(place).filter(Boolean);
    return `<h2>${t('plan')}</h2>
    ${items.length ? `<div class="list">${rows}</div><button class="btn gold" data-act="plan-share">${t('share')}</button>` : `<p class="empty">${t('emptyPlan')}</p>`}
    <h2>${t('favorites')}</h2><div class="list">${favs.length ? favs.map(placeCard).join('') : `<p class="empty">${t('emptyFav')}</p>`}</div>`;
  }
};

function placeList() {
  const q = S.q.trim().toLowerCase();
  const list = PLACES.filter((p) => p.city === S.city && (!S.kind || p.kind === S.kind)
    && (!q || Object.values(p.text).some((x) => x.name.toLowerCase().includes(q))));
  return list.length ? list.map(placeCard).join('') : `<p class="empty">—</p>`;
}

function packMsg() {
  const k = S.pack;
  if (k.busy) return `${t('packBusy')} ${k.busy}`;
  if (k.error) return `${t(k.error === 'offline' ? 'packNeedNet' : 'packFail')} (${k.error}${k.info?.partial ? `, ${k.info.partial}/${Object.keys(CATEGORIES).length}` : ''})`;
  return k.info ? `${t('packDone')} ${new Date(k.info.at).toLocaleString(S.lang)}` : '';
}
const MIRRORS = [OVERPASS, 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchPackPart(cat, c) {
  const body = new URLSearchParams({ data: overpassQuery(cat, c, 5000, 5000, 90) });
  let why = 'net';
  for (let round = 0; round < 3; round++) {
    for (const url of MIRRORS) {
      try {
        const res = await fetch(url, { method: 'POST', body, signal: AbortSignal.timeout(100000) });
        if (!res.ok) { why = 'HTTP ' + res.status; continue; }
        const json = await res.json();
        if (json.remark && /timed out|out of memory|runtime error/i.test(json.remark)) { why = 'timeout'; continue; }
        return json.elements || [];
      } catch (e) { why = e.name === 'TimeoutError' ? 'timeout' : (navigator.onLine ? 'net' : 'offline'); }
    }
    await wait(2500 * (round + 1));
  }
  throw new Error(why);
}
async function downloadPack() {
  const k = S.pack;
  if (k.busy) return;
  const city = S.city, c = MOSQUES[city], cats = Object.keys(CATEGORIES);
  const old = await packGet(city);
  const rec = { at: Date.now(), center: c, data: { ...(old?.data || {}) }, complete: false };
  k.error = ''; k.info = null; k.busy = '…';
  const upd = () => { const m = $('#packmsg'); if (m) m.textContent = packMsg(); const b = $('#packbtn'); if (b) b.disabled = !!k.busy; };
  upd();
  let done = 0;
  try {
    if (!navigator.onLine) throw new Error('offline');
    for (const cat of cats) {
      k.busy = `${t(cat)} (${done}/${cats.length})`; upd();
      rec.data[cat] = await fetchPackPart(cat, c);
      done++;
      await packSet(city, rec);
    }
    rec.complete = true; await packSet(city, rec);
    k.info = { at: rec.at };
  } catch (e) {
    k.error = e.message || 'net'; k.done = done;
    if (done) { await packSet(city, rec); k.info = { at: rec.at, partial: done }; }
  }
  k.busy = ''; upd();
}
async function bankGet(city) {
  try { const r = await fetch(`bank/${city}.json`); return r.ok ? await r.json() : null; } catch { return null; }
}
async function fromPack(coord, a) {
  const pack = (await packGet(S.city)) || (await bankGet(S.city));
  if (!pack?.data?.[a.cat]) return null;
  const list = parseElements({ elements: pack.data[a.cat] }, coord, S.lang).filter((x) => x.distance <= a.radius);
  return { list, at: pack.at };
}

function aroundResults() {
  const a = S.around;
  if (a.loading) return `<p class="empty">${t('loading')}</p>`;
  const err = a.error ? `<p class="warn">${t(a.error)}</p>` : '';
  if (!a.results) return err;
  const f = a.filters, list = filterResults(a.results, f);
  const items = list.slice(0, 100).map((r) => `<article class="card">
    <h3>${esc(r.name || `${t('unnamed')} (${r.kind})`)}</h3>
    <p class="meta">${fmtDist(r.distance)} ${t(a.center.me ? 'straightMe' : 'straight')}${r.stars ? ` · ${'★'.repeat(r.stars)}` : ''}</p>
    <p><span class="badge ${r.price}">${t(r.price)}</span>${r.wheelchair === 'yes' ? ` <span class="badge">${t('wheelchair')}</span>` : ''}${r.wifi ? ` <span class="badge">${t('wifi')}</span>` : ''}</p>
    ${r.address ? `<p class="meta">${esc(r.address)}</p>` : ''}${r.hours ? `<p class="meta">${t('hours')} : <bdi>${esc(r.hours)}</bdi></p>` : ''}
    <div class="actions">${ext(routeUrl(r.coord), t('route'))}${r.website ? ext(r.website, t('website')) : ''}${r.phone ? `<a class="btn" href="tel:${esc(r.phone.replace(/[^+\d]/g, ''))}">${t('call')}</a>` : ''}${ext(`https://www.openstreetmap.org/${r.id}`, 'OSM')}</div>
  </article>`).join('');
  return `${err}<p class="warn">${t('osm')}${a.cat === 'lodging' ? ' ' + t('noRates') : ''}</p>
    ${a.savedAt ? `<p class="meta">${t(a.fromPack ? 'fromPack' : 'cached')} ${new Date(a.savedAt).toLocaleString(S.lang)}</p>` : ''}
    <div class="filters">
      <select data-f="sector" aria-label="${t('sector')}">${opt('', t('sector') + ' : ' + t('all'), f.sector || '')}${[...new Set(a.results.map((x) => x.sector).filter(Boolean))].sort().map((x) => opt(x, esc(x), f.sector)).join('')}</select>
      <input data-f="q" type="search" placeholder="${t('search')}" value="${esc(f.q || '')}">
      <select data-f="price" aria-label="${t('price')}">${opt('', t('price') + ' : ' + t('all'), f.price || '')}${['free', 'paid', 'conditional', 'unknown'].map((p) => opt(p, t(p), f.price)).join('')}</select>
      ${a.cat === 'lodging' ? `<select data-f="stars" aria-label="${t('stars')}">${opt('', t('stars') + ' : ' + t('all'), f.stars || '')}${[1, 2, 3, 4, 5].map((n) => opt(n, '★'.repeat(n), f.stars)).join('')}</select>` : ''}
      <label class="check"><input type="checkbox" data-f="wheelchair"${f.wheelchair ? ' checked' : ''}> ${t('wheelchair')}</label>
      <label class="check"><input type="checkbox" data-f="wifi"${f.wifi ? ' checked' : ''}> ${t('wifi')}</label>
    </div>
    <p class="meta" id="count">${list.length} ${t('results')}</p>
    <div class="list" id="found">${items || `<p class="empty">${t('none')}</p>`}</div>`;
}

const position = () => new Promise((ok, ko) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition((p) => ok([p.coords.latitude, p.coords.longitude]), ko, { enableHighAccuracy: true, timeout: 15000 })
  : ko(new Error('no geolocation')));

async function searchAround() {
  const a = S.around;
  const seq = (searchAround.seq = (searchAround.seq || 0) + 1);
  Object.assign(a, { loading: true, error: '', results: null, savedAt: null, fromPack: false, filters: {} });
  render();
  let coord = MOSQUES[S.city], me = false, key = null;
  try {
    const bank = await bankGet(S.city);
    if (bank?.data?.[a.cat]) {
      if (a.from === 'me') { try { coord = await position(); me = true; } catch { throw new Error('geoError'); } }
      if (seq !== searchAround.seq) return;
      a.center = { coord, me }; a.results = parseElements({ elements: bank.data[a.cat] }, coord, S.lang).filter((x) => x.distance <= a.radius);
      a.savedAt = bank.at; a.fromPack = true; a.loading = false;
      const box = $('#results'); if (box) box.innerHTML = aroundResults();
      return;
    }
    if (a.from === 'me') {
      try { coord = await position(); me = true; } catch { throw new Error('geoError'); }
    }
    if (!me) key = `cache.${a.cat}.${S.city}.${a.radius}`;
    const res = await fetch(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: overpassQuery(a.cat, coord, a.radius) }), signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error('netError');
    const json = await res.json();
    if (seq !== searchAround.seq) return;
    if (json.remark && !json.elements?.length) throw new Error('netError');
    if (key) store.set(key, { at: Date.now(), json });
    a.center = { coord, me };
    a.results = parseElements(json, coord, S.lang);
  } catch (e) {
    if (seq !== searchAround.seq) return;
    a.error = e.message === 'geoError' ? 'geoError' : 'netError';
    const c = key && store.get(key);
    const pk = e.message === 'geoError' ? null : await fromPack(coord, a);
    if (seq !== searchAround.seq) return;
    if (pk) { a.error = ''; a.center = { coord, me }; a.results = pk.list; a.savedAt = pk.at; a.fromPack = true; }
    else if (c) { a.center = { coord, me }; a.results = parseElements(c.json, coord, S.lang); a.savedAt = c.at; }
  }
  a.loading = false;
  const box = $('#results'); if (box) box.innerHTML = aroundResults();
}

let map = null;
function drawMap() {
  if (map) { map.remove(); map = null; }
  const msg = $('#mapmsg');
  if (!window.maplibregl) { msg.hidden = false; return; }
  const focus = S.focus && place(S.focus);
  const c = focus?.coord || MOSQUES[S.city];
  try {
    if (maplibregl.getRTLTextPluginStatus() === 'unavailable') maplibregl.setRTLTextPlugin('vendor/rtl-text.js', true);
    map = new maplibregl.Map({ container: 'map', style: STYLE, center: [c[1], c[0]], zoom: focus ? 15 : 12 });
  } catch { msg.hidden = false; return; }
  map.addControl(new maplibregl.NavigationControl());
  map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }));
  map.on('error', () => { if (!map?.isStyleLoaded()) msg.hidden = false; });
  for (const p of PLACES.filter((x) => x.city === S.city && x.coord && !x.within && x.id !== 'kaaba')) {
    const pop = new maplibregl.Popup().setHTML(`<strong>${esc(p.text[S.lang].name)}</strong>`);
    const marker = new maplibregl.Marker({ color: '#C99A3E' }).setLngLat([p.coord[1], p.coord[0]]).setPopup(pop).addTo(map);
    if (focus && (focus.within || focus.id) === (p.id)) marker.togglePopup();
  }
}

let tab = 'home';
function render() {
  document.documentElement.lang = S.lang;
  document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.dataset.theme = S.theme;
  document.title = t('app');
  $('#brand').textContent = t('app');
  $('#lang').value = S.lang;
  $('#lang').setAttribute('aria-label', t('lang'));
  $('#theme').setAttribute('aria-label', t('theme'));
  $('#theme').textContent = S.theme === 'dark' ? '☀' : '☾';
  $('#off').textContent = t('offline');
  $('#off').hidden = navigator.onLine;
  document.querySelectorAll('nav [data-tab]').forEach((b) => {
    b.querySelector('span').textContent = t(b.dataset.tab);
    b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
  });
  if (map) { map.remove(); map = null; }
  view.innerHTML = views[tab]();
  if (tab === 'map') drawMap();
}
function go(name) { tab = name; location.hash = name; render(); scrollTo(0, 0); }

function openEditor(item) {
  S.editing = item;
  const f = $('#editor form');
  f.date.value = item.date || ''; f.time.value = item.time || ''; f.note.value = item.note || '';
  $('#editor h3').textContent = place(item.place).text[S.lang].name;
  f.querySelectorAll('[data-t]').forEach((e) => (e.textContent = t(e.dataset.t)));
  $('#editor').showModal();
}

const actions = {
  city(id) { S.city = id; S.focus = null; S.around.results = null; S.around.error = ''; S.around.loading = false; searchAround.seq = (searchAround.seq || 0) + 1; render(); },
  fav(id) { S.favs = S.favs.includes(id) ? S.favs.filter((x) => x !== id) : [...S.favs, id]; store.set('favs', S.favs); const y = scrollY; render(); scrollTo(0, y); },
  show(id) { S.focus = id; S.city = place(id).city; go('map'); },
  share(id) { const p = place(id); share(`${p.text[S.lang].name}\n${p.coord ? `https://www.openstreetmap.org/?mlat=${p.coord[0]}&mlon=${p.coord[1]}#map=16/${p.coord[0]}/${p.coord[1]}` : p.source.url}`); },
  cat(id) { S.around.cat = id; S.around.results = null; go('around'); },
  'plan-add'(id) { openEditor({ id: null, place: id }); },
  'plan-edit'(id) { openEditor(S.plan.find((x) => x.id === id)); },
  'plan-del'(id) { S.plan = S.plan.filter((x) => x.id !== id); store.set('plan', S.plan); render(); },
  'plan-share'() { share([t('plan'), ...S.plan.map((i) => `${i.date || ''} ${i.time || ''} ${place(i.place).text[S.lang].name}${i.note ? ' : ' + i.note : ''}`.trim())].join('\n')); },
  pack() { downloadPack(); },
  reset() { S.steps = []; store.set('steps', []); render(); scrollTo(0, 0); }
};

document.addEventListener('click', (e) => {
  const tb = e.target.closest('nav [data-tab]'); if (tb) { S.focus = null; return go(tb.dataset.tab); }
  const b = e.target.closest('[data-act]'); if (b) actions[b.dataset.act](b.dataset.id);
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'q') { S.q = el.value; $('#list').innerHTML = placeList(); }
  if (el.dataset.f) {
    S.around.filters[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value;
    const name = el.dataset.f;
    $('#results').innerHTML = aroundResults();
    if (name === 'q') { const i = $('[data-f="q"]'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'lang') { S.lang = el.value; store.set('lang', S.lang); S.around.results = null; render(); }
  if (el.id === 'kind') { S.kind = el.value; $('#list').innerHTML = placeList(); }
  if (el.form?.id === 'around') S.around[el.name] = el.name === 'radius' ? Number(el.value) : el.value;
  if (el.dataset.step) {
    const id = el.dataset.step;
    S.steps = el.checked ? [...S.steps, id] : S.steps.filter((x) => x !== id);
    store.set('steps', S.steps); el.closest('li').classList.toggle('is-done', el.checked);
  }
});
document.addEventListener('submit', (e) => {
  if (e.target.id === 'around') { e.preventDefault(); searchAround(); }
});
$('#editor form').addEventListener('submit', (e) => {
  if (e.submitter?.value !== 'save') return;
  const f = e.target, v = { date: f.date.value, time: f.time.value, note: f.note.value.trim() };
  if (S.editing.id) Object.assign(S.plan.find((x) => x.id === S.editing.id), v);
  else S.plan.push({ id: Date.now().toString(36), place: S.editing.place, ...v });
  store.set('plan', S.plan); toast(t('save') + ' ✓'); if (tab === 'plan') render();
});
$('#theme').addEventListener('click', () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; store.set('theme', S.theme); document.documentElement.dataset.theme = S.theme; $('#theme').textContent = S.theme === 'dark' ? '☀' : '☾'; });
addEventListener('online', () => ($('#off').hidden = true));
addEventListener('offline', () => ($('#off').hidden = false));
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (views[h] && h !== tab) { tab = h; render(); } });

if (views[location.hash.slice(1)]) tab = location.hash.slice(1);
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && location.hostname !== 'appassets.androidplatform.net') navigator.serviceWorker.register('sw.js');
