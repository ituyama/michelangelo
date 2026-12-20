// phone-sized check: three tabs, touch emulation
const { chromium, devices } = require('playwright');
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 90000 });
  await p.waitForTimeout(500); await p.waitForFunction(() => !__torso.pending(), null, { timeout: 120000 }); await p.evaluate(() => __torso.settle()); await p.waitForTimeout(600);
  await p.screenshot({ path: out + '-1.png' });
  await p.tap('#tabs button[data-tab=groups]'); await p.waitForTimeout(300); await p.screenshot({ path: out + '-2.png' });
  await p.tap('#tabs button[data-tab=look]'); await p.waitForTimeout(300); await p.screenshot({ path: out + '-4.png' });
  await p.tap('#tabs button[data-tab=bottom]'); await p.tap('#sizes'); await p.waitForTimeout(300); await p.screenshot({ path: out + '-3.png' });
  const ov = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, sh: document.documentElement.scrollHeight, ih: innerHeight, poly: document.querySelector('#stat').textContent }));
  console.log(JSON.stringify(ov), 'errors', errs);
  await b.close();
})();
