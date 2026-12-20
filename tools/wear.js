const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('http://localhost:8765/index.html#head=0&fine=2'); await p.waitForFunction(() => document.body.classList.contains('ready') && !__torso.pending(), null, { timeout: 180000 });
  await p.click('#tabs button[data-tab=look]'); console.log('colour row hidden', await p.evaluate(() => document.querySelector('#wearcol-row').hidden));
  await p.click('.seg[data-for=wear] >> text=マイクロ'); await p.waitForFunction(() => !__torso.pending() && __torso.state.mesh && __torso.state.mesh.wear, null, { timeout: 120000 }); await p.waitForTimeout(600);
  await p.click('.seg[data-for=wearcol] >> text=黒'); await p.waitForTimeout(500); await p.screenshot({ path: process.argv[2] + '.png' });
  console.log('hash', await p.evaluate(() => location.hash.match(/wear=\d|wc=\d/g)), 'row hidden', await p.evaluate(() => document.querySelector('#wearcol-row').hidden));
  await p.click('#undo'); await p.waitForTimeout(300); console.log('undo -> col', await p.evaluate(() => __torso.state.wearCol), 'wear', await p.evaluate(() => __torso.state.wear));
  await p.click('.seg[data-for=wear] >> text=なし'); await p.waitForFunction(() => !__torso.pending() && !__torso.state.mesh.wear, null, { timeout: 120000 }); console.log('off ok', 'errors', errs);
  await b.close();
})();
