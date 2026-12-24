// The body switch: presets, hidden female-only controls, share code round trip, sizes.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 1000 } }); const errs = []; p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await p.goto('http://localhost:8765/index.html#head=0'); await p.waitForFunction(() => window.__torso && document.querySelector('#stat').textContent.includes('ポリゴン'), null, { timeout: 90000 });
  const info = () => p.evaluate(() => ({ male: document.body.classList.contains('male'), presets: [...document.querySelectorAll('#presets button')].map((x) => x.textContent).join(','), on: (document.querySelector('#presets button.on') || {}).textContent, busts: !!document.querySelector('#busts').offsetParent, bra: !!document.querySelector('#sz-cup').offsetParent, ht: document.querySelector('#stature').value, sizes: ['#sz-b', '#sz-w', '#sz-h'].map((i) => document.querySelector(i).textContent).join('/'), hash: location.hash.slice(0, 90) }));
  console.log('start ', JSON.stringify(await info()));
  await p.click('.seg[data-for="sex"] button[data-v="1"]'); await p.waitForTimeout(6000); console.log('male  ', JSON.stringify(await info()));
  await p.click('#tabs [data-tab=groups]'); const rows = await p.evaluate(() => { const vis = (e) => !!e.offsetParent; const all = [...document.querySelectorAll('#groups .row')]; for (const d of document.querySelectorAll('#groups details')) d.open = true; return { rows: all.length, shown: all.filter(vis).length, groups: [...document.querySelectorAll('#groups details')].filter(vis).map((d) => d.querySelector('summary').firstChild.textContent).join(',') }; }); console.log('sliders', JSON.stringify(rows));
  const hash = await p.evaluate(() => location.hash); await p.screenshot({ path: process.argv[2] + '-male.png' });
  const q = await b.newPage({ viewport: { width: 1300, height: 1000 } }); q.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); await q.goto('http://localhost:8765/index.html' + hash); await q.waitForFunction(() => window.__torso && document.querySelector('#stat').textContent.includes('ポリゴン'), null, { timeout: 90000 }); await q.waitForTimeout(3000);
  console.log('reopen', JSON.stringify(await q.evaluate(() => ({ male: document.body.classList.contains('male'), seg: document.querySelector('.seg[data-for="sex"] button.on').textContent, sizes: ['#sz-b', '#sz-w', '#sz-h'].map((i) => document.querySelector(i).textContent).join('/') }))));
  await p.click('#tabs [data-tab=top]'); await p.click('.seg[data-for="sex"] button[data-v="0"]'); await p.waitForTimeout(5000); console.log('female', JSON.stringify(await info()));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(4000); console.log('undo  ', JSON.stringify(await info()));
  console.log('errors', JSON.stringify(errs)); await b.close();
})();
