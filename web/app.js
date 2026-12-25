import { MOSQUES, GUIDE, GUIDE_SOURCES, OFFICIAL, CONSULTED } from './data.js';
import { STR } from './i18n.js';
import { ICONS, CATS } from './ui.js';
import { distanceM, filterPlaces, normalize, esc, safeUrl, direction, dialNumber } from './lib.js';

const store = {
  get(k, d) { try { const v = localStorage.getItem('rafiq.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('rafiq.' + k, JSON.stringify(v)); } catch { /* indisponible */ } }
};
const S = {
  lang: 'ar',
  theme: store.get('theme', 'dark'),
  size: store.get('size', 0),
  favs: store.get('favs', []), plan: store.get('plan', []), steps: store.get('steps', []), reviews: store.get('reviews', {}),
  bank: {}, pos: null, posMsg: '', geoAttempted: false, editing: null, prayerData: null, prayerError: '', locating: false, compassOn: false, compassHeading: null,
  f: { q: '', sort: 'dist', price: '', stars: '', wheelchair: false, wifi: false, sector: '', radius: 'all', n: 40 },
  mapCat: 'all', mapZoom: 1000, mapHits: [],
  hotels: store.get('hotels', {}), sos: store.get('sos', {}), hotelCity: null, back: null
};
const $ = (s, r = document) => r.querySelector(s);
const t = (k) => STR[k]?.[S.lang] ?? k;
const CITIES = ['makkah', 'madinah'];
const GATE_UI = {
  ar: { button: 'أبواب المسجد الحرام', heading: 'أبواب المسجد الحرام', main: 'مدخل إلى المسجد الحرام', go: 'الذهاب إلى الباب عبر Google Maps', intro: 'تعرف على وظيفة الأبواب الرئيسية وما الذي تساعدك على الوصول إليه داخل الحرم.', warning: 'تنبيه: قد تُغلق بعض الأبواب أو يتغير مسار الدخول والخروج حسب الزحام والموسم. اتبع اللوحات وتعليمات رجال الأمن؛ هذا الدليل للتعريف وليس بديلاً عن التوجيهات الميدانية.', sources: 'المصادر' },
  fr: { button: 'Portes de la Mosquée sacrée', heading: 'Portes de la Mosquée sacrée', main: 'Parmi les cinq portes principales', go: 'Aller à la porte dans Google Maps', intro: 'Découvrez le rôle des principales portes et les zones auxquelles elles donnent accès.', warning: 'Attention : certaines portes peuvent être fermées et les itinéraires modifiés selon l’affluence ou la saison. Suivez les panneaux et les agents sur place.', sources: 'Sources' },
  en: { button: 'Grand Mosque gates', heading: 'Grand Mosque gates', main: 'One of the five main gates', go: 'Open gate in Google Maps', intro: 'Learn what the main gates are used for and which areas they help you reach.', warning: 'Note: gates and routes may change with crowd levels and season. Follow signs and staff directions; this guide is informational only.', sources: 'Sources' }
};

const nm = (p) => p.name?.[S.lang] || p.name?.ar || p.name?.fr || p.name?.en || p.name?.x || t('unnamed');
const pdesc = (p) => p.desc?.[S.lang] || p.desc?.fr || p.desc?.en || p.desc?.ar || '';
const fmtDist = (m) => (m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km');
const num = (n) => S.lang === 'ar' ? String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]) : String(n);
const toast = (m) => { const e = $('#toast'); e.textContent = m; e.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { e.hidden = true; }, 2200); };

const coverCredit = (c) => { const v = S.bank[c]?.cover; return v ? `<i class="cover-credit">${t('by')} ${esc((v.artist || '').slice(0, 40))} · ${esc(v.license || '')}</i>` : ''; };
function applyCovers() {
  for (const c of CITIES) { const v = S.bank[c]?.cover?.path; if (v) document.documentElement.style.setProperty('--cover-' + c, `url('${v}')`); }
}
async function loadBank() {
  await Promise.all(CITIES.map(async (c) => {
    try { const r = await fetch(`bank/${c}.json`); S.bank[c] = await r.json(); } catch { S.bank[c] = { places: [], missing: true }; }
  }));
  applyCovers();
}
const all = () => CITIES.flatMap((c) => (S.bank[c]?.places || []).map((p) => (p.city = c, p)));
const place = (id) => all().find((p) => p.id === id);
const center = (city) => { const m = MOSQUES[city]; return { lat: m[0], lon: m[1] }; };
// لا نعتمد GPS كمرجع لأماكن مكة أو المدينة إلا إذا كان المستخدم داخل نطاق المدينة.
const CITY_RADIUS_M = 35000;
const cityDistance = (city) => S.pos ? distanceM([S.pos.lat, S.pos.lon], MOSQUES[city]) : Infinity;
const detectedCity = () => {
  if (!S.pos) return null;
  const nearest = CITIES.map((city) => ({ city, distance: cityDistance(city) })).sort((a, b) => a.distance - b.distance)[0];
  return nearest && nearest.distance <= CITY_RADIUS_M ? nearest.city : null;
};
const distOf = (p) => {
  if (p.lat == null) return null;
  const o = detectedCity() === p.city ? S.pos : center(p.city);
  return distanceM([o.lat, o.lon], [p.lat, p.lon]);
};
const catCount = (city, cat) => (S.bank[city]?.places || []).filter((p) => p.cat === cat).length;
const stars = (n) => `<span class="stars" aria-label="${n}/5">${'★'.repeat(Math.round(n))}${'☆'.repeat(5 - Math.round(n))}</span>`;
const avgReview = (id) => { const r = S.reviews[id] || []; return r.length ? r.reduce((a, x) => a + x.stars, 0) / r.length : 0; };

function thumb(p, big) {
  if (p.photo) return `<img class="${big ? 'photo' : 'thumb'}" src="${esc(p.photo)}" alt="" loading="lazy">`;
  return `<div class="${big ? 'photo' : 'thumb'} ph">${ICONS[p.cat] || ICONS.info}</div>`;
}
function gallery(p) {
  const ph = p.photos?.length ? p.photos : (p.photo ? [{ path: p.photo, ...(p.credit || {}) }] : []);
  if (!ph.length) return `<div class="photo ph nophoto">${ICONS[p.cat] || ICONS.info}<b>${t('noPhoto')}</b></div><p class="meta">${t('noPhotoWhy')}</p>`;
  return `<div class="gal" role="list">${ph.map((x, i) => `<figure role="listitem"><img class="photo" src="${esc(x.path)}" alt="${esc(nm(p))} ${i + 1}" loading="${i ? 'lazy' : 'eager'}">
    <figcaption>${t('by')} ${esc(x.artist || '')} · ${esc(x.license || '')}${x.page ? ' · ' + ext(x.page, 'Commons', 'link') : ''}</figcaption></figure>`).join('')}</div>
    ${ph.length > 1 ? `<p class="meta center">${num(ph.length)} ${t('photosOf')} ←→</p>` : ''}`;
}
function googleMapsUrl(p) {
  const city = p.city === 'makkah' ? 'Makkah' : 'Madinah';
  const query = p.lat != null && p.lon != null ? `${p.lat},${p.lon}` : `${nm(p)} ${city}`;
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
}
function placeCard(p) {
  const d = distOf(p), fav = S.favs.includes(p.id);
  return `<article class="place-result"><a class="pcard" href="#place/${esc(p.id)}">${thumb(p)}<div class="pbody"><h3>${esc(nm(p))}</h3>
    <p class="meta">${esc(t(p.sub) !== p.sub ? t(p.sub) : t(p.cat))}${p.sector ? ' · ' + esc(p.sector) : ''}</p>
    <p class="meta">${d != null ? `${ICONS.pin}<span>${fmtDist(d)} ${detectedCity() === p.city ? t('fromYou') : t('fromMosque')}</span>` : ''}${p.stars ? ' · ' + '★'.repeat(p.stars) : ''}${avgReview(p.id) ? ' · ' + stars(avgReview(p.id)) : ''}</p></div>
    ${fav ? `<span class="favmark">${ICONS.heart}</span>` : ''}</a>
    <a class="btn maplink" href="${esc(googleMapsUrl(p))}" target="_blank" rel="noopener noreferrer">${ICONS.route} ${t('openGoogle')}</a></article>`;
}
const ext = (url, label, cls = 'btn') => { const u = safeUrl(url); return u ? `<a class="${cls}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${label}</a>` : ''; };


const KAABA = { lat: 21.422487, lon: 39.826206 };
function qiblaBearing(pos) {
  const rad = Math.PI / 180, a = pos.lat * rad, b = KAABA.lat * rad, dl = (KAABA.lon - pos.lon) * rad;
  const y = Math.sin(dl), x = Math.cos(a) * Math.tan(b) - Math.sin(a) * Math.cos(dl);
  return (Math.atan2(y, x) / rad + 360) % 360;
}
async function loadPrayerTimes() {
  if (!S.pos) return;
  const d = new Date(), date = [String(d.getDate()).padStart(2,'0'),String(d.getMonth()+1).padStart(2,'0'),d.getFullYear()].join('-');
  const key = [date,S.pos.lat.toFixed(2),S.pos.lon.toFixed(2)].join('|');
  const cached = store.get('prayerCache', null);
  if (cached?.key === key) { S.prayerData = cached.data; S.prayerError = ''; return; }
  try {
    const url = 'https://api.aladhan.com/v1/timings/' + date + '?latitude=' + encodeURIComponent(S.pos.lat) + '&longitude=' + encodeURIComponent(S.pos.lon);
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Prayer service unavailable');
    const json = await response.json();
    if (json.code !== 200 || !json.data?.timings) throw new Error('Invalid prayer data');
    S.prayerData = { timings: json.data.timings, date: json.data.date?.readable || date, timezone: json.data.meta?.timezone || '' };
    S.prayerError = ''; store.set('prayerCache', { key, data: S.prayerData });
  } catch { S.prayerError = S.lang === 'ar' ? 'تعذر جلب المواقيت الآن. تحقق من اتصال الإنترنت وحاول مجددًا.' : S.lang === 'fr' ? 'Impossible de charger les horaires. Vérifiez votre connexion puis réessayez.' : 'Could not load prayer times. Check your connection and try again.'; }
}
let qiblaAligned = false, alignCount = 0, lastBuzz = 0;
function buzz(pattern) {
  try { if (window.AndroidShare?.vibrate) window.AndroidShare.vibrate(pattern.join(',')); else if (navigator.vibrate) navigator.vibrate(pattern); } catch { /* vibreur indisponible */ }
}
// Aligné = flèche de la Qibla à moins de 4° du haut ; on sort de l'état aligné au-delà de 9° (évite les vibrations en rafale).
function checkQibla(h) {
  if (!S.pos) return;
  const diff = ((qiblaBearing(S.pos) - h + 540) % 360) - 180, ad = Math.abs(diff);
  const panel = document.querySelector('.qibla-panel'), st = document.querySelector('.compass-status');
  if (ad <= 4) alignCount++; else if (ad > 9) alignCount = 0;
  if (!qiblaAligned && alignCount >= 4) {
    qiblaAligned = true; panel?.classList.add('aligned');
    if (Date.now() - lastBuzz > 1500) { lastBuzz = Date.now(); buzz([300, 100, 300]); }
  } else if (qiblaAligned && ad > 9) { qiblaAligned = false; panel?.classList.remove('aligned'); }
  if (st) {
    const txtq = (ar, fr, en) => S.lang === 'ar' ? ar : S.lang === 'fr' ? fr : en;
    st.textContent = qiblaAligned ? txtq('✓ أنت تواجه القبلة', '✓ Vous faites face à la Qibla', '✓ You are facing the Qibla')
      : txtq(`${Math.round(h)}° — أدر الهاتف ${Math.round(ad)}° ${diff > 0 ? 'يمينًا' : 'يسارًا'}`, `${Math.round(h)}° — tournez de ${Math.round(ad)}° vers la ${diff > 0 ? 'droite' : 'gauche'}`, `${Math.round(h)}° — turn ${Math.round(ad)}° ${diff > 0 ? 'right' : 'left'}`);
  }
}
function compassHandler(e) {
  let h = null;
  if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading;
  else if (e.absolute && typeof e.alpha === 'number') h = (360 - e.alpha + (screen.orientation?.angle || 0)) % 360;
  if (h != null && Number.isFinite(h)) {
    S.compassHeading = h;
    const arrow = document.querySelector('.qibla-arrow');
    if (arrow && S.pos) arrow.style.transform = 'rotate(' + (qiblaBearing(S.pos) - h) + 'deg)';
    checkQibla(h);
  }
}
async function startCompass() {
  const msg = () => document.querySelector('.compass-status');
  const say = (ar, fr, en) => { const m = msg(); if (m) m.textContent = S.lang === 'ar' ? ar : S.lang === 'fr' ? fr : en; };
  let denied = false;
  try {   // iOS exige une autorisation ; sur Android elle n'existe pas (ou est accordée d'office) : un refus ne doit pas empêcher d'essayer.
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') denied = (await DeviceOrientationEvent.requestPermission()) !== 'granted';
  } catch { denied = true; }
  window.removeEventListener('deviceorientationabsolute', compassHandler, true);
  window.removeEventListener('deviceorientation', compassHandler, true);
  window.addEventListener('deviceorientationabsolute', compassHandler, true);
  window.addEventListener('deviceorientation', compassHandler, true);
  S.compassOn = true; S.compassHeading = null;
  say('حرّك الهاتف ببطء لمعايرة البوصلة.', 'Bougez doucement le téléphone pour calibrer la boussole.', 'Move your phone slowly to calibrate the compass.');
  setTimeout(() => {
    if (S.compassHeading == null) say(denied ? 'لم يُسمح باستخدام المستشعر. يمكنك اتباع زاوية القبلة.' : 'البوصلة غير متاحة في هذا الجهاز. يمكنك اتباع زاوية القبلة.',
      denied ? 'Capteur non autorisé. Suivez l’angle de la Qibla.' : 'Boussole indisponible sur cet appareil. Suivez l’angle de la Qibla.', denied ? 'Sensor not allowed. Follow the Qibla angle.' : 'Compass unavailable on this device. Follow the Qibla angle.');
  }, 3000);
}

const hotelCity = () => S.hotelCity || detectedCity() || 'makkah';
function backInfo() {
  const c = hotelCity(), b = S.back, h = S.hotels[c];
  if (!b || b.city !== c || !h?.coord) return '';
  if (b.loading) return `<p class="empty">${t('locating')}</p>`;
  if (b.error) return `<p class="warn">${t('geoError')}</p>`;
  const d = distanceM(b.coord, h.coord);
  return `<p class="dist">${fmtDist(d)}${d > 30 ? ' · ' + t('dir' + direction(b.coord, h.coord)) : ''}</p>
    ${b.accuracy > 100 ? `<p class="warn">${t('weakGps')} (± ${b.accuracy} m)</p>` : ''}
    <div class="actions"><a class="btn" href="https://www.google.com/maps/dir/?api=1&amp;destination=${h.coord[0]},${h.coord[1]}&amp;travelmode=walking" target="_blank" rel="noopener noreferrer">${t('route')}</a></div>`;
}
const fix = () => new Promise((ok, ko) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition((g) => ok({ coord: [g.coords.latitude, g.coords.longitude], accuracy: Math.round(g.coords.accuracy) }), ko, { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 })
  : ko(new Error('no geolocation')));
function saveHotel(city, values) { S.hotels = { ...S.hotels, [city]: { ...S.hotels[city], ...values } }; store.set('hotels', S.hotels); }
const callButton = (k) => { const n = dialNumber(S.sos[k + 'Phone']); return n ? `<a class="btn gold" href="tel:${n}">${t('call')}</a>` : ''; };
function showSheet(html) { $('#sheet .sheet-text').innerHTML = html; $('#sheet [value=close]').textContent = t('close'); $('#sheet').showModal(); }
// Fiche à montrer à un tiers : titres en arabe, puis dans la langue choisie.
function sosSheet() {
  const v = S.sos;
  const both = (k) => S.lang === 'ar' ? STR[k].ar : `${STR[k].ar} · ${STR[k][S.lang]}`;
  const row = (k, ...values) => { const x = values.filter(Boolean); return x.length ? `<dt>${both(k)}</dt>${x.map((y) => `<dd dir="auto">${esc(y)}</dd>`).join('')}` : ''; };
  const hotels = CITIES.map((c) => {
    const h = S.hotels[c];
    if (!h?.name && !h?.address && !h?.room) return '';
    return `<dt>${both('hotel')} · ${STR[c].ar}</dt>${[h.name, h.address].filter(Boolean).map((x) => `<dd dir="auto">${esc(x)}</dd>`).join('')}${h.room ? `<dd>${STR.hotelRoom.ar} : <bdi>${esc(h.room)}</bdi></dd>` : ''}`;
  }).join('');
  return `<h3>${both('sosCard')}</h3><dl>${row('sosName', v.name)}${row('sosBlood', v.blood)}${row('sosAllergy', v.allergy)}${row('sosIllness', v.illness)}${row('sosDrugs', v.drugs)}
    ${row('sosLeader', v.leaderName, v.leaderPhone)}${row('sosAgency', v.agencyName, v.agencyPhone)}${row('sosFamily', v.familyName, v.familyPhone)}${hotels}</dl>`;
}
function homePrayerCard() {
  const ar = S.lang === 'ar', fr = S.lang === 'fr';
  const txt = (a,f,e) => ar ? a : fr ? f : e;
  if (!S.pos) return `<section class="home-prayer"><div class="home-prayer-head"><div><small>${txt('مواقيت الصلاة','HORAIRES DE PRIÈRE','PRAYER TIMES')}</small><h2>${txt('مواقيت الصلاة حسب موقعك','Selon votre position','Based on your location')}</h2></div><span>◷</span></div><p>${txt('فعّل الموقع لعرض مواقيت الصلاة في مدينتك.','Activez la localisation pour afficher les horaires.','Enable location to show local prayer times.')}</p><button class="btn gold wide" data-act="locate">${S.locating ? txt('جارٍ تحديد الموقع…','Localisation…','Locating…') : txt('تحديد موقعي','Utiliser ma position','Use my location')}</button>${S.posMsg ? `<p class="warn">${esc(S.posMsg)}</p>` : ''}</section>`;
  const names = ar ? [['Fajr','الفجر'],['Sunrise','الشروق'],['Dhuhr','الظهر'],['Asr','العصر'],['Maghrib','المغرب'],['Isha','العشاء']] : fr ? [['Fajr','Fajr'],['Sunrise','Lever du soleil'],['Dhuhr','Dhuhr'],['Asr','Asr'],['Maghrib','Maghrib'],['Isha','Isha']] : [['Fajr','Fajr'],['Sunrise','Sunrise'],['Dhuhr','Dhuhr'],['Asr','Asr'],['Maghrib','Maghrib'],['Isha','Isha']];
  const clean = v => String(v || '--:--').split(' ')[0];
  const times = S.prayerData?.timings ? names.map(([k,n]) => `<div class="home-prayer-time"><span>${n}</span><b>${clean(S.prayerData.timings[k])}</b></div>`).join('') : '';
  const next = names.filter(x => x[0] !== 'Sunrise').map(([k,n]) => ({name:n,time:clean(S.prayerData?.timings?.[k])})).find(x => x.time !== '--:--' && (()=>{const [h,m]=x.time.split(':').map(Number),d=new Date();d.setHours(h,m,0,0);return d>new Date()})());
  return `<section class="home-prayer"><div class="home-prayer-head"><div><small>${txt('مواقيت الصلاة','HORAIRES DE PRIÈRE','PRAYER TIMES')}</small><h2>${txt('مواقيت الصلاة','Heures de prière','Prayer times')}</h2></div><span class="location-chip">⌖ ${txt('موقعي الحالي','Ma position','My location')}</span></div>${next ? `<div class="home-next"><small>${txt('الصلاة القادمة','PROCHAINE PRIÈRE','NEXT PRAYER')}</small><b>${next.name}</b><strong>${next.time}</strong></div>` : ''}<div class="home-prayer-grid">${times || `<p class="meta">${S.prayerError || txt('جارٍ تحميل المواقيت…','Chargement…','Loading…')}</p>`}</div>${S.prayerError ? `<button class="btn" data-act="refresh-prayer">${txt('إعادة المحاولة','Réessayer','Retry')}</button>` : ''}</section>`;
}

const V = {
  home() {
    const tile = (c, sub) => `<a class="dest ${c}" href="#city/${c}"><div class="dest-in"><span class="dest-ar" lang="ar">${STR[c].ar}</span><small>${esc(t(sub))}</small><em>${num((S.bank[c]?.places || []).length)} ${t('places')}</em>${coverCredit(c)}</div></a>`;
    return `<section class="hero hero-modern"><div class="hero-glow"></div><div class="hero-brand"><img src="logo.svg" alt="" width="58" height="58"><span class="live-pill"><i></i> ${S.lang === 'ar' ? 'دليلك في الحرمين' : S.lang === 'fr' ? 'Votre guide des lieux saints' : 'Your Haramain companion'}</span></div><h1>${t('app')}</h1><p>${S.lang === 'ar' ? 'رحلتك في مكة والمدينة… أقرب وأسهل' : S.lang === 'fr' ? 'Votre séjour à La Mecque et Médine, en toute simplicité' : 'Explore Makkah and Madinah with ease'}</p></section>
    <div class="quick"><a class="btn big" href="#hotel">${ICONS.hotels} ${t('hotel')}</a><a class="btn big sos" href="#sos">${ICONS.medical} ${t('sos')}</a></div>
    ${homePrayerCard()}
    ${S.pos ? (detectedCity()
      ? `<p class="location-city">${detectedCity() === 'makkah' ? 'أنت الآن في مكة المكرمة' : 'أنت الآن في المدينة المنورة'} · يتم ترتيب الأماكن حسب قربها من موقعك.</p>`
      : '<p class="location-city outside">موقعك الحالي خارج نطاق مكة والمدينة. اختر المدينة التي تريد استكشافها.</p>') : ''}
    <div class="dests dest-modern">${tile('makkah', 'makkahSub')}${tile('madinah', 'madinahSub')}</div>
    <p class="meta center">${ICONS.pin} ${t('offline')} · ${t('bankDate')} ${esc(S.bank.makkah?.at ? new Date(S.bank.makkah.at).toISOString().slice(0, 10) : CONSULTED)}</p>
    <p class="warn">${t('bankLimit')}</p><p class="meta">${t('privacy')}</p>`;
  },
  city(c) {
    const items = CATS.map((k) => ({ k, n: catCount(c, k) }));
    return `<div class="top"><a class="iconbtn" href="#home" aria-label="${t('back')}">${ICONS.back}</a><h2>${STR[c].ar}</h2></div>
    <form class="searchbar" data-search="${c}">${ICONS.search}<input type="search" name="q" placeholder="${t('search')}" autocomplete="off"></form>
    <div class="grid">${items.map(({ k, n }) => `<a class="cat${n ? '' : ' dim'}" href="#list/${c}/${k}">${ICONS[k]}<b>${t(k)}</b><small>${num(n)}</small></a>`).join('')}</div>
    ${S.bank[c]?.missing ? `<p class="warn">${t('empty')}</p>` : ''}`;
  },
  list(c, cat) {
    const base = cat === 'search' ? (S.bank[c]?.places || []) : (S.bank[c]?.places || []).filter((p) => p.cat === cat);
    const sectors = [...new Set(base.map((p) => p.sector).filter(Boolean))].sort();
    let list = filterPlaces(base, S.f).map((p) => (p.city = c, p));
    if (S.pos && S.f.radius !== 'all') list = list.filter((p) => { const d = distOf(p); return d != null && d <= Number(S.f.radius); });
    list.sort(S.f.sort === 'name' ? (a, b) => nm(a).localeCompare(nm(b), S.lang) : S.f.sort === 'stars' ? (a, b) => (b.stars || 0) - (a.stars || 0) : (a, b) => (distOf(a) ?? 1e9) - (distOf(b) ?? 1e9));
    const shown = list.slice(0, S.f.n);
    const opt = (v, l, cur) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${l}</option>`;
    return `<div class="top"><a class="iconbtn" href="#city/${c}" aria-label="${t('back')}">${ICONS.back}</a><h2>${cat === 'search' ? t('search') : t(cat)} · ${STR[c][S.lang]}</h2></div>
    <div class="searchbar">${ICONS.search}<input type="search" id="q" value="${esc(S.f.q)}" placeholder="${t('search')}" autocomplete="off"></div>
    <div class="chips"><button class="chip" data-act="locate">${ICONS.locate} ${S.pos ? '✓ ' : ''}${t('myPos')}</button>
      <select data-f="sort" aria-label="${t('sort')}">${opt('dist', t('byDist'), S.f.sort)}${opt('name', t('byName'), S.f.sort)}${opt('stars', t('byStars'), S.f.sort)}</select>
      <select data-f="radius" aria-label="نطاق البحث">${opt('all', S.lang === 'ar' ? 'كل المسافات' : S.lang === 'fr' ? 'Toutes distances' : 'Any distance', S.f.radius)}${opt(500, S.lang === 'ar' ? 'أقل من 500 م' : '< 500 m', S.f.radius)}${opt(1000, '1 km', S.f.radius)}${opt(3000, '3 km', S.f.radius)}${opt(5000, '5 km', S.f.radius)}${opt(10000, '10 km', S.f.radius)}</select></div>
    ${cat === 'hotels' || cat === 'restaurants' || sectors.length ? `<details class="filters"><summary>${t('filters')}</summary><div class="fgrid">
      <label>${t('stars')}<select data-f="stars">${opt('', t('all'), S.f.stars)}${[5, 4, 3, 2, 1].map((n) => opt(n, '★'.repeat(n), S.f.stars)).join('')}</select></label>
      <label>${t('price')}<select data-f="price">${opt('', t('all'), S.f.price)}${opt('free', t('free'), S.f.price)}${opt('paid', t('paid'), S.f.price)}${opt('conditional', t('conditional'), S.f.price)}</select></label>
      <label>${t('sector')}<select data-f="sector">${opt('', t('all'), S.f.sector)}${sectors.map((s) => opt(s, esc(s), S.f.sector)).join('')}</select></label>
      <label class="check"><input type="checkbox" data-f="wheelchair"${S.f.wheelchair ? ' checked' : ''}> ${t('wheelchair')}</label>
      <label class="check"><input type="checkbox" data-f="wifi"${S.f.wifi ? ' checked' : ''}> ${t('wifi')}</label></div></details>` : ''}
    ${S.posMsg ? `<p class="warn">${esc(S.posMsg)}</p>` : ''}
    <p class="meta">${num(list.length)} ${t('results')}</p>
    <div class="plist">${shown.map(placeCard).join('') || `<p class="empty">${t('empty')}</p>`}</div>
    ${list.length > shown.length ? `<button class="btn gold wide" data-act="more">${t('more')}</button>` : ''}`;
  },
  place(id) {
    const p = place(id); if (!p) return `<p class="empty">${t('empty')}</p>`;
    const fav = S.favs.includes(p.id), rv = S.reviews[p.id] || [];
    const src = p.source ? ext(p.source.url, esc(p.source.name), 'link') + ` (${t('consulted')} ${esc(p.consulted || CONSULTED)})` : 'OpenStreetMap (ODbL)';
    const map = p.lat != null ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.lat},${p.lon}`)}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${nm(p)} ${p.city || (p.cat === 'landmarks' ? 'Saudi Arabia' : 'Makkah or Madinah')}`)}`;
    return `<div class="top"><a class="iconbtn" href="javascript:history.back()" aria-label="${t('back')}">${ICONS.back}</a><h2>${esc(nm(p))}</h2>
      <button class="iconbtn${fav ? ' on' : ''}" data-act="fav" data-id="${esc(p.id)}" aria-pressed="${fav}" aria-label="${t('favorite')}">${ICONS.heart}</button></div>
    ${gallery(p)}
    ${pdesc(p) ? `<p>${esc(pdesc(p))}</p>` : ''}
    <div class="actions place-map-action"><a class="btn gold" href="${esc(map)}" target="_blank" rel="noopener noreferrer">${ICONS.pin} ${t('route')}</a></div>
    <section class="review-section"><h3>${t('reviews')}</h3>
    ${rv.length ? `<p class="meta">${stars(avgReview(p.id))} ${avgReview(p.id).toFixed(1)} · ${num(rv.length)} ${t('reviewsOf')} ${t('thisDevice')}</p>` : ''}
    <form class="review-box" data-review="${esc(p.id)}"><div class="rate" role="radiogroup">${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="stars" value="${n}"${n === 5 ? ' checked' : ''}><span>★</span></label>`).join('')}</div>
      <textarea name="text" maxlength="250" rows="1" aria-label="${t('comment')}" placeholder="${t('comment')}"></textarea><button class="btn gold">${t('publish')}</button></form>
    ${rv.map((r) => `<article class="review-item"><p>${stars(r.stars)} <small>${esc(r.at.slice(0, 10))}</small></p>${r.text ? `<p>${esc(r.text)}</p>` : ''}</article>`).join('')}</section>
    <p class="meta source-last">${t('source')} : ${src}</p>`;
  },

  prayer() {
    const lang = S.lang, ar = lang === 'ar', fr = lang === 'fr';
    const txt = (a,f,e) => ar ? a : fr ? f : e;
    if (!S.pos) return `<section class="tool-hero"><span class="tool-kicker">${txt('خدمات حسب الموقع','SERVICES LOCALISÉS','LOCATION SERVICES')}</span><h2>${txt('اتجاه القبلة','Direction de la Qibla','Qibla direction')}</h2><p>${txt('اسمح للتطبيق باستخدام موقعك حتى يحدد اتجاه القبلة بدقة.','Autorisez la localisation pour calculer la direction de la Qibla.','Allow location access to calculate the Qibla direction.')}</p><button class="btn gold wide" data-act="locate">${S.locating ? txt('جارٍ تحديد موقعي…','Localisation…','Locating…') : txt('تحديد موقعي','Utiliser ma position','Use my location')}</button>${S.posMsg ? `<p class="warn">${esc(S.posMsg)}</p>` : ''}<p class="meta">${txt('تأكد من تشغيل الموقع ومنح التطبيق إذن الوصول إليه.','Activez la localisation et autorisez l’application à y accéder.','Turn on location and allow the app to access it.')}</p></section>`;
    const bearing = qiblaBearing(S.pos), names = ar ? [['Fajr','الفجر'],['Sunrise','الشروق'],['Dhuhr','الظهر'],['Asr','العصر'],['Maghrib','المغرب'],['Isha','العشاء']] : fr ? [['Fajr','Fajr'],['Sunrise','Lever du soleil'],['Dhuhr','Dhuhr'],['Asr','Asr'],['Maghrib','Maghrib'],['Isha','Isha']] : [['Fajr','Fajr'],['Sunrise','Sunrise'],['Dhuhr','Dhuhr'],['Asr','Asr'],['Maghrib','Maghrib'],['Isha','Isha']];
    const clean = (v) => String(v || '--:--').split(' ')[0];
    let next = null, now = new Date();
    if (S.prayerData?.timings) {
      for (const [key,label] of names.filter(x => x[0] !== 'Sunrise')) {
        const time = clean(S.prayerData.timings[key]), [hh,mm] = time.split(':').map(Number), at = new Date(); at.setHours(hh,mm,0,0);
        if (at > now) { next = {label,time}; break; }
      }
      if (!next) next = { label: names[0][1], time: clean(S.prayerData.timings.Fajr), tomorrow: true };
    }
    const times = S.prayerData?.timings ? names.map(([key,label]) => `<div class="prayer-time"><span>${label}</span><b>${clean(S.prayerData.timings[key])}</b></div>`).join('') : '';
    return `<div class="top"><a class="iconbtn" href="#home" aria-label="${t('back')}">${ICONS.back}</a><h2>${txt('اتجاه القبلة','Direction de la Qibla','Qibla direction')}</h2></div>
      <section class="qibla-panel"><div class="qibla-head"><div><small>${txt('اتجاه القبلة','DIRECTION DE LA QIBLA','QIBLA DIRECTION')}</small><h3>${txt('اتجه نحو الكعبة','Direction de la Kaaba','Face the Kaaba')}</h3></div><span class="qibla-degree">${Math.round(bearing)}°</span></div>
      <div class="compass"><div class="compass-ring"><span class="north">N</span><span class="east">E</span><span class="south">S</span><span class="west">W</span><div class="qibla-arrow" style="transform:rotate(${bearing - (S.compassHeading || 0)}deg)"><i></i><b>⌃</b></div><div class="compass-center">⌖</div></div></div>
      <p class="compass-status" data-heading>${S.compassHeading == null ? txt('الزاوية محسوبة من الشمال الجغرافي','Angle mesuré depuis le nord géographique','Bearing from geographic north') : Math.round(S.compassHeading)+'°'}</p>
      <button class="btn compass-btn" data-act="compass">${txt('تشغيل البوصلة','Activer la boussole','Enable compass')}</button>
      <p class="meta">${txt('ضع الهاتف بشكل أفقي وابتعد عن الأجسام المعدنية لتحسين الدقة.','Tenez le téléphone à plat et éloignez-le des objets métalliques.','Hold the phone flat and keep it away from metal objects.')}</p></section>
      <button class="btn wide" data-act="locate">${txt('تحديث موقعي','Actualiser ma position','Refresh my location')}</button>`;
  },
  duas() {
    const ar = S.lang === 'ar', fr = S.lang === 'fr';
    const title = (a,f,e) => ar ? a : fr ? f : e;
    const items = [
      {where:['عند دخول أي مسجد، ومنها المسجد الحرام والمسجد النبوي','À l’entrée de toute mosquée, y compris les deux mosquées saintes','When entering any mosque, including the two holy mosques'],name:['دعاء دخول المسجد','Entrer dans la mosquée','Entering a mosque'],dua:'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ',meaning:['اللهم افتح لي أبواب رحمتك.','Ô Allah, ouvre-moi les portes de Ta miséricorde.','O Allah, open the gates of Your mercy for me.'],ref:'صحيح مسلم 713',url:'https://sunnah.com/muslim/6/82',kind:'auth'},
      {where:['عند الخروج من المسجد','À la sortie de la mosquée','When leaving the mosque'],name:['دعاء الخروج','Sortir de la mosquée','Leaving a mosque'],dua:'اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ',meaning:['اللهم إني أسألك من فضلك.','Ô Allah, je Te demande de Ta grâce.','O Allah, I ask You for Your bounty.'],ref:'صحيح مسلم 713',url:'https://sunnah.com/muslim/6/82',kind:'auth'},
      {where:['بين الركن اليماني والحجر الأسود أثناء الطواف','Entre l’angle yéménite et la Pierre noire pendant le Tawaf','Between the Yemeni Corner and the Black Stone during Tawaf'],name:['دعاء بين الركنين','Entre les deux angles','Between the two corners'],dua:'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',meaning:['ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة وقنا عذاب النار.','Seigneur, accorde-nous un bien ici-bas et un bien dans l’au-delà, et protège-nous du châtiment du Feu.','Our Lord, grant us good in this world and the Hereafter, and protect us from the punishment of the Fire.'],ref:'القرآن 2:201؛ سنن أبي داود 1892',url:'https://risala.prh.gov.sa/en/content/51',kind:'auth'},
      {where:['عند الصفا عند بدء السعي','À Safa au début du Sa’i','At Safa when beginning Sa’i'],name:['ذكر الصفا والمروة','Dhikr de Safa et Marwa','Safa and Marwa remembrance'],dua:'إِنَّ الصَّفَا وَالْمَرْوَةَ مِنْ شَعَائِرِ اللَّهِ ۖ أَبْدَأُ بِمَا بَدَأَ اللَّهُ بِهِ',meaning:['إن الصفا والمروة من شعائر الله، أبدأ بما بدأ الله به.','Safa et Marwa font partie des rites d’Allah. Je commence par ce qu’Allah a commencé.','Indeed, Safa and Marwa are among the symbols of Allah. I begin with what Allah began with.'],ref:'صحيح مسلم 1218',url:'https://sunnah.com/muslim:1218a',kind:'auth'},
      {where:['على الصفا والمروة بعد استقبال القبلة؛ يُقال الذكر ثم يدعو بما شاء','Sur Safa et Marwa, face à la Qibla ; réciter le dhikr puis invoquer librement','At Safa and Marwa, facing the Qibla; recite the remembrance then make personal dua'],name:['الذكر على الصفا والمروة','Dhikr sur Safa et Marwa','Remembrance at Safa and Marwa'],dua:'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',meaning:['لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير.','Nulle divinité n’est digne d’adoration sauf Allah, seul, sans associé. À Lui la royauté et la louange, et Il est capable de toute chose.','There is no deity but Allah alone, without partner. His is the dominion and praise, and He has power over all things.'],ref:'صحيح مسلم 1218؛ يُكرر الذكر الوارد ثم يدعو',url:'https://sunnah.com/muslim:1218a',kind:'auth'},
      {where:['عند رؤية الكعبة أو في أي موضع من الحرم','En voyant la Kaaba ou partout dans le Haram','When seeing the Kaaba or anywhere in the Haram'],name:['الدعاء بما تحتاجه','Invocation personnelle','Personal supplication'],dua:'لَا يُوجَدُ دُعَاءٌ مَخْصُوصٌ ثَابِتٌ لِمُجَرَّدِ رُؤْيَةِ الْكَعْبَةِ',meaning:['ادعُ الله بما تريد من خير الدنيا والآخرة. لا يثبت دعاء مخصوص صحيح لمجرد رؤية الكعبة.','Invoquez Allah pour le bien de ce monde et de l’au-delà. Aucun texte authentique n’établit une formule particulière à la simple vue de la Kaaba.','Ask Allah for the good of this life and the next. No specific authentic formula is established solely for seeing the Kaaba.'],ref:'تنبيه علمي: لا يُنسب دعاء مخصوص إلى رؤية الكعبة بلا دليل',url:'https://risala.prh.gov.sa/en/content/51',kind:'note'},
      {where:['في المسجد النبوي عند السلام على النبي ﷺ','Dans la Mosquée du Prophète, lors du salut au Prophète ﷺ','At the Prophet’s Mosque when offering salam to the Prophet ﷺ'],name:['السلام على النبي ﷺ','Salutation au Prophète ﷺ','Offering salam to the Prophet ﷺ'],dua:'السَّلَامُ عَلَيْكَ يَا رَسُولَ اللَّهِ',meaning:['السلام عليك يا رسول الله. ويُصلي الزائر على النبي ﷺ ويدعو الله لنفسه دون اعتقاد دعاء خاص لازم لهذا الموضع.','Que la paix soit sur toi, ô Messager d’Allah. Le visiteur prie sur le Prophète et invoque Allah, sans croire à une formule obligatoire propre à cet endroit.','Peace be upon you, O Messenger of Allah. Send blessings upon the Prophet and make dua to Allah; no obligatory special formula is assigned to this spot.'],ref:'صيغة سلام عامة؛ لا تُجعل دعاءً مخصوصًا ثابتًا',url:'https://risala.prh.gov.sa/en/content/51',kind:'note'}
    ];
    const cards = items.map(x => `<article class="dua-card"><div class="dua-meta"><span>${title(x.name[0],x.name[1],x.name[2])}</span><small>${title('أين ومتى؟','OÙ ET QUAND ?','WHERE & WHEN')}</small></div><p class="dua-where">${title(x.where[0],x.where[1],x.where[2])}</p><blockquote><p class="ar" lang="ar" dir="rtl">${x.dua}</p></blockquote><p>${title(x.meaning[0],x.meaning[1],x.meaning[2])}</p><p class="meta">${x.ref} · <a class="link" href="${x.url}" target="_blank" rel="noopener noreferrer">${title('المصدر والتحقق','Source et vérification','Source & verification')}</a></p></article>`).join('');
    return `<div class="top"><a class="iconbtn" href="#home" aria-label="${t('back')}">${ICONS.back}</a><h2>${title('الأدعية الصحيحة حسب المكان','Invocations authentiques par lieu','Authentic duas by place')}</h2></div><p class="meta">${title('اختر المكان لتعرف ما ورد من ذكر أو دعاء، ومتى يقال. لا يوجد دعاء ثابت لكل شوط من الطواف، ولا نخصص دعاءً بلا دليل.','Retrouvez les invocations rapportées et le moment où les dire. Aucun texte authentique ne fixe une invocation différente pour chaque tour du Tawaf.','Find reported invocations and when to say them. No authentic text prescribes a different dua for each Tawaf circuit.')}</p><div class="dua-list">${cards}</div><p class="warn">${title('الأدعية الشخصية جائزة في أي وقت وبأي لغة، أما تخصيص مكان أو وقت بذكر معين فيحتاج إلى دليل صحيح.','Les invocations personnelles sont permises à tout moment et dans toute langue. Attribuer une formule à un lieu ou un moment précis exige une preuve fiable.','Personal supplications may be made at any time and in any language. Assigning a specific formula to a place or moment requires sound evidence.')}</p>`;
  },
  gates() {
    const gates = [
      { no: '1', image: 'https://img.youm7.com/ArticleImgs/2020/7/29/146170-%D9%88%D8%B5%D9%88%D9%84-%D9%83%D8%B3%D9%88%D8%A9-%D8%A7%D9%84%D9%83%D8%B9%D8%A8%D8%A9-%D8%A7%D9%84%D9%85%D8%B4%D8%B1%D9%81%D8%A9--%282%29.jpg', name: { ar: 'باب الملك عبدالعزيز', fr: 'Porte du roi Abdelaziz', en: 'King Abdulaziz Gate' },
        desc: { ar: 'يتيح الوصول إلى صحن المطاف مباشرة وفق دليل وزارة الحج والعمرة.', fr: 'L’une des cinq portes principales. Le guide du ministère cite cette porte parmi les accès directs à la zone du Tawaf.', en: 'One of the five main gates. The Ministry guide lists it among the entrances giving direct access to the Tawaf area.' } },
      { no: '79', image: 'https://image.idntimes.com/post/20260416/1000168609_11310fb3-be2d-4a09-91e7-7aaa0f6bac5a.jpg?tr=w-1200', name: { ar: 'باب الملك فهد', fr: 'Porte du roi Fahd', en: 'King Fahd Gate' },
        desc: { ar: 'يتيح الوصول مباشرة إلى صحن المطاف وفق دليل وزارة الحج والعمرة. اتبع اللوحات داخل المسجد.', fr: 'L’une des cinq portes principales et un accès direct à la zone du Tawaf selon le guide du ministère. Suivez les panneaux à l’intérieur.', en: 'One of the five main gates and a direct access to the Tawaf area according to the Ministry guide. Follow the signs inside.' } },
      { no: '62', image: 'https://pbs.twimg.com/media/FOYagD2WYAQ8wD5?format=jpg&name=large', name: { ar: 'باب العمرة', fr: 'Porte de la Omra', en: 'Umrah Gate' },
        desc: { ar: 'يُذكر ضمن المداخل التي يمكن الوصول منها إلى صحن المطاف. قد تتغير مسارات الدخول حسب تنظيم الحشود.', fr: 'L’une des cinq portes principales. Le guide de la Omra cite cette porte parmi les accès possibles à la zone du Tawaf. Les parcours peuvent changer selon l’affluence.', en: 'One of the five main gates. The Umrah guide lists it as an access to the Tawaf area. Routes may change with crowd management.' } },
      { no: '100', image: 'https://www.spa.gov.sa/_next/image?q=75&url=https%3A%2F%2Fportalcdn.spa.gov.sa%2Fbackend%2Foriginal%2F202503%2FxEnf8EaM1DGuXPlW3VCXrWcrG6uOKWU4glxuWlqO.jpg&w=3840', name: { ar: 'باب الملك عبدالله', fr: 'Porte du roi Abdallah', en: 'King Abdullah Gate' },
        desc: { ar: 'يقع ضمن منطقة التوسعة السعودية الثالثة في الجهة الشمالية من المسجد بحسب خريطة الوصول في دليل الوزارة. اتبع اللوحات للوصول إلى الوجهة الداخلية المطلوبة.', fr: 'L’une des cinq portes principales, située dans le secteur nord de la troisième extension selon le plan d’accès du ministère. Suivez la signalisation intérieure.', en: 'One of the five main gates, in the northern area of the third Saudi expansion according to the Ministry access map. Follow the internal signs to your destination.' } },
      { no: '45', image: 'https://lifeinsaudiarabia.net/wp-content/uploads/2020/03/5535-List-of-Gates-of-Masjid-al-Haram-in-Makkah-45.jpg', name: { ar: 'باب الفتح', fr: 'Porte Al-Fath', en: 'Al-Fath Gate' },
        desc: { ar: 'يسميه دليل وزارة الحج والعمرة ضمن الأبواب الرئيسية، لكنه لا يحدد وجهة داخلية ثابتة له؛ لذلك اتبع اللوحات وتعليمات رجال التنظيم عند الوصول.', fr: 'L’une des cinq portes principales reconnues. Le guide du ministère la nomme, sans préciser une destination intérieure permanente ; suivez les panneaux et les consignes sur place.', en: 'One of the five recognised main gates. The Ministry guide names it but does not specify a fixed internal destination; follow signs and staff directions.' } }
    ];
    const title = GATE_UI[S.lang];
    const cards = gates.map(g => {
      const query = g.name[S.lang] + ' المسجد الحرام مكة';
      const url = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
      return `<article class="gate-card"><div class="gate-head"><span class="gate-number">${num(g.no)}</span><img class="gate-thumb" src="${esc(g.image)}" alt="" loading="lazy"><div><h3>${g.name[S.lang]}</h3><small>${title.main}</small></div></div><p>${g.desc[S.lang]}</p><a class="btn gold wide" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${ICONS.pin} ${title.go}</a></article>`;
    }).join('');
    const extra = S.lang === 'ar'
      ? '<section class="gate-note"><h3>منافذ ومسارات مهمة أخرى</h3><p><b>باب السلام:</b> يذكره دليل الوزارة ضمن المداخل المؤدية إلى صحن المطاف.</p><p><b>جسور الشبيكة وأجياد والأرقم:</b> مسارات للوصول إلى المطاف من الطابق الأول.</p><p><b>باب الصفا وباب النبي وباب المروة وجسر المروة:</b> منافذ للخروج من منطقة المسعى وفق توجيهات الهيئة.</p></section>'
      : S.lang === 'fr'
        ? '<section class="gate-note"><h3>Autres accès et passages utiles</h3><p><b>Bab as-Salam :</b> cité par le guide du ministère parmi les accès à la zone du Tawaf.</p><p><b>Ponts d’Al-Shubaika, Ajyad et Al-Arqam :</b> passages vers le Tawaf depuis le premier étage.</p><p><b>Portes As-Safa, An-Nabi, Al-Marwah et pont Al-Marwah :</b> sorties depuis la zone du Sa’i selon les consignes de l’Autorité.</p></section>'
        : '<section class="gate-note"><h3>Other useful entrances and routes</h3><p><b>Bab as-Salam:</b> listed by the Ministry guide as an access to the Tawaf area.</p><p><b>Al-Shubaika, Ajyad and Al-Arqam bridges:</b> routes to the Tawaf area from the first floor.</p><p><b>As-Safa, An-Nabi and Al-Marwah gates and Al-Marwah Bridge:</b> exits from the Sa’i area according to Authority directions.</p></section>';
    const warning = title.warning;
    const sources = '<p class="meta gate-sources">' + title.sources + ' : <a class="link" href="https://haj.gov.sa/-/media/Project/HAJJ/Awareness-Guides/UMRAH-VISIT-GUIDE/Arabic/AR-Umrah-Visit-Guide.pdf" target="_blank" rel="noopener">وزارة الحج والعمرة</a> · <a class="link" href="https://www.spa.gov.sa/en/N2384949" target="_blank" rel="noopener">وكالة الأنباء السعودية</a></p>';
    return `<div class="top"><a class="iconbtn" href="#city/makkah" aria-label="${t('back')}">${ICONS.back}</a><h2>${title.heading}</h2></div><p class="meta">${title.intro}</p><div class="gate-list">${cards}</div>${extra}<p class="warn">${warning}</p>${sources}`;
  },
  map() {
    const tile = (city, sub) => '<a class="dest ' + city + '" href="#mapcity/' + city + '"><div class="dest-in"><span class="dest-ar" lang="ar">' + STR[city].ar + '</span><span class="dest-fr">' + STR[city].fr + '</span><small>' + esc(t(sub)) + '</small><em>' + num((S.bank[city]?.places || []).length) + ' ' + t('places') + '</em>' + coverCredit(city) + '</div></a>';
    const intro = S.lang === 'ar' ? 'اختر المدينة لعرض الأماكن وفتحها مباشرة في خرائط Google.' : S.lang === 'fr' ? 'Choisissez une ville, puis un lieu pour l’ouvrir directement dans Google Maps.' : 'Choose a city, then a place to open it directly in Google Maps.';
    return '<h2>' + t('mapTitle') + '</h2><p class="meta">' + intro + '</p><div class="dests">' + tile('makkah', 'makkahSub') + tile('madinah', 'madinahSub') + '</div>';
  },
  mapcity(c) {
    if (!CITIES.includes(c)) return '<p class="empty">' + t('empty') + '</p>';
    const places = S.bank[c]?.places || [];
    const openLabel = S.lang === 'ar' ? 'افتح في خرائط Google' : S.lang === 'fr' ? 'Ouvrir dans Google Maps' : 'Open in Google Maps';
    const cards = places.map((p) => {
      const query = p.lat != null && p.lon != null ? p.lat + ',' + p.lon : nm(p) + ' ' + (c === 'makkah' ? 'Makkah' : 'Madinah');
      const url = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
      return '<a class="pcard" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(openLabel + ': ' + nm(p)) + '">' + thumb(p) + '<div class="pbody"><h3>' + esc(nm(p)) + '</h3><p class="meta">' + esc(pdesc(p) || t(p.cat)) + '</p><span class="chip">' + ICONS.route + ' ' + openLabel + '</span></div></a>';
    }).join('');
    return '<div class="top"><a class="iconbtn" href="#map" aria-label="' + t('back') + '">' + ICONS.back + '</a><h2>' + STR[c].ar + ' — ' + STR[c].fr + '</h2></div><div class="plist">' + (cards || '<p class="empty">' + t('empty') + '</p>') + '</div>';
  },
  hotel() {
    const c = hotelCity(), h = S.hotels[c] || {};
    const field = (k, label, max) => `<label>${label}<input name="${k}" maxlength="${max}" dir="auto" value="${esc(h[k] || '')}"></label>`;
    return `<h2>${t('hotel')}</h2>
    <div class="seg2">${CITIES.map((x) => `<button class="btn${c === x ? ' gold' : ''}" data-act="hotel-city" data-id="${x}" aria-pressed="${c === x}">${t(x)}</button>`).join('')}</div>
    <div class="card">
      ${h.coord
        ? `<button class="btn gold big" data-act="hotel-back">${t('hotelBack')}</button><div id="back">${backInfo()}</div>
           <p class="meta">${t('hotelSaved')} ${new Date(h.savedAt).toLocaleString(S.lang)} (${t('accuracy')} ± ${h.accuracy} m)</p>`
        : `<p class="warn">${t('hotelNone')}</p>`}
      <button class="btn big${h.coord ? '' : ' gold'}" data-act="hotel-here">${t('hotelHere')}</button>
    </div>
    <form id="hotelform" data-city="${c}" class="card stack">${field('name', t('hotelName'), 100)}${field('address', t('hotelAddr'), 200)}${field('room', t('hotelRoom'), 20)}</form>
    <div class="actions">
      <button class="btn gold" data-act="hotel-taxi">${t('hotelTaxi')}</button>
      <button class="btn" data-act="hotel-delete">${t('hotelDelete')}</button>
    </div>
    <p class="meta">${t('hotelNote')}</p>`;
  },
  sos() {
    const v = S.sos;
    const field = (k, label, extra = 'dir="auto" maxlength="200"') => `<label>${label}<input name="${k}" ${extra} value="${esc(v[k] || '')}"></label>`;
    const contact = (k, label) => `<fieldset><legend>${label}</legend>${field(k + 'Name', t('sosContact'))}${field(k + 'Phone', t('sosPhone'), 'type="tel" dir="ltr" maxlength="25"')}<div id="call-${k}">${callButton(k)}</div></fieldset>`;
    return `<h2>${t('sos')}</h2>
    <a class="btn big sos" href="tel:911">911 · ${t('sosCall')}</a>
    <a class="btn big" href="tel:937">937 · ${t('sosHealth')}</a>
    <button class="btn gold big" data-act="sos-show">${t('sosShow')}</button>
    <form id="sosform" class="card stack"><h3>${t('sosCard')}</h3><p class="meta">${t('sosAuto')}</p>
      ${field('name', t('sosName'))}
      <label>${t('sosBlood')}<select name="blood" dir="ltr">${['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((g) => `<option value="${g}"${g === (v.blood || '') ? ' selected' : ''}>${g || '—'}</option>`).join('')}</select></label>
      ${field('allergy', t('sosAllergy'))}${field('illness', t('sosIllness'))}${field('drugs', t('sosDrugs'))}
      ${contact('leader', t('sosLeader'))}${contact('agency', t('sosAgency'))}${contact('family', t('sosFamily'))}
    </form>
    <div class="actions"><button class="btn" data-act="sos-delete">${t('sosDelete')}</button></div>`;
  },
  favs() {
    const fs = S.favs.map(place).filter(Boolean);
    return `<h2>${t('favs')}</h2><div class="plist">${fs.map(placeCard).join('') || `<p class="empty">${t('emptyFav')}</p>`}</div>`;
  },
  guide() {
    return `<h2>${t('guide')}</h2><p class="warn">${t('guideReview')}</p>
    <ol class="list steps">${GUIDE.map((s, i) => {
      const x = s[S.lang], done = S.steps.includes(s.id);
      return `<li class="card${done ? ' is-done' : ''}"><h3><span class="num">${num(i + 1)}</span> ${esc(x.name)}</h3><p>${esc(x.desc)}</p>
        ${(s.dua || []).map((d) => `<blockquote><p class="ar" lang="ar" dir="rtl">${d.ar}</p><cite>${esc(d.ref)}</cite></blockquote>`).join('')}
        <label class="check"><input type="checkbox" data-step="${s.id}"${done ? ' checked' : ''}> ${t('done')}</label></li>`;
    }).join('')}</ol><button class="btn" data-act="reset">${t('reset')}</button>
    <h2>${t('official')}</h2><div class="actions">${OFFICIAL.map((o) => ext(o.url, esc(o[S.lang]))).join('')}</div>
    <p class="meta">${t('source')} : ${GUIDE_SOURCES.map((s) => ext(s.url, esc(s.name), 'link')).join(' · ')} (${CONSULTED})</p>`;
  },
  plan() {
    const items = [...S.plan].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '').localeCompare(b.time || ''));
    let day = null;
    const rows = items.map((it) => {
      const p = place(it.place); if (!p) return '';
      const head = it.date !== day ? `<h3 class="day">${esc(it.date || t('noDate'))}</h3>` : ''; day = it.date;
      return `${head}<article class="card"><h3>${esc(it.time || '')} ${esc(nm(p))}</h3>${it.note ? `<p>${esc(it.note)}</p>` : ''}
        <div class="actions"><a class="btn" href="#place/${esc(p.id)}">${t('back')}</a><button class="btn" data-act="plan-edit" data-id="${it.id}">${t('date')} / ${t('note')}</button><button class="btn" data-act="plan-del" data-id="${it.id}">${t('remove')}</button></div></article>`;
    }).join('');
    return `<h2>${t('plan')}</h2>${rows ? `<div class="list">${rows}</div><button class="btn gold" data-act="plan-share">${ICONS.share} ${t('share')}</button>` : `<p class="empty">${t('emptyPlan')}</p>`}`;
  }
};

function drawPlan() {
  const cv = $('#plan'); if (!cv) return;
  const c = S.mapCity || 'makkah', ctx = cv.getContext('2d'), W = cv.width, R = S.mapZoom;
  const dark = S.theme === 'dark', o = S.pos && distanceM([S.pos.lat, S.pos.lon], [center(c).lat, center(c).lon]) < 30000 ? S.pos : center(c);
  const cs = getComputedStyle(document.documentElement), ink = cs.getPropertyValue('--ink').trim(), gold = '#E5BD68';
  ctx.clearRect(0, 0, W, W); ctx.fillStyle = dark ? '#0d1b30' : '#ece8dc'; ctx.fillRect(0, 0, W, W);
  const sc = (W / 2 - 24) / R; ctx.strokeStyle = dark ? '#27405f' : '#cfc8b3'; ctx.fillStyle = ink; ctx.font = '22px sans-serif'; ctx.lineWidth = 2;
  for (const f of [0.25, 0.5, 1]) { ctx.beginPath(); ctx.arc(W / 2, W / 2, R * f * sc, 0, 7); ctx.stroke(); ctx.fillText(fmtDist(R * f), W / 2 + 6, W / 2 - R * f * sc + 22); }
  ctx.fillText(t('north'), W / 2 - 6, 24);
  S.mapHits = [];
  for (const p of S.bank[c]?.places || []) {
    if (p.lat == null || (S.mapCat !== 'all' && p.cat !== S.mapCat)) continue;
    const dy = (o.lat - p.lat) * 111320, dx = (p.lon - o.lon) * 111320 * Math.cos(o.lat * Math.PI / 180);
    if (Math.hypot(dx, dy) > R) continue;
    const x = W / 2 + dx * sc, y = W / 2 + dy * sc;
    ctx.fillStyle = p.cat === 'landmarks' || p.cat === 'mosques' ? gold : '#4fa3d9'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill();
    if (p.cat === 'landmarks') { ctx.fillStyle = ink; ctx.font = '20px sans-serif'; ctx.fillText(nm(p).slice(0, 22), x + 12, y + 6); }
    S.mapHits.push({ x, y, id: p.id });
  }
  ctx.fillStyle = '#e0483c'; ctx.beginPath(); ctx.arc(W / 2, W / 2, 8, 0, 7); ctx.fill();
}

const share = async (text) => {
  try { if (window.AndroidShare) return window.AndroidShare.share(text); if (navigator.share) return await navigator.share({ text }); await navigator.clipboard.writeText(text); toast(t('copied')); } catch { /* annulé */ }
};
function geoWelcome(state, message = '') {
  let box = document.getElementById('geo-welcome');
  if (!box) {
    const style = document.createElement('style');
    style.id = 'geo-welcome-style';
    style.textContent = `
      #geo-welcome{position:fixed;inset:0;z-index:100000;background:rgba(3,28,20,.78);display:grid;place-items:center;padding:22px;backdrop-filter:blur(7px)}
      #geo-welcome[hidden]{display:none}
      #geo-welcome .gw-card{width:min(100%,390px);background:#0f4a35;color:#f7f4ec;border:1px solid rgba(229,189,104,.55);border-radius:22px;padding:26px 22px;text-align:center;box-shadow:0 20px 60px #0008}
      #geo-welcome .gw-pin{font-size:38px;color:#e5bd68;margin-bottom:10px}
      #geo-welcome h2{font-size:21px;margin:4px 0 12px}
      #geo-welcome p{line-height:1.8;color:#d5deeb;margin:0 0 18px}
      #geo-welcome button{width:100%;border:0;border-radius:12px;padding:13px 16px;font:inherit;font-weight:700;background:#e5bd68;color:#081426;cursor:pointer}
      #geo-welcome button:disabled{opacity:.8;cursor:default}
      #geo-welcome .gw-later{background:transparent;color:#d5deeb;border:1px solid #3f9170;margin-top:9px}
    `;
    document.head.append(style);
    box = document.createElement('div');
    box.id = 'geo-welcome';
    box.dir = 'rtl';
    document.body.append(box);
    box.addEventListener('click', (e) => {
      const action = e.target.closest('[data-geo-welcome]');
      if (!action) return;
      if (action.dataset.geoWelcome === 'close') box.hidden = true;
      if (action.dataset.geoWelcome === 'retry') { geoWelcome('loading'); locate(); }
      if (action.dataset.geoWelcome === 'later') box.hidden = true;
    });
  }
  const ar = S.lang === 'ar';
  const title = state === 'done' ? (ar ? 'تم تحديد موقعك بنجاح' : 'Location found') : state === 'error' ? (ar ? 'تعذر تحديد موقعك' : 'Could not find your location') : (ar ? 'تحديد موقعك' : 'Finding your location');
  const body = state === 'done' ? (ar ? 'أصبح بإمكان رفيق الحرمين عرض الأماكن الأقرب إليك ومواقيت الصلاة حسب موقعك.' : 'Nearby places and local prayer times are ready.') : state === 'error' ? (message || (ar ? 'تحقق من تفعيل GPS والسماح للتطبيق باستخدام الموقع.' : 'Check GPS and location permission.')) : (ar ? 'نحدد موقعك الآن لعرض الأماكن الأقرب إليك ومواقيت الصلاة بدقة.' : 'We are locating you to show nearby places and local prayer times.');
  const button = state === 'done' ? (ar ? 'متابعة' : 'Continue') : state === 'error' ? (ar ? 'إعادة المحاولة' : 'Try again') : (ar ? 'جارٍ تحديد الموقع…' : 'Locating…');
  box.innerHTML = `<div class="gw-card"><div class="gw-pin">⌖</div><h2>${title}</h2><p>${body}</p><button data-geo-welcome="${state === 'done' ? 'close' : state === 'error' ? 'retry' : 'wait'}" ${state === 'loading' ? 'disabled' : ''}>${button}</button>${state === 'error' ? `<button class="gw-later" data-geo-welcome="later">${ar ? 'المتابعة دون تحديد الموقع' : 'Continue without location'}</button>` : ''}</div>`;
  box.hidden = false;
}
function locate() {
  if (!navigator.geolocation) {
    S.posMsg = S.lang === 'ar' ? 'خدمة تحديد الموقع غير متاحة على هذا الجهاز.' : t('geoError');
    return render();
  }
  if (S.locating) return;
  S.geoAttempted = true; S.locating = true; S.posMsg = S.lang === 'ar' ? 'جارٍ تحديد موقعك…' : t('myPos'); render();
  navigator.geolocation.getCurrentPosition(async (g) => {
    S.pos = { lat: g.coords.latitude, lon: g.coords.longitude };
    S.posMsg = ''; S.locating = false;
    await loadPrayerTimes(); geoWelcome('done'); render();
  }, (err) => {
    S.locating = false;
    S.posMsg = S.lang === 'ar'
      ? (err?.code === 1 ? 'لم يُسمح للتطبيق بالوصول إلى الموقع. اسمح بإذن الموقع من إعدادات الهاتف ثم أعد المحاولة.'
        : err?.code === 2 ? 'تعذر تحديد الموقع. فعّل GPS وتأكد من توفر إشارة الموقع.'
        : 'استغرق تحديد الموقع وقتًا طويلًا. فعّل GPS وحاول مرة أخرى.')
      : t('geoError');
    geoWelcome('error', S.posMsg); render();
  }, { enableHighAccuracy: false, timeout: 30000, maximumAge: 300000 });
}


const DRAWER_GROUPS = [
  { title: 'التطبيق', items: [
    ['home','الرئيسية','home'],
    ['hotel','فندقي','hotels'],
    ['sos','الطوارئ','medical']
  ]},
  { title: 'الخدمات الأساسية', items: [
    ['prayer','القبلة','prayer'],
    ['map','الخريطة والأماكن','map'],
    ['gates','أبواب المسجد الحرام','gates']
  ]},
  { title: 'مكة المكرمة', city: 'makkah', items: [
    ['city/makkah','جميع أماكن مكة','landmarks'],
    ['list/makkah/landmarks','المعالم والأماكن المهمة','landmarks'],
    ['list/makkah/info','معلومات وخدمات عامة','info'],
    ['list/makkah/mosques','المساجد','mosques'],
    ['list/makkah/hotels','الفنادق','hotels'],
    ['list/makkah/restaurants','المطاعم','restaurants'],
    ['list/makkah/shops','المتاجر والأسواق','shops'],
    ['list/makkah/pharmacy','الصيدليات','pharmacy'],
    ['list/makkah/medical','الخدمات الطبية','medical'],
    ['list/makkah/toilets','دورات المياه','toilets'],
    ['list/makkah/water','مياه الشرب والوضوء','water'],
    ['list/makkah/transport','النقل والمواصلات','transport']
  ]},
  { title: 'المدينة المنورة', city: 'madinah', items: [
    ['city/madinah','جميع أماكن المدينة','landmarks'],
    ['list/madinah/landmarks','المعالم والأماكن المهمة','landmarks'],
    ['list/madinah/info','معلومات وخدمات عامة','info'],
    ['list/madinah/mosques','المساجد','mosques'],
    ['list/madinah/hotels','الفنادق','hotels'],
    ['list/madinah/restaurants','المطاعم','restaurants'],
    ['list/madinah/shops','المتاجر والأسواق','shops'],
    ['list/madinah/pharmacy','الصيدليات','pharmacy'],
    ['list/madinah/medical','الخدمات الطبية','medical'],
    ['list/madinah/toilets','دورات المياه','toilets'],
    ['list/madinah/water','مياه الشرب والوضوء','water'],
    ['list/madinah/transport','النقل والمواصلات','transport']
  ]},
  { title: 'العبادات والتنظيم الشخصي', items: [
    ['duas','الأدعية والأذكار','book'],
    ['guide','دليل المناسك','landmarks'],
    ['favs','الأماكن المفضلة','heart'],
    ['plan','خطتي وجدولي','plan']
  ]},
];
function drawDrawer() {
  const host = $('#drawer-links');
  if (!host) return;
  host.innerHTML = DRAWER_GROUPS.map(group => {
    const links = group.items.map(([route,label,ico]) =>
      '<a class="drawer-link" href="#' + route + '">' + (ICONS[ico] || ICONS.info) + '<span>' + label + '</span></a>'
    ).join('');
    const active = group.city && detectedCity() === group.city;
    return '<details class="drawer-city">' +
      '<summary>' + group.title + (active ? '<small>موقعك الحالي</small>' : '') + '<i>⌄</i></summary>' +
      '<div class="drawer-city-items">' + links + '</div></details>';
  }).join('');
}

function render() {
  qiblaAligned = false; alignCount = 0;
  document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr'; document.documentElement.dataset.theme = S.theme;
  document.documentElement.dataset.size = S.size;
  const [r, a, b] = location.hash.slice(1).split('/'); const route = r || 'home';
  const fn = { home: () => V.home(), city: () => V.city(a), list: () => V.list(a, b), place: () => V.place(decodeURIComponent(a || '')), map: () => V.map(), mapcity: () => V.mapcity(a), gates: () => V.gates(), prayer: () => V.prayer(), duas: () => V.duas(), favs: () => V.favs(), hotel: () => V.hotel(), sos: () => V.sos(), guide: () => V.guide(), plan: () => V.plan() }[route] || (() => V.home());
  drawDrawer();
  $('#view').innerHTML = fn(); $('#view').classList.remove('in'); void $('#view').offsetWidth; $('#view').classList.add('in');
  $('#brand').textContent = t('app'); $('#theme').innerHTML = S.theme === 'dark' ? '☀' : '☾'; $('#lang').value = S.lang;
  const off = $('#off'); off.hidden = navigator.onLine; off.textContent = t('offline');
  if (route === 'map') drawPlan();
  if ((route === 'home' || route === 'prayer') && !S.pos && !S.locating && !S.geoAttempted) locate();
  if ((route === 'home' || route === 'prayer') && S.pos && !S.prayerData && !S.prayerError) loadPrayerTimes().then(render);
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = t(e.dataset.t); });
}
let lastRoute = '';
addEventListener('hashchange', () => { const key = location.hash.split('/').slice(0, 3).join('/'); if (key !== lastRoute) S.f = { ...S.f, q: '', n: 40, price: '', stars: '', sector: '', wheelchair: false, wifi: false, radius: 'all' }; lastRoute = key; render(); scrollTo(0, 0); });
addEventListener('online', render); addEventListener('offline', render);

const ACT = {
  'hotel-city'(id) { S.hotelCity = id; S.back = null; render(); },
  async 'hotel-here'() {
    const city = hotelCity();
    if (S.hotels[city]?.coord && !confirm(t('hotelReplace'))) return;
    toast(t('locating'));
    try {
      const g = await fix();
      saveHotel(city, { coord: g.coord, accuracy: g.accuracy, savedAt: Date.now() });
      S.back = null; if (location.hash === '#hotel') render();
      toast(g.accuracy > 100 ? t('weakGps') : t('save') + ' ✓');
    } catch { toast(t('geoError')); }
  },
  async 'hotel-back'() {
    const req = { city: hotelCity(), loading: true };
    S.back = req;
    const show = () => { const el = $('#back'); if (el) el.innerHTML = backInfo(); };
    show();
    let res;
    try { res = { city: req.city, ...(await fix()) }; } catch { res = { city: req.city, error: true }; }
    if (S.back !== req) return;
    S.back = res; show();
  },
  'hotel-taxi'() {
    const c = hotelCity(), h = S.hotels[c] || {};
    showSheet(`<p lang="ar">أرجو إيصالي إلى هذا الفندق</p><p class="taxi-name" dir="auto">${esc(h.name || '')}</p><p dir="auto">${esc(h.address || '')}</p><p lang="ar">${STR[c].ar}</p>`);
  },
  'hotel-delete'() {
    if (!confirm(t('hotelConfirm'))) return;
    const rest = { ...S.hotels }; delete rest[hotelCity()];
    S.hotels = rest; store.set('hotels', rest); S.back = null; render();
  },
  'sos-show'() { showSheet(sosSheet()); },
  'sos-delete'() { if (!confirm(t('sosConfirm'))) return; S.sos = {}; store.set('sos', S.sos); render(); },
  locate, compass() { startCompass(); }, async 'refresh-prayer'() { await loadPrayerTimes(); render(); }, more() { S.f.n += 40; render(); },
  fav(id) { S.favs = S.favs.includes(id) ? S.favs.filter((x) => x !== id) : [...S.favs, id]; store.set('favs', S.favs); render(); },
  copy(_, el) { navigator.clipboard?.writeText(el.dataset.v).then(() => toast(t('copied')), () => {}); },
  'share-place'(id) { const p = place(id); share([nm(p), p.lat != null ? `${p.lat}, ${p.lon}` : '', p.lat != null ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.lat},${p.lon}`)}` : ''].filter(Boolean).join('\n')); },
  'plan-add'(id) { openEditor({ id: null, place: id }); },
  'plan-edit'(id) { openEditor(S.plan.find((x) => x.id === id)); },
  'plan-del'(id) { S.plan = S.plan.filter((x) => x.id !== id); store.set('plan', S.plan); render(); },
  'plan-share'() { share([t('plan'), ...S.plan.map((i) => `${i.date || ''} ${i.time || ''} ${nm(place(i.place) || {})}${i.note ? ' : ' + i.note : ''}`.trim())].join('\n')); },
  reset() { S.steps = []; store.set('steps', []); render(); scrollTo(0, 0); },
  async onlinemap() {
    const box = $('#olmap'), msg = $('#olmsg'); msg.hidden = false; msg.textContent = t('onlineMapNote');
    if (!navigator.onLine) { msg.textContent = t('mapFail') + ' ' + t('onlineMapNote'); return; }
    try {
      const load = (tag, attrs) => new Promise((ok, ko) => { const e = document.createElement(tag); Object.assign(e, attrs); e.onload = ok; e.onerror = ko; document.head.append(e); });
      if (!window.maplibregl) { await load('link', { rel: 'stylesheet', href: 'vendor/maplibre-gl.css' }); await load('script', { src: 'vendor/maplibre-gl.js' }); }
      box.hidden = false; $('#plan').hidden = true;
      const c = S.mapCity || 'makkah', o = center(c);
      try { maplibregl.setRTLTextPlugin('vendor/rtl-text.js', true); } catch { /* déjà chargé */ }
      const m = new maplibregl.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/liberty', center: [o.lon, o.lat], zoom: 14 });
      m.on('error', () => { msg.textContent = t('mapFail'); });
      for (const p of S.bank[c]?.places || []) if (p.lat != null && (S.mapCat === 'all' || p.cat === S.mapCat)) {
        const el = document.createElement('button'); el.className = 'mk'; el.setAttribute('aria-label', nm(p)); el.onclick = () => { location.hash = 'place/' + encodeURIComponent(p.id); };
        new maplibregl.Marker({ element: el }).setLngLat([p.lon, p.lat]).addTo(m);
      }
    } catch { msg.textContent = t('mapFail'); }
  },
  mapcity(c) { S.mapCity = c; render(); },
  zoom(_, el) { const z = [250, 500, 1000, 2000, 5000, 8000]; const i = Math.max(0, Math.min(z.length - 1, z.indexOf(S.mapZoom) + Number(el.dataset.d))); S.mapZoom = z[i]; render(); }
};
function openEditor(v) {
  S.editing = v; const d = $('#editor'); d.querySelector('h3').textContent = nm(place(v.place) || {});
  for (const k of ['date', 'time', 'note']) d.querySelector(`[name=${k}]`).value = v[k] || '';
  d.showModal();
}
document.addEventListener('click', (e) => {
  if (e.target.closest('#menu-toggle')) {
    const drawer = $('#drawer-backdrop'); drawer.hidden = !drawer.hidden;
    $('#menu-toggle').setAttribute('aria-expanded', String(!drawer.hidden)); return;
  }
  if (e.target.closest('#menu-close') || e.target.id === 'drawer-backdrop' || e.target.closest('#drawer a')) {
    $('#drawer-backdrop').hidden = true; $('#menu-toggle').setAttribute('aria-expanded', 'false');
    if (e.target.closest('#drawer a')) return;
  }

  const el = e.target.closest('[data-act]'); if (el) { ACT[el.dataset.act]?.(el.dataset.id, el); return; }
  if (e.target.closest('#textsize')) {
    S.size = (S.size + 1) % 3; store.set('size', S.size); document.documentElement.dataset.size = S.size;
    toast([['خط عادي', 'Texte normal', 'Normal text'], ['خط كبير', 'Grand texte', 'Large text'], ['خط كبير جدًا', 'Très grand texte', 'Extra large text']][S.size][['ar', 'fr', 'en'].indexOf(S.lang)]);
    return;
  }
  if (e.target.closest('#theme')) { S.theme = S.theme === 'dark' ? 'light' : 'dark'; store.set('theme', S.theme); render(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#drawer-backdrop').hidden) { $('#drawer-backdrop').hidden = true; $('#menu-toggle').setAttribute('aria-expanded', 'false'); } });
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'lang') { S.lang = el.value; store.set('lang', S.lang); render(); }
  else if (el.dataset.step) { S.steps = el.checked ? [...new Set([...S.steps, el.dataset.step])] : S.steps.filter((x) => x !== el.dataset.step); store.set('steps', S.steps); el.closest('li').classList.toggle('is-done', el.checked); }
  else if (el.dataset.f === 'mapcat') { S.mapCat = el.value; render(); }
  else if (el.dataset.f) { S.f[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; S.f.n = 40; render(); }
});
document.body.insertAdjacentHTML('beforeend', '<dialog id="sheet"><form method="dialog"><div class="sheet-text" dir="rtl"></div><button class="btn gold" value="close"></button></form></dialog>');
document.addEventListener('input', (e) => {
  const el = e.target, form = el.form?.id;
  if (form === 'hotelform') saveHotel(el.form.dataset.city, { [el.name]: el.value });
  if (form === 'sosform') {
    S.sos = { ...S.sos, [el.name]: el.value }; store.set('sos', S.sos);
    if (el.name.endsWith('Phone')) { const k = el.name.slice(0, -5); $('#call-' + k).innerHTML = callButton(k); }
  }
});
document.addEventListener('submit', (e) => { if (e.target.id === 'hotelform' || e.target.id === 'sosform') e.preventDefault(); });
let qt;
document.addEventListener('input', (e) => {
  if (e.target.id !== 'q') return; S.f.q = e.target.value; clearTimeout(qt);
  qt = setTimeout(() => { const pos = e.target.selectionStart; render(); const q = $('#q'); q.focus(); q.setSelectionRange(pos, pos); }, 250);
});
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (f.dataset.search) { e.preventDefault(); S.f.q = f.q.value; location.hash = `list/${f.dataset.search}/search`; }
  if (f.dataset.review) {
    e.preventDefault(); const id = f.dataset.review; const v = new FormData(f);
    (S.reviews[id] = S.reviews[id] || []).unshift({ stars: Number(v.get('stars')), text: String(v.get('text') || '').trim(), at: new Date().toISOString() });
    store.set('reviews', S.reviews); toast(t('publish') + ' ✓'); render();
  }
});
$('#editor').addEventListener('close', () => {
  const d = $('#editor'); if (d.returnValue !== 'save' || !S.editing) return;
  const v = { date: d.querySelector('[name=date]').value, time: d.querySelector('[name=time]').value, note: d.querySelector('[name=note]').value.trim() };
  if (S.editing.id) Object.assign(S.plan.find((x) => x.id === S.editing.id), v); else S.plan.push({ id: Date.now().toString(36), place: S.editing.place, ...v });
  store.set('plan', S.plan); toast(t('save') + ' ✓'); if (location.hash.startsWith('#plan')) render();
});
$('#plan-canvas-hook')?.remove();
document.addEventListener('click', (e) => {
  if (e.target.id !== 'plan') return; const cv = e.target, r = cv.getBoundingClientRect(), k = cv.width / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
  const h = S.mapHits.map((m) => ({ ...m, d: Math.hypot(m.x - x, m.y - y) })).filter((m) => m.d < 26).sort((a, b) => a.d - b.d)[0];
  if (h) location.hash = 'place/' + encodeURIComponent(h.id);
});
S.mapCity = 'makkah';
store.set('lang', 'ar');
setInterval(() => { if (location.hash.startsWith('#prayer') && S.prayerData) render(); }, 60000);
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !location.hostname.includes('appassets')) navigator.serviceWorker.register('sw.js').catch(() => {});
loadBank().then(() => { lastRoute = location.hash.split('/').slice(0, 3).join('/'); geoWelcome('loading'); locate(); render(); });
