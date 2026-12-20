// desktop UI check: one screenshot per panel tab
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }); const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 90000 });
  await p.waitForTimeout(500); await p.waitForFunction(() => !__torso.pending(), null, { timeout: 120000 }); await p.evaluate(() => __torso.settle()); await p.waitForTimeout(800);
  for (const t of ['top', 'groups', 'look', 'bottom']) {
    await p.click(`#tabs button[data-tab=${t}]`);
    if (t === 'bottom') { await p.click('#match'); await p.waitForTimeout(1200); }
    await p.waitForTimeout(300); await p.screenshot({ path: `${out}-${t}.png` });
  }
  const ov = await p.evaluate(() => [...document.querySelectorAll('.pane')].map((e) => [e.id, e.scrollWidth > e.clientWidth + 1]));
  console.log(JSON.stringify(ov), 'errors', errs); await b.close();
})();
