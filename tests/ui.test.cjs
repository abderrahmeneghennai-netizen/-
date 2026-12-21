const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const MOCK = { at: '2026-12-20', places: [
  { id: 'osm-n1', cat: 'hotels', sub: 'hotel', name: { ar: 'فندق تجريبي', fr: 'Hôtel Test', x: 'Hôtel Test' }, lat: 24.4690, lon: 39.6115, stars: 4, price: 'paid', sector: 'Markaziyah', wifi: true, src: 'osm', verified: false },
  { id: 'osm-n2', cat: 'hotels', sub: 'hotel', name: { fr: 'Hôtel Lointain' }, lat: 24.50, lon: 39.65, stars: 2, src: 'osm', verified: false },
  { id: 'osm-n3', cat: 'toilets', sub: 'toilets', name: {}, lat: 24.4685, lon: 39.6110, src: 'osm', verified: false },
  { id: 'lm-nabawi', cat: 'landmarks', sub: 'religious', name: { ar: 'المسجد النبوي', fr: 'Mosquée du Prophète', en: 'Prophet’s Mosque' }, desc: { fr: 'desc', ar: 'وصف', en: 'desc' }, lat: 24.46833, lon: 39.61083, src: 'curated', verified: true, source: { name: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Prophet%27s_Mosque' }, consulted: '2026-12-17', photo: 'photos/none.jpg', credit: { artist: 'Test', license: 'CC BY-SA 4.0' } }
] };
(async () => {
  const srv = spawn('node', ['scripts/serve.js'], { env: { ...process.env, PORT: '8099' }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch();
  const results = [];
  const ok = (name, fn) => fn().then(() => results.push('OK   ' + name), (e) => results.push('FAIL ' + name + ' : ' + e.message.split('\n')[0]));
  const urls = [];
  // ---- 1) Fonctionnalités avec une banque factice
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, geolocation: { latitude: 24.4690, longitude: 39.6115 }, permissions: ['geolocation'], serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => { if (!r.url().startsWith('http://localhost')) urls.push(r.url()); });
  await p.route('**/bank/madinah.json', (r) => r.fulfill({ json: MOCK }));
  await p.goto('http://localhost:8099/');
  await p.waitForSelector('.dest');
  await ok('ouverture en arabe, RTL, deux grandes destinations', async () => { assert.equal(await p.getAttribute('html', 'dir'), 'rtl'); assert.equal(await p.locator('.dest').count(), 2); assert.match(await p.locator('.dest').first().innerText(), /مكة المكرمة/); });
  await ok('français', async () => { await p.selectOption('#lang', 'fr'); assert.match(await p.locator('.dest').nth(1).innerText(), /Médine/); assert.equal(await p.getAttribute('html', 'dir'), 'ltr'); });
  await ok('mode jour/nuit', async () => { const before = await p.getAttribute('html', 'data-theme'); await p.click('#theme'); assert.notEqual(await p.getAttribute('html', 'data-theme'), before); });
  await ok('Médine : grille de 11 catégories avec compteurs', async () => { await p.click('.dest >> nth=1'); await p.waitForSelector('.cat'); assert.equal(await p.locator('.cat').count(), 11); assert.match(await p.locator('a.cat[href$="hotels"]').innerText(), /2/); });
  await ok('liste hôtels triée par distance (depuis la position GPS)', async () => { await p.click('a.cat[href$="hotels"]'); await p.waitForSelector('.pcard'); await p.click('[data-act=locate]'); await p.waitForSelector('.chip:has-text("✓")'); const first = await p.locator('.pcard h3').first().innerText(); assert.equal(first, 'Hôtel Test'); assert.match(await p.locator('.pcard .meta').nth(1).innerText(), /m/); });
  await ok('recherche arabe normalisée', async () => { await p.fill('#q', 'فندق'); await p.waitForFunction(() => document.querySelectorAll('.pcard').length === 1); await p.fill('#q', ''); await p.waitForFunction(() => document.querySelectorAll('.pcard').length === 2); });
  await ok('filtre étoiles', async () => { await p.waitForSelector('details.filters');  await p.evaluate(() => { document.querySelector('details').open = true; }); await p.selectOption('[data-f=stars]', '4'); assert.equal(await p.locator('.pcard').count(), 1); await p.evaluate(() => { document.querySelector('details').open = true; }); await p.selectOption('[data-f=stars]', ''); });
  await ok('fiche : photo, description, lien Google Maps, avis puis source', async () => { await p.click('.pcard >> nth=0'); await p.waitForSelector('.actions a[href*=google]'); assert.match(await p.locator('.actions a').first().getAttribute('href'), /google\.com\/maps/); assert.ok((await p.locator('main').innerText()).indexOf('المصدر') > (await p.locator('main').innerText()).indexOf('التقييم') || (await p.locator('main').innerText()).includes('Source')); });
  await ok('favori conservé après rechargement', async () => { await p.click('[data-act=fav]'); await p.reload(); await p.waitForSelector('.dest, .top'); await p.click('nav [data-tab=favs]'); await p.waitForSelector('nav [data-tab=favs].on'); const n = await p.locator('.pcard').count(); assert.equal(n, 1, 'favs=' + n + ' ' + (await p.evaluate(() => localStorage.getItem('rafiq.favs'))) + ' ' + p.url()); });
  await ok('avis local : enregistré, moyenne, étiqueté “sur cet appareil”', async () => { await p.click('.pcard'); await p.waitForSelector('form[data-review]'); await p.click('.rate label:nth-child(4)'); await p.fill('[name=text]', 'Très bien'); await p.click('form[data-review] button'); const t = await p.locator('main').innerText(); assert.match(t, /Très bien/); assert.match(t, /appareil/); });
  await ok('les lieux des catégories ouvrent Google Maps directement', async () => {
    await p.goto('http://localhost:8099/#list/madinah/hotels');
    await p.waitForSelector('.place-result .maplink');
    const href = await p.locator('.place-result .maplink').first().getAttribute('href');
    assert.match(href, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    assert.equal(await p.locator('.place-result .maplink').count(), 2);
    await p.goto('http://localhost:8099/#list/madinah/toilets');
    await p.waitForSelector('.place-result .maplink');
    assert.match(await p.locator('.place-result .maplink').first().getAttribute('href'), /google\.com\/maps/);
  });
  await ok('lieu documenté avec photo + crédit de licence', async () => { await p.goto('http://localhost:8099/#place/lm-nabawi'); await p.waitForSelector('img.photo'); assert.match(await p.locator('main').innerText(), /CC BY-SA 4\.0/); assert.match(await p.locator('.badge').innerText(), /Documenté/); });
  await ok('lieu sans photo : repère de catégorie, aucune image inventée', async () => { await p.goto('http://localhost:8099/#place/osm-n1'); await p.waitForSelector('.photo.ph'); assert.equal(await p.locator('img.photo').count(), 0); });
  await ok('ajout au programme', async () => { await p.click('[data-act=plan-add]'); await p.fill('#editor [name=date]', '2027-02-10'); await p.click('#editor [value=save]'); await p.click('nav [data-tab=plan]'); await p.waitForSelector('nav [data-tab=plan].on'); assert.ok(await p.locator('.day').count() >= 1, (await p.locator('main').innerText()).replace(/\n/g, '|') + (await p.evaluate(() => localStorage.getItem('rafiq.plan')))); });
  await ok('plan hors ligne : canevas dessiné et fiche ouverte au toucher', async () => {
    await p.click('nav [data-tab=map]'); await p.waitForSelector('#plan'); await p.click('[data-act=mapcity][data-id=madinah]'); await p.click('[data-act=locate]'); await p.waitForTimeout(800);
    const px = await p.evaluate(() => { const c = document.getElementById('plan'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 160 && d[i + 2] < 140) n++; return n; });
    assert.ok(px > 50, 'repères dorés absents');
    });
  // ---- 2) Mode avion avec la vraie banque embarquée
  const ctx2 = await b.newContext({ viewport: { width: 390, height: 800 } });
  const q = await ctx2.newPage(); const urls2 = []; q.on('request', (r) => { if (!r.url().startsWith('http://localhost')) urls2.push(r.url()); }); q.on('pageerror', (e) => errors.push(e.message));
  await q.goto('http://localhost:8099/'); await q.waitForSelector('.dest');
  await q.evaluate(() => navigator.serviceWorker.ready); await q.waitForTimeout(1500);
  await ctx2.setOffline(true);
  await ok('MODE AVION : rechargement, accueil et lieux de la banque', async () => { await q.reload(); await q.waitForSelector('.dest'); assert.match(await q.locator('.dest').first().innerText(), /[\d٠-٩]+/); await q.click('.dest >> nth=0'); await q.click('a.cat[href$="landmarks"]'); await q.waitForSelector('.pcard'); const n = await q.locator('.pcard').count(); assert.ok(n >= 10, 'n=' + n + ' ' + q.url()); });
  await ok('MODE AVION : recherche, fiche, coordonnées', async () => { await q.fill('#q', 'kaaba'); await q.waitForTimeout(500); if (!(await q.locator('.pcard').count())) await q.fill('#q', 'الكعبة'); await q.waitForFunction(() => document.querySelectorAll('.pcard').length >= 1); await q.click('.pcard >> nth=0'); assert.match(await q.locator('code').innerText(), /^\d+\.\d+, \d+\.\d+$/); });
  await ok('MODE AVION : guide Omra', async () => { await q.click('nav [data-tab=guide]'); await q.waitForSelector('.steps li'); const n = await q.locator('.steps li').count(); assert.ok(n >= 7, 'n=' + n + (await q.locator('main').innerText()).slice(0,200)); });
  await ok('MODE AVION : plan hors ligne', async () => { await q.click('nav [data-tab=map]'); await q.waitForSelector('#plan'); });
  await ok('aucune requête externe après installation (banque réelle)', async () => assert.deepEqual(urls2, []));
  await ok('aucune requête externe (banque factice)', async () => assert.deepEqual(urls.filter((u) => !u.startsWith('data:')), []));
  await ok('aucune erreur JavaScript', async () => assert.deepEqual(errors, []));
  await ok('Qibla and prayer times load after location is granted', async () => {
    const qp = await ctx.newPage();
    await qp.route('https://api.aladhan.com/**', (route) => route.fulfill({ json: { code: 200, data: { timings: { Fajr: '05:00', Sunrise: '06:20', Dhuhr: '12:30', Asr: '15:40', Maghrib: '18:10', Isha: '19:30' }, date: { readable: '21 Dec 2026' }, meta: { timezone: 'Africa/Algiers' } } } }));
    await qp.goto('http://localhost:8099/#prayer');
    await qp.waitForSelector('.prayer-grid .prayer-time');
    assert.equal(await qp.locator('.prayer-time').count(), 6);
    assert.match(await qp.locator('.prayer-panel').innerText(), /الفجر/);
    assert.match(await qp.locator('.prayer-panel').innerText(), /الشروق/);
  });
  await ok('location denial does not trigger repeated automatic requests', async () => {
    const denied = await b.newContext({ viewport: { width: 390, height: 800 } });
    const dp = await denied.newPage();
    await dp.addInitScript(() => {
      let calls = 0;
      Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition(ok, fail) { calls++; fail({ code: 1 }); }, watchPosition() {} } });
      window.__geoCalls = () => calls;
    });
    await dp.goto('http://localhost:8099/#prayer');
    await dp.waitForSelector('.tool-hero .warn');
    await dp.waitForTimeout(150);
    assert.equal(await dp.evaluate(() => window.__geoCalls()), 1);
    assert.match(await dp.locator('.tool-hero').innerText(), /لم يُسمح للتطبيق/);
    await denied.close();
  });
  await ok('gate introduction is shortened and removes five-gates phrase', async () => {
    await p.goto('http://localhost:8099/#gates');
    await p.waitForSelector('.gate-card');
    const text = await p.locator('main').innerText();
    assert.match(text, /مدخل إلى المسجد الحرام/);
    assert.doesNotMatch(text, /أحد الأبواب الرئيسية الخمسة/);
  });
  console.log(results.join('\n')); await b.close(); srv.kill();
  process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
})();
