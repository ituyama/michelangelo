// Open the page, run the similar-sizes search and report what it lists.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [name, vp, q] of [['desk', { width: 1500, height: 1100 }, ''], ['big', { width: 1500, height: 1100 }, '#cup=1&weight=0.8'], ['phone', { width: 390, height: 844 }, '#cup=0.1&weight=0.2']]) {
    const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1, hasTouch: name === 'phone' });
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push(String(e)));
    await p.goto('http://localhost:8765/index.html' + q); await p.waitForFunction(() => window.__torso && __torso.state.meas, null, { timeout: 120000 });
    await p.click('#tabs button[data-tab=bottom]');
    await p.click('#match'); await p.waitForSelector('#people-list li', { timeout: 30000 });
    const r = await p.evaluate(() => ({ n: document.querySelectorAll('#people-list li').length, first: [...document.querySelectorAll('#people-list li span')].slice(0, 4).map((e) => e.textContent), href: document.querySelector('#people-list a').href.slice(0, 40), note: document.querySelector('#people-note').textContent.slice(0, 60), overflow: document.documentElement.scrollWidth > innerWidth }));
    console.log(name, JSON.stringify(r)); await p.screenshot({ path: process.argv[2] + '-' + name + '.png' }); await p.close();
  }
  console.log('errors', errs); await b.close();
})();
