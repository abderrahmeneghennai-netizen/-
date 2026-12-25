import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { direction, dialNumber, distanceM, priceClass, safeUrl, esc, CATEGORIES, normalize, classify, toRecord, filterPlaces, FREE_LICENSE } from '../web/lib.js';
import { PLACES, GUIDE } from '../web/data.js';
import { STR } from '../web/i18n.js';
import { CATS, ICONS } from '../web/ui.js';

test('distance Haram - Arafat : environ 18 km', () => {
  const d = distanceM([21.4225, 39.82611], [21.35472, 39.98389]);
  assert.ok(d > 16000 && d < 20000, String(d));
});
test('prix', () => {
  assert.equal(priceClass({ fee: 'no' }), 'free'); assert.equal(priceClass({ fee: 'yes' }), 'paid');
  assert.equal(priceClass({ fee: 'no', access: 'customers' }), 'conditional'); assert.equal(priceClass({}), 'unknown');
});
test('normalisation arabe : voyelles, tatweel, variantes', () => {
  assert.equal(normalize('مَسْجِد'), normalize('مسجد')); assert.equal(normalize('مدينة'), normalize('مدينه')); assert.equal(normalize('Médine'), 'medine');
});
test('classification OSM vers catégories', () => {
  assert.equal(classify({ tourism: 'hotel' }), 'hotels'); assert.equal(classify({ amenity: 'pharmacy' }), 'pharmacy');
  assert.equal(classify({ amenity: 'toilets' }), 'toilets'); assert.equal(classify({ amenity: 'place_of_worship', religion: 'muslim' }), 'mosques');
  assert.equal(classify({ note: 'x' }), null);
});
test('toRecord : rien d’inventé, non vérifié, pas de nom = rejeté sauf toilettes', () => {
  const r = toRecord({ type: 'node', id: 5, lat: 21.42251234567, lon: 39.8262, tags: { tourism: 'hotel', name: 'H', stars: '4', website: 'javascript:x' } });
  assert.equal(r.id, 'osm-n5'); assert.equal(r.verified, false); assert.equal(r.stars, 4); assert.equal(r.web, undefined); assert.equal(r.lat, 21.422512);
  assert.equal(r.phone, undefined);
  assert.equal(toRecord({ type: 'node', id: 6, lat: 21.4, lon: 39.8, tags: { tourism: 'hotel' } }), null);
  assert.ok(toRecord({ type: 'node', id: 7, lat: 21.4, lon: 39.8, tags: { amenity: 'toilets' } }));
  assert.equal(toRecord({ type: 'relation', id: 8, tags: { amenity: 'toilets' } }), null);
});
test('filtres de la banque', () => {
  const L = [{ name: { ar: 'فندق الحرم' }, stars: 4, price: 'paid', sector: 'A' }, { name: { fr: 'Hôtel B' }, stars: 3, wheelchair: 'yes', wifi: true }];
  assert.equal(filterPlaces(L, { q: 'حرم' }).length, 1); assert.equal(filterPlaces(L, { q: 'hotel' }).length, 1);
  assert.equal(filterPlaces(L, { stars: '4' }).length, 1); assert.equal(filterPlaces(L, { wheelchair: true }).length, 1); assert.equal(filterPlaces(L, { sector: 'A' }).length, 1);
});
test('licences de photos : seules les licences libres', () => {
  for (const l of ['CC BY-SA 4.0', 'CC BY 2.0', 'CC0', 'Public domain']) assert.ok(FREE_LICENSE.test(l), l);
  for (const l of ['CC BY-NC 4.0', 'CC BY-ND 2.0', 'All rights reserved', 'Fair use']) assert.ok(!FREE_LICENSE.test(l), l);
});
test('liens et échappement', () => { assert.equal(safeUrl('javascript:alert(1)'), null); assert.equal(esc('<a>'), '&lt;a&gt;'); });
test('textes en trois langues, icônes pour chaque catégorie', () => {
  for (const [k, v] of Object.entries(STR)) for (const l of ['fr', 'ar', 'en']) assert.ok(v[l], k + ' ' + l);
  for (const c of CATS) { assert.ok(STR[c], c); assert.ok(ICONS[c], c); }
  for (const c of Object.keys(CATEGORIES)) assert.ok(CATS.includes(c), c);
  for (const s of GUIDE) for (const l of ['fr', 'ar', 'en']) assert.ok(s[l].desc, s.id);
});
const seenPhoto = new Map();
test('banque embarquée : format, coordonnées plausibles, aucun avis ni photo inventés', () => {
  for (const c of ['makkah', 'madinah']) {
    const b = JSON.parse(readFileSync(new URL(`../web/bank/${c}.json`, import.meta.url)));
    assert.ok(Array.isArray(b.places) && b.places.length > 0, c);
    const ids = new Set(); 
    for (const p of b.places) {
      assert.ok(!ids.has(p.id), 'doublon ' + p.id); ids.add(p.id);
      assert.ok(p.name.ar || p.name.fr || p.name.en || p.name.x || ['toilets', 'water', 'transport'].includes(p.cat), p.id);
      if (p.lat != null) assert.ok(p.lat > 21 && p.lat < 25 && p.lon > 39 && p.lon < 41, p.id);
      if (p.photo) assert.ok(p.credit?.license && FREE_LICENSE.test(p.credit.license), 'photo sans licence libre ' + p.id);
      for (const x of p.photos || []) {
        assert.ok(FREE_LICENSE.test(x.license) && x.artist && x.path, 'crédit incomplet ' + p.id);
        assert.ok(existsSync(new URL('../web/' + x.path, import.meta.url)), 'fichier photo absent ' + x.path);
        assert.ok(!seenPhoto.has(x.path), 'photo utilisée par deux lieux : ' + x.path + ' (' + seenPhoto.get(x.path) + ' / ' + p.id + ')');
        seenPhoto.set(x.path, p.id);
      }
      assert.equal(p.reviews, undefined);
    }
  }
  assert.equal(PLACES.length, 18);
});
test('direction vers l’hôtel et numéro à composer', () => {
  const a = [21.4225, 39.82611];
  assert.equal(direction(a, [21.43, 39.82611]), 'N'); assert.equal(direction(a, [21.4225, 39.84]), 'E');
  assert.equal(direction(a, [21.41, 39.82611]), 'S'); assert.equal(direction(a, [21.4225, 39.81]), 'W');
  assert.equal(dialNumber('+٢١٣ 555-00'), '+21355500'); assert.equal(dialNumber('abc'), '');
});
