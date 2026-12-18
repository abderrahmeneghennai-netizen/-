const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
(async () => {
  const srv = spawn('node', ['scripts/serve.js'], { env: { ...process.env, PORT: '8099' }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, geolocation: { latitude: 21.4230, longitude: 39.8270 }, permissions: ['geolocation'], serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.route('**/overpass-api.de/**', (r) => r.fulfill({ json: { elements: [
    { type: 'node', id: 1, lat: 21.4228, lon: 39.8265, tags: { amenity: 'drinking_water', fee: 'no', name: 'Zamzam test' } },
    { type: 'node', id: 2, lat: 21.4240, lon: 39.8280, tags: { amenity: 'drinking_water', fee: 'yes' } } ] } }));
  await p.route('**/tiles.openfreemap.org/**', (r) => r.abort());
  const results = [];
  const ok = (name, fn) => fn().then(() => results.push('OK   ' + name), (e) => results.push('FAIL ' + name + ' : ' + e.message.split('\n')[0]));
  await p.goto('http://localhost:8099/');
  await ok('ouverture par défaut en arabe', async () => { assert.equal(await p.getAttribute('html', 'dir'), 'rtl'); assert.match(await p.locator('h1').innerText(), /رفيق/); });
  await p.selectOption('#lang', 'fr');
  await ok('accueil FR', async () => assert.equal(await p.locator('h1').innerText(), 'Rafiq Al Haramain'));
  await ok('arabe : dir=rtl', async () => { await p.selectOption('#lang', 'ar'); assert.equal(await p.getAttribute('html', 'dir'), 'rtl'); assert.match(await p.locator('h1').innerText(), /رفيق/); });
  await ok('anglais : dir=ltr', async () => { await p.selectOption('#lang', 'en'); assert.equal(await p.getAttribute('html', 'dir'), 'ltr'); });
  await p.selectOption('#lang', 'fr');
  await ok('mode nuit', async () => { await p.click('#theme'); assert.equal(await p.getAttribute('html', 'data-theme'), 'dark'); });
  await ok('lieux Mecque : 11 fiches', async () => { await p.click('[data-tab=places]'); assert.equal(await p.locator('#list .card').count(), 11); });
  await ok('lieux Médine : 7 fiches', async () => { await p.click('[data-act=city][data-id=madinah]'); assert.equal(await p.locator('#list .card').count(), 7); });
  await ok('recherche par nom', async () => { await p.fill('#q', 'quba'); assert.equal(await p.locator('#list .card').count(), 1); await p.fill('#q', ''); });
  await ok('favori conservé après rechargement', async () => { await p.click('#p-quba [data-act=fav]'); await p.reload(); await p.click('[data-tab=plan]'); assert.equal(await p.locator('.card h3').count(), 1); });
  await ok('ajout au programme', async () => { await p.click('[data-tab=places]'); await p.click('[data-act=city][data-id=madinah]'); await p.click('#p-quba [data-act=plan-add]'); await p.fill('#editor [name=date]', '2027-02-10'); await p.click('#editor [value=save]'); await p.click('[data-tab=plan]'); assert.ok(await p.locator('.day').count() >= 1); });
  await ok('lieu sans coordonnées : aucun bouton carte', async () => { await p.click('[data-tab=places]'); await p.click('[data-act=city][data-id=makkah]'); assert.equal(await p.locator('#p-mina [data-act=show]').count(), 0); assert.equal(await p.locator('#p-mina .warn').count(), 1); });
  await ok('autour de moi (GPS) + filtre gratuit', async () => { await p.click('[data-tab=around]'); await p.selectOption('[name=from]', 'me'); await p.click('#around button[type=submit]'); await p.waitForSelector('#found .card'); assert.equal(await p.locator('#found .card').count(), 2); await p.selectOption('[data-f=price]', 'free'); assert.equal(await p.locator('#found .card').count(), 1); });
  await ok('panne réseau : message d’erreur', async () => { await p.unroute('**/overpass-api.de/**'); await p.route('**/overpass-api.de/**', (r) => r.abort()); await p.selectOption('[name=from]', 'mosque'); await p.selectOption('[name=cat]', 'toilets'); await p.click('#around button[type=submit]'); await p.waitForSelector('#results .warn'); assert.match(await p.locator('#results').innerText(), /impossible/); });
  await ok('pack hors connexion : téléchargement puis recherche sans réseau', async () => {
    await p.unroute('**/overpass-api.de/**');
    await p.route('**/overpass-api.de/**', (r) => r.abort());
    await p.route('**/overpass.private.coffee/**', (r) => r.fulfill({ json: { elements: [
      { type: 'node', id: 7, lat: 21.4230, lon: 39.8270, tags: { tourism: 'hotel', name: 'Hotel pack', stars: '3', 'addr:suburb': 'Ajyad' } },
      { type: 'node', id: 8, lat: 21.4600, lon: 39.8500, tags: { tourism: 'hotel', name: 'Hotel loin', 'addr:suburb': 'Shisha' } } ] } }));
    await p.click('[data-tab=around]'); await p.click('#packbtn');
    await p.waitForFunction(() => /enregistré/.test(document.querySelector('#packmsg').textContent), null, { timeout: 15000 });
    await p.unroute('**/overpass-api.de/**'); await p.route('**/overpass-api.de/**', (r) => r.abort());
    await p.selectOption('[name=cat]', 'lodging'); await p.selectOption('[name=from]', 'mosque'); await p.selectOption('[name=radius]', '1000');
    await p.click('#around button[type=submit]'); await p.waitForSelector('#found .card');
    assert.equal(await p.locator('#found .card').count(), 1);
    assert.match(await p.locator('#results').innerText(), /pack hors connexion/);
    await p.selectOption('[name=radius]', '5000'); await p.click('#around button[type=submit]'); await p.waitForSelector('#found .card');
    assert.equal(await p.locator('#found .card').count(), 2);
    await p.selectOption('[data-f=sector]', 'Shisha'); assert.equal(await p.locator('#found .card').count(), 1);
  });
  await ok('banque embarquée : résultats sans aucun téléchargement', async () => {
    await p.route('**/bank/madinah.json', (r) => r.fulfill({ json: { at: 1766000000000, data: { food: [
      { type: 'node', id: 41, lat: 24.4690, lon: 39.6120, tags: { amenity: 'restaurant', name: 'Resto banque', 'addr:suburb': 'Markaziyah' } } ] } } }));
    await p.click('[data-tab=around]'); await p.click('[data-act=city][data-id=madinah]');
    await p.selectOption('[name=cat]', 'food'); await p.selectOption('[name=from]', 'mosque'); await p.selectOption('[name=radius]', '1000');
    await p.click('#around button[type=submit]'); await p.waitForSelector('#found .card');
    assert.equal(await p.locator('#found .card h3').innerText(), 'Resto banque');
  });
  await ok('guide Omra : 7 étapes + case cochée', async () => { await p.click('[data-tab=guide]'); assert.equal(await p.locator('.steps > li').count(), 7); await p.check('[data-step=tawaf]'); assert.ok(await p.locator('li.is-done').count() === 1); });
  await ok('carte : conteneur présent', async () => { await p.click('[data-tab=map]'); assert.equal(await p.locator('#map').count(), 1); });
  await ok('pas de défilement horizontal', async () => { for (const t of ['home', 'places', 'guide', 'plan']) { await p.click(`[data-tab=${t}]`); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t); } });
  await ok('aucune erreur JavaScript', async () => assert.deepEqual(errors, []));
  await p.selectOption('#lang', 'ar'); await p.click('[data-tab=places]'); await p.screenshot({ path: '/tmp/claude-0/shot-ar.png' });
  await p.selectOption('#lang', 'fr'); await p.click('[data-tab=guide]'); await p.screenshot({ path: '/tmp/claude-0/shot-guide.png' });
  console.log(results.join('\n')); await b.close(); srv.kill();
  process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
})();
