// Watch the veil in real time (no forced settle), as a visitor would see it.
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1300, height: 1000 }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  const shot = (n) => p.screenshot({ path: `${out}-${n}.png`, clip: { x: 150, y: 60, width: 660, height: 860 } });
  const rest = async (n) => { const t0 = Date.now(); await p.waitForFunction(() => !__torso.busy(), null, { timeout: 120000, polling: 250 }); console.log(n, 'at rest after', ((Date.now() - t0) / 1000).toFixed(1) + 's'); await shot(n); };
  await rest('boot');
  await p.click('text=螺旋'); await p.waitForTimeout(400); await rest('spiral');
  await p.click('text=かがみ'); await p.waitForTimeout(400); await rest('bow');
  await p.click('text=豊満'); await p.waitForTimeout(400); await rest('full');
  await p.evaluate(() => { __torso.state.yaw = 3.4; __torso.redraw(); }); await p.waitForTimeout(500); await shot('full-back');
  await b.close();
})();
