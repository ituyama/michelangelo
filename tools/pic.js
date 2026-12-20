// share picture: turn the piece, take the picture, write the PNG the page produced
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const out = process.argv[2], hash = process.argv[3] || '';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), p = await c.newPage(); const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/index.html#' + hash);
  await p.waitForFunction(() => document.body.classList.contains('ready') && !__torso.pending(), null, { timeout: 180000 }); await p.evaluate(() => __torso.settle());
  await p.click('#views >> text=斜め'); await p.waitForTimeout(1500);
  await p.screenshot({ path: out + '-screen.png' });
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.click('#shot'); await p.waitForSelector('#pic:not([hidden])', { timeout: 120000 }); await p.waitForTimeout(500); await p.screenshot({ path: out + '-dlg.png' });
  await p.click('#pic-copy'); await p.waitForTimeout(800);
  console.log('dialog hidden', await p.evaluate(() => document.querySelector('#pic').hidden), 'msg', await p.evaluate(() => document.querySelector('#msg').textContent),
    'clipboard', await p.evaluate(async () => { const it = await navigator.clipboard.read(); const bl = await it[0].getType('image/png'); const bm = await createImageBitmap(bl); return [it[0].types.join(), bl.size, bm.width, bm.height]; }));
  await p.click('#shot'); await p.waitForSelector('#pic:not([hidden])');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('#pic-save')]);
  await dl.saveAs(out + '.png'); console.log(dl.suggestedFilename(), fs.statSync(out + '.png').size); await p.keyboard.press('Escape');
  console.log('closed by Esc', await p.evaluate(() => document.querySelector('#pic').hidden), 'errors', errs);
  await p.waitForTimeout(800); console.log('canvas after', await p.evaluate(() => [document.querySelector('#view').width, document.querySelector('#view').height]));
  await b.close();
})();
