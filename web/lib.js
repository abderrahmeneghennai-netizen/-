// Fonctions pures, testées par tests/unit.test.js
export function distanceM(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Direction de a vers b : un des 8 points cardinaux.
export function direction(a, b) {
  const r = Math.PI / 180, dLon = (b[1] - a[1]) * r;
  const y = Math.sin(dLon) * Math.cos(b[0] * r);
  const x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos(dLon);
  const deg = (Math.atan2(y, x) / r + 360) % 360;
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8];
}
// Numéro à composer : chiffres arabes (٠-٩, ۰-۹) convertis, le reste retiré.
export const dialNumber = (n) => String(n || '').replace(/[٠-٩۰-۹]/g, (d) => d.charCodeAt(0) & 15).replace(/[^+\d]/g, '');

// gratuit / payant / sous conditions / inconnu : jamais déduit sans indication dans la source.
export function priceClass(tags) {
  const fee = (tags.fee || '').toLowerCase();
  if (tags['fee:conditional'] || ['donation', 'customers'].includes(fee) || tags.access === 'customers') return 'conditional';
  if (fee === 'no') return 'free';
  if (fee === 'yes' || (tags.charge && fee === '')) return 'paid';
  return 'unknown';
}

export const CATEGORIES = {
  mosques: ['["amenity"="place_of_worship"]["religion"="muslim"]'],
  hotels: ['["tourism"~"^(hotel|hostel|apartment|guest_house|motel)$"]'],
  restaurants: ['["amenity"~"^(restaurant|cafe|fast_food)$"]'],
  shops: ['["shop"~"^(supermarket|bakery|convenience|mall)$"]', '["amenity"="marketplace"]'],
  pharmacy: ['["amenity"="pharmacy"]'],
  medical: ['["amenity"~"^(hospital|clinic|doctors)$"]', '["emergency"="first_aid_station"]'],
  toilets: ['["amenity"="toilets"]'],
  water: ['["amenity"="drinking_water"]'],
  transport: ['["highway"="bus_stop"]', '["amenity"~"^(bus_station|taxi)$"]', '["railway"="station"]'],
  info: ['["tourism"="information"]["information"="office"]']
};

export function overpassQuery(cat, center, radius, limit = 300, timeout = 25) {
  const parts = CATEGORIES[cat].map((f) => `nwr${f}(around:${radius},${center[0]},${center[1]});`).join('');
  return `[out:json][timeout:${timeout}];(${parts});out center ${limit};`;
}

