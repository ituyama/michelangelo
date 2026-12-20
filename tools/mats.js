// contact sheet of every material: node tools/mats.js <out.png>
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 900, height: 620 }, deviceScaleFactor: 1 });
  p.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); }); p.on('pageerror', (e) => console.log('pageerror:', e.message));
  await p.goto('http://localhost:8765/index.html');
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 60000 });
  const n = await p.evaluate(() => document.querySelectorAll('#mat option').length);
  const shots = [];
  for (let i = 0; i < n; i++) {
    await p.evaluate((i) => { const s = document.querySelector('#mat'); s.value = i; s.dispatchEvent(new Event('change')); __torso.state.yaw = 0.6; __torso.state.dist = 0.8; __torso.redraw(); }, i);
    await p.waitForTimeout(350);
    shots.push((await p.screenshot({ clip: { x: 155, y: 60, width: 250, height: 470 } })).toString('base64'));
  }
  const names = await p.evaluate(() => [...document.querySelectorAll('#mat option')].map((o) => o.textContent));
  await p.setViewportSize({ width: 1250, height: 1900 });
  await p.setContent('<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(5,250px);font:12px sans-serif;color:#ccc">' + shots.map((s, i) => `<div><img src="data:image/png;base64,${s}"><div style="text-align:center">${i} ${names[i]}</div></div>`).join('') + '</body>');
  await p.screenshot({ path: process.argv[2] }); await b.close();
})();
