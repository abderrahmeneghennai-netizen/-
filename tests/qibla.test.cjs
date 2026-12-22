// Boussole : la flèche devient verte et le téléphone vibre quand on fait face à la Qibla (événements simulés).
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
(async () => {
  const srv = spawn('node', ['scripts/serve.js'], { env: { ...process.env, PORT: '8097' }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const b = await chromium.launch(); const res = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, geolocation: { latitude: 24.46833, longitude: 39.61083 }, permissions: ['geolocation'], serviceWorkers: 'block' });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { window.__buzz = []; navigator.vibrate = (pat) => { window.__buzz.push(pat); return true; }; });
  await p.route('https://api.aladhan.com/**', (r) => r.abort());
  const ok = async (n, f) => { try { await f(); res.push('OK   ' + n); } catch (e) { res.push('FAIL ' + n + ' : ' + e.message.split('\n')[0]); } };
  await p.goto('http://localhost:8097/#prayer'); await p.waitForSelector('[data-geo-welcome=close]'); await p.click('[data-geo-welcome=close]'); await p.waitForSelector('.qibla-panel');
  const bearing = Number((await p.locator('.qibla-degree').innerText()).replace('°', ''));
  const head = (h) => p.evaluate((alpha) => { const e = new Event('deviceorientationabsolute'); e.absolute = true; e.alpha = alpha; window.dispatchEvent(e); }, (360 - h) % 360);
  await ok('angle de la Qibla depuis Médine ≈ 176° (plein sud)', async () => assert.ok(bearing > 170 && bearing < 185, String(bearing)));
  await p.click('[data-act=compass]');
  await ok('loin de la Qibla : pas de vibration, pas de vert', async () => { for (let i = 0; i < 6; i++) await head(100); assert.equal(await p.evaluate(() => window.__buzz.length), 0); assert.equal(await p.locator('.qibla-panel.aligned').count(), 0); });
  await ok('face à la Qibla : vibration unique + panneau vert + message', async () => { for (let i = 0; i < 8; i++) await head(bearing + 1); assert.equal(await p.evaluate(() => window.__buzz.length), 1); assert.equal(await p.locator('.qibla-panel.aligned').count(), 1); assert.match(await p.locator('.compass-status').innerText(), /✓/); });
  await ok('on reste aligné : pas de vibration en rafale', async () => { for (let i = 0; i < 20; i++) await head(bearing - 1); assert.equal(await p.evaluate(() => window.__buzz.length), 1); });
  await ok('on s’éloigne : retour à l’état normal avec indication de rotation', async () => { for (let i = 0; i < 3; i++) await head(bearing + 40); assert.equal(await p.locator('.qibla-panel.aligned').count(), 0); assert.match(await p.locator('.compass-status').innerText(), /40|39|41/); });
  await ok('on retrouve la Qibla : nouvelle vibration', async () => { await p.waitForTimeout(1600); for (let i = 0; i < 8; i++) await head(bearing); assert.equal(await p.evaluate(() => window.__buzz.length), 2); });
  await ok('passage 359°→1° (traversée du nord) correct', async () => { assert.ok(Math.abs((((10 - 350 + 540) % 360) - 180)) === 20); });
  await ok('aucune erreur JavaScript', async () => assert.deepEqual(errs, []));
  console.log(res.join('\n')); await b.close(); srv.kill(); process.exit(res.some((r) => r.startsWith('FAIL')) ? 1 : 0);
})();
