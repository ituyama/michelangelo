// usage: node tools/shot.js <outPrefix> [hash] [views] — screenshots of the running page (src/ served on :8765)
const { chromium } = require('playwright');
(async () => {
  const [out, hash = '', views = 'front', size = '1400x900'] = process.argv.slice(2);
  const [w, h] = size.split('x').map(Number);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  p.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  await p.goto('http://localhost:8765/index.html' + (hash ? '#' + hash : ''));
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  await p.waitForTimeout(400); await p.waitForFunction(() => !__torso.pending(), null, { timeout: 120000 }); await p.evaluate(() => __torso.settle());
  const V = { nip: [0.55, 0.12, 2], nipside: [1.35, 0.05, 2], nipfront: [0.15, 0.05, 2], chest: [0.5, 0.05, 1], chestside: [1.45, 0.02, 1], chestfront: [0, 0.05, 1], front: [0, 0.05], angle: [0.75, 0.08], side: [1.5708, 0.05], back: [3.1416, 0.05], backangle: [2.4, 0.1], top: [0.5, 0.9], low: [0.4, -0.5] };
  for (const v of views.split(',')) {
    await p.evaluate(([y, pt, f]) => { __torso.state.yaw = y; __torso.state.pitch = pt; __torso.state.focus = f || 0; const n = __torso.state.mesh.nips[0]; n[0] += 0.27; n[1] += 0.3; __torso.state.dist = 0.4; __torso.redraw(); }, V[v]);
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${out}-${v}.png` });
  }
  await b.close();
})();
