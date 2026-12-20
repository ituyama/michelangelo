// interaction check: selected states, slider fill and reset, undo/redo, eased views, inertia
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html#head=0&fine=2');
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
  await p.waitForFunction(() => !__torso.pending(), null, { timeout: 120000 });
  const st = () => p.evaluate(() => ({ weight: +__torso.state.P.weight.toFixed(2), cup: +__torso.state.P.cup.toFixed(2), yaw: +__torso.state.yaw.toFixed(2), undo: !document.querySelector('#undo').disabled, redo: !document.querySelector('#redo').disabled,
    chips: [...document.querySelectorAll('.chips button.on')].map((x) => x.textContent).join(','), view: (document.querySelector('#views button.on') || {}).textContent || '' }));
  console.log('start', JSON.stringify(await st()));
  await p.click('#presets >> text=アスリート'); await p.waitForTimeout(400); console.log('preset', JSON.stringify(await st()));
  await p.click('#busts >> text=半球'); await p.waitForTimeout(400); console.log('bust', JSON.stringify(await st()));
  await p.click('#tabs button[data-tab=groups]');
  const r = await p.locator('#groups .row').nth(1).boundingBox(); // 体脂肪
  await p.mouse.click(r.x + r.width * 0.72, r.y + r.height / 2); await p.waitForTimeout(500); console.log('slider', JSON.stringify(await st()));
  await p.screenshot({ path: out + '-sliders.png', clip: { x: 1080, y: 0, width: 360, height: 420 } });
  await p.locator('#groups .row').nth(1).locator('.val').click(); await p.waitForTimeout(400); console.log('value reset', JSON.stringify(await st()));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(300); console.log('undo', JSON.stringify(await st()));
  await p.click('#undo'); await p.waitForTimeout(300); console.log('undo2', JSON.stringify(await st()));
  await p.click('#redo'); await p.waitForTimeout(300); console.log('redo', JSON.stringify(await st()));
  await p.click('#views >> text=背面'); await p.waitForTimeout(120); const mid = (await st()).yaw; await p.waitForTimeout(1500); console.log('view: mid-way yaw', mid, 'end', JSON.stringify(await st()));
  await p.mouse.move(500, 450); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(500 + i * 14, 450); await p.waitForTimeout(16); } await p.mouse.up(); const y0 = (await st()).yaw;
  await p.waitForTimeout(700); console.log('inertia: yaw at release', y0, 'later', (await st()).yaw, 'view mark', JSON.stringify((await st()).view));
  await p.click('#tabs button[data-tab=top]'); await p.waitForFunction(() => !__torso.pending(), null, { timeout: 120000 }); await p.waitForTimeout(900);
  await p.screenshot({ path: out + '-full.png' });
  console.log('errors', errs); await b.close();
})();
