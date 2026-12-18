import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactElement, distanceM, priceClass, overpassQuery, parseElements, filterResults, safeUrl, esc, CATEGORIES } from '../web/lib.js';
import { PLACES, GUIDE } from '../web/data.js';
import { STR } from '../web/i18n.js';

test('distance Haram - Arafat : environ 18 km à vol d’oiseau', () => {
  const d = distanceM([21.4225, 39.82611], [21.35472, 39.98389]);
  assert.ok(d > 16000 && d < 20000, String(d));
});
test('les catégories de prix ne se confondent pas', () => {
  assert.equal(priceClass({ fee: 'no' }), 'free');
  assert.equal(priceClass({ fee: 'yes' }), 'paid');
  assert.equal(priceClass({ fee: 'donation' }), 'conditional');
  assert.equal(priceClass({ fee: 'no', access: 'customers' }), 'conditional');
  assert.equal(priceClass({}), 'unknown');
});
test('requête Overpass pour chaque catégorie', () => {
  for (const c of Object.keys(CATEGORIES)) assert.match(overpassQuery(c, [21, 39], 500), /around:500,21,39/);
});
test('lecture et filtres des résultats', () => {
  const list = parseElements({ elements: [
    { type: 'node', id: 2, lat: 21.43, lon: 39.83, tags: { name: 'B', fee: 'yes', stars: '4', website: 'javascript:alert(1)' } },
    { type: 'way', id: 1, center: { lat: 21.4226, lon: 39.8262 }, tags: { name: 'A', fee: 'no', wheelchair: 'yes' } },
    { type: 'relation', id: 3, tags: {} }
  ] }, [21.4225, 39.82611], 'fr');
  assert.deepEqual(list.map((x) => x.name), ['A', 'B']);
  assert.equal(list[1].website, null);
  assert.equal(filterResults(list, { price: 'free' }).length, 1);
  assert.equal(filterResults(list, { stars: '4' })[0].name, 'B');
  assert.equal(filterResults(list, { wheelchair: true })[0].name, 'A');
});
test('liens et échappement', () => {
  assert.equal(safeUrl('example.com'), 'https://example.com/');
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(esc('<a "b">'), '&lt;a &quot;b&quot;&gt;');
});
test('chaque texte existe en trois langues', () => {
  for (const [k, v] of Object.entries(STR)) for (const l of ['fr', 'ar', 'en']) assert.ok(v[l], k + ' ' + l);
  for (const p of PLACES) for (const l of ['fr', 'ar', 'en']) assert.ok(p.text[l].name && p.text[l].desc, p.id);
  for (const s of GUIDE) for (const l of ['fr', 'ar', 'en']) assert.ok(s[l].desc, s.id);
});
test('chaque lieu a une source et des coordonnées plausibles ou aucune', () => {
  for (const p of PLACES) {
    assert.match(p.source.url, /^https:\/\//);
    if (p.coord) assert.ok(p.coord[0] > 21 && p.coord[0] < 25 && p.coord[1] > 39 && p.coord[1] < 41, p.id);
  }
});
test('la banque embarquée ne garde que les étiquettes utiles', () => {
  const c = compactElement({ type: 'node', id: 1, lat: 21.4225001234, lon: 39.82611999, tags: { name: 'A', fee: 'no', note: 'inutile', 'source:x': 'y' } });
  assert.deepEqual(c, { type: 'node', id: 1, tags: { name: 'A', fee: 'no' }, lat: 21.4225, lon: 39.82612 });
});
