// End-to-end check of the bundled page: slider, preset, share hash, STL download.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 860 }, acceptDownloads: true });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + path.join(__dirname, '../dist/index.html'));
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  const bbox = () => p.evaluate(() => __torso.state.mesh.hi[0] - __torso.state.mesh.lo[0]);
  const w0 = await bbox();
  const t = await p.evaluate(() => { const i = document.querySelectorAll('input[type=range]')[4]; const t0 = performance.now(); i.value = 1; i.dispatchEvent(new Event('input')); return performance.now() - t0; });
  await p.waitForTimeout(500);
  const w1 = await bbox();
  console.log('shoulder slider: width', w0.toFixed(3), '->', w1.toFixed(3), 'hash', await p.evaluate(() => location.hash));
  await p.click('text=アスリート'); await p.waitForTimeout(400);
  console.log('preset hash', await p.evaluate(() => location.hash));
  const times = await p.evaluate(() => { const s = __torso.state; const r = []; for (const lv of [0, 1]) { const t0 = performance.now(); for (let i = 0; i < 5; i++) Torso.createBuilder; r.push(0); } return r; });
  await p.click('#tabs button[data-tab=bottom]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#stl')]);
  const f = path.join(process.argv[2], 'out.stl'); await dl.saveAs(f);
  const buf = fs.readFileSync(f), n = buf.readUInt32LE(80);
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < n; i++) for (let v = 0; v < 3; v++) for (let k = 0; k < 3; k++) { const x = buf.readFloatLE(84 + i * 50 + 12 + v * 12 + k * 4); lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); }
  console.log('stl', dl.suggestedFilename(), 'tris', n, 'size ok', buf.length === 84 + n * 50, 'mm', hi.map((x, k) => (x - lo[k]).toFixed(1)).join(' x '));
  await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(process.argv[2], 'mobile.png') });
  console.log('errors', errs);
  await b.close();
})();