export function parseElements(json, center, lang) {
  return (json.elements || []).map((e) => {
    const t = e.tags || {};
    const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
    if (lat == null || lon == null) return null;
    const stars = parseInt(t.stars, 10);
    return {
      id: e.type + '/' + e.id,
      name: t['name:' + lang] || t.name || t['name:en'] || '',
      coord: [lat, lon],
      distance: distanceM(center, [lat, lon]),
      price: priceClass(t),
      stars: stars >= 1 && stars <= 5 ? stars : null,
      kind: t.tourism || t.amenity || t.shop || t.emergency || t.railway || t.highway || '',
      phone: t.phone || t['contact:phone'] || null,
      website: safeUrl(t.website || t['contact:website']),
      hours: t.opening_hours || null,
      wheelchair: t.wheelchair || null,
      wifi: t.internet_access === 'wlan' || t.internet_access === 'yes',
      sector: t['addr:suburb'] || t['addr:district'] || t['is_in:suburb'] || null,
      address: [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ') || null
    };
  }).filter(Boolean).sort((a, b) => a.distance - b.distance);
}

export function safeUrl(u) {
  if (!u) return null;
  const s = /^https?:\/\//i.test(u) ? u : 'https://' + u;
  try { const x = new URL(s); return x.hostname.includes('.') ? x.href : null; } catch { return null; }
}

export function filterResults(list, f) {
  return list.filter((x) =>
    (!f.price || x.price === f.price) &&
    (!f.stars || x.stars === Number(f.stars)) &&
    (!f.wheelchair || x.wheelchair === 'yes') &&
    (!f.wifi || x.wifi) &&
    (!f.sector || x.sector === f.sector) &&
    (!f.q || x.name.toLowerCase().includes(f.q.toLowerCase())));
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Réduit un élément OSM aux seules étiquettes utilisées par l'application (banque embarquée plus légère).
export const KEEP = ['name', 'name:ar', 'name:en', 'name:fr', 'fee', 'fee:conditional', 'charge', 'access', 'stars', 'phone', 'contact:phone', 'website', 'contact:website', 'opening_hours', 'wheelchair', 'internet_access', 'addr:suburb', 'addr:district', 'is_in:suburb', 'addr:housenumber', 'addr:street', 'tourism', 'amenity', 'shop', 'emergency', 'railway', 'highway'];
export function compactElement(e) {
  const tags = {};
  for (const k of KEEP) if (e.tags?.[k] != null) tags[k] = e.tags[k];
  const o = { type: e.type, id: e.id, tags };
  if (e.lat != null) { o.lat = +e.lat.toFixed(6); o.lon = +e.lon.toFixed(6); }
  else if (e.center) o.center = { lat: +e.center.lat.toFixed(6), lon: +e.center.lon.toFixed(6) };
  return o;
}

export const normalize = (s) => String(s ?? '').normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[\u0300-\u036f]/g, '').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase().trim();

export function classify(t) {
  const a = t.amenity, s = t.shop, tr = t.tourism;
  if (a === 'pharmacy') return 'pharmacy';
  if (['hospital', 'clinic', 'doctors'].includes(a) || t.emergency === 'first_aid_station') return 'medical';
  if (a === 'toilets') return 'toilets';
  if (a === 'drinking_water') return 'water';
  if (a === 'place_of_worship' && t.religion === 'muslim') return 'mosques';
  if (['hotel', 'hostel', 'apartment', 'guest_house', 'motel'].includes(tr)) return 'hotels';
  if (['restaurant', 'cafe', 'fast_food'].includes(a)) return 'restaurants';
  if (['supermarket', 'bakery', 'convenience', 'mall'].includes(s) || a === 'marketplace') return 'shops';
  if (tr === 'information') return 'info';
  if (['bus_station', 'taxi'].includes(a) || t.highway === 'bus_stop' || t.railway === 'station') return 'transport';
  return null;
}

const UNNAMED_OK = ['toilets', 'water', 'transport'];
// Élément OpenStreetMap -> fiche de la banque. Rien n'est ajouté qui ne soit dans la source.
export function toRecord(e) {
  const t = e.tags || {}, cat = classify(t);
  const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
  if (!cat || lat == null || lon == null) return null;
  const name = { ar: t['name:ar'] || null, fr: t['name:fr'] || null, en: t['name:en'] || null, x: t.name || null };
  if (!UNNAMED_OK.includes(cat) && !(name.ar || name.fr || name.en || name.x)) return null;
  const stars = parseInt(t.stars, 10);
  const r = {
    id: 'osm-' + e.type[0] + e.id, cat, sub: t.amenity || t.tourism || t.shop || t.highway || t.railway || '', name,
    lat: +lat.toFixed(6), lon: +lon.toFixed(6), stars: stars >= 1 && stars <= 5 ? stars : null, price: priceClass(t),
    phone: t.phone || t['contact:phone'] || null, web: safeUrl(t.website || t['contact:website']), hours: t.opening_hours || null,
    wheelchair: t.wheelchair || null, wifi: t.internet_access === 'wlan' || t.internet_access === 'yes' || null,
    sector: t['addr:suburb'] || t['addr:district'] || t['is_in:suburb'] || null,
    addr: [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ') || null,
    wd: t.wikidata || null, commons: t.wikimedia_commons || null, src: 'osm', verified: false
  };
  for (const k of Object.keys(r)) if (r[k] === null) delete r[k];
  return r;
}

export function filterPlaces(list, f) {
  const q = normalize(f.q || '');
  return list.filter((p) =>
    (!f.price || p.price === f.price) && (!f.stars || p.stars === Number(f.stars)) &&
    (!f.wheelchair || p.wheelchair === 'yes') && (!f.wifi || p.wifi) && (!f.sector || p.sector === f.sector) &&
    (!q || Object.values(p.name).some((n) => n && normalize(n).includes(q))));
}

// Licences acceptées pour les photos intégrées.
export const FREE_LICENSE = /^(cc0|cc[- ]by(?![- ]nc)(?![- ]nd)|public domain|pd)/i;

export const commonsFile = (v) => { const m = /^File:(.+)$/i.exec(v || ''); return m ? 'File:' + m[1] : null; };
