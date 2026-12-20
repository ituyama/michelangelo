const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { window.claude = { use: async (n) => n === 'sample' ? async () => ({ text: '{}' }) : null }; });
  await p.goto('http://localhost:8765/index.html#head=0&fine=2'); await p.waitForFunction(() => document.body.classList.contains('ready') && document.body.classList.contains('llm'), null, { timeout: 120000 });
  await p.click('#tabs button[data-tab=groups]'); await p.fill('#find', '腰');
  console.log('find', await p.evaluate(() => [[...document.querySelectorAll('#groups .row')].filter((r) => !r.hidden).length, [...document.querySelectorAll('#groups details')].filter((d) => !d.hidden).length]));
  await p.screenshot({ path: process.argv[2] + '-find.png' });
  await p.fill('#find', ''); console.log('all', await p.evaluate(() => [...document.querySelectorAll('#groups .row')].filter((r) => !r.hidden).length, ));
  await p.evaluate(() => { const i = document.querySelector('#groups details .row input'); i.value = i.max; i.dispatchEvent(new Event('input')); });
  console.log('cnt', await p.evaluate(() => document.querySelector('#groups .cnt').textContent)); await p.click('#groups .cnt');
  console.log('cnt after reset', JSON.stringify(await p.evaluate(() => document.querySelector('#groups .cnt').textContent)));
  await p.click('#view'); await p.keyboard.press('4'); await p.waitForTimeout(1500); console.log('key 4 yaw', await p.evaluate(() => +__torso.state.yaw.toFixed(2)));
  const w0 = await p.evaluate(() => document.querySelector('#stage').clientWidth); await p.click('#chat-toggle'); console.log('stage', w0, '->', await p.evaluate(() => document.querySelector('#stage').clientWidth));
  await p.keyboard.press('/'); console.log('focus', await p.evaluate(() => document.activeElement.id), 'errors', errs);
  await b.close();
})();
