// Fonctions pures, testées par tests/unit.test.js
export function distanceM(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// gratuit / payant / sous conditions / inconnu : jamais déduit sans indication dans la source.
export function priceClass(tags) {
  const fee = (tags.fee || '').toLowerCase();
  if (tags['fee:conditional'] || ['donation', 'customers'].includes(fee) || tags.access === 'customers') return 'conditional';
  if (fee === 'no') return 'free';
  if (fee === 'yes' || (tags.charge && fee === '')) return 'paid';
  return 'unknown';
}

export const CATEGORIES = {
  water: ['["amenity"="drinking_water"]'],
  toilets: ['["amenity"="toilets"]'],
  prayer: ['["amenity"="place_of_worship"]["religion"="muslim"]'],
  health: ['["amenity"~"^(hospital|clinic|pharmacy)$"]', '["emergency"="first_aid_station"]'],
  info: ['["tourism"="information"]["information"="office"]'],
  food: ['["amenity"~"^(restaurant|cafe|fast_food)$"]'],
  shops: ['["shop"~"^(supermarket|bakery|convenience)$"]'],
  lodging: ['["tourism"~"^(hotel|hostel|apartment|guest_house|motel)$"]'],
  transport: ['["highway"="bus_stop"]', '["amenity"~"^(bus_station|taxi)$"]', '["railway"="station"]']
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
