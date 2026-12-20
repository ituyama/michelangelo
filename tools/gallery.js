// Gallery with an in-memory stand-in for the shared store: two people post, like, open and delete.
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => {
    const store = window.__store = { works: {}, likes: {} }, subs = { works: [], likes: [] };
    const fire = (c) => { const snap = { docs: Object.entries(store[c]).map(([id, v]) => ({ id, exists: true, data: () => v })), metadata: { fromCache: false } }; for (const f of subs[c]) f(snap); };
    window.__fire = fire;
    const db = { collection: (c) => ({ onSnapshot: (f) => { subs[c].push(f); setTimeout(() => fire(c), 50); return () => {}; } }),
      doc: (path) => { const [c, id] = path.split('/'); return { set: async (v) => { store[c][id] = JSON.parse(JSON.stringify(v)); fire(c); }, delete: async () => { delete store[c][id]; fire(c); } }; } };
    const user = { id: async () => 'u_me', isOwner: async () => false, profiles: async (ids) => Object.fromEntries(ids.map((i) => [i, { name: i === 'u_x' ? '<b>Hana</b>' : '' }])) };
    window.claude = { use: async (n) => n === 'db' ? db : n === 'user' ? user : null };
  });
  await p.goto('http://localhost:8765/index.html#head=0&fine=2');
  await p.waitForFunction(() => document.body.classList.contains('ready') && document.body.classList.contains('hasdb') && !__torso.pending(), null, { timeout: 180000 });
  await p.click('#tabs button[data-tab=gallery]'); await p.waitForTimeout(300);
  console.log('empty note:', await p.textContent('#g-note'));
  await p.fill('#post-title', '朝のトルソ'); await p.click('#post'); await p.waitForTimeout(600);
  await p.evaluate(() => __torso.setParams(Object.assign({}, __torso.state.P, { weight: 0.8, cup: 0.9 }))); await p.waitForFunction(() => !__torso.pending(), null, { timeout: 120000 });
  await p.click('#views >> text=横'); await p.waitForTimeout(1500); await p.fill('#post-title', '<img src=x onerror=alert(1)>'); await p.press('#post-title', 'Enter'); await p.waitForTimeout(600);
  // someone else's piece, plus junk rows that must be ignored
  await p.evaluate(() => { const mine = __store.works.u_me.items; __store.works.u_x = { items: [{ id: 'a', title: 'よその人', code: mine[0].code, thumb: mine[0].thumb, t: Date.now() + 5 }, { id: 'b', title: 'bad', code: 'x', thumb: 'javascript:alert(1)', t: 1 }, null] }; __store.likes.u_x = { ['u_me:' + mine[0].id]: true }; __fire('works'); __fire('likes'); });
  await p.waitForTimeout(400);
  const cards = () => p.evaluate(() => [...document.querySelectorAll('#g-grid .card')].map((c) => [c.querySelector('.t').textContent, c.querySelector('.by').textContent, c.querySelector('.mini:last-child').textContent, c.querySelector('.mini:last-child').classList.contains('on'), c.querySelectorAll('.mini').length]));
  console.log('new :', JSON.stringify(await cards()));
  await p.click('#g-grid .card:nth-child(1) .mini:last-child'); await p.waitForTimeout(300); await p.click('#g-sort >> text=人気'); await p.waitForTimeout(300);
  console.log('top :', JSON.stringify(await cards()));
  await p.screenshot({ path: out + '.png' });
  const before = await p.evaluate(() => Math.round(__torso.state.P.weight * 100)); await p.click('#g-grid .card >> text=朝のトルソ >> xpath=.. >> .th'); await p.waitForTimeout(300);
  console.log('open: weight', before, '->', await p.evaluate(() => Math.round(__torso.state.P.weight * 100)), 'injected nodes', await p.evaluate(() => document.querySelectorAll('#g-grid img[src=x], #g-grid b').length));
  await p.click('#g-grid .card >> text=朝のトルソ >> xpath=.. >> text=削除'); await p.waitForTimeout(300);
  console.log('after delete:', (await cards()).length, 'thumb bytes', await p.evaluate(() => __store.works.u_me.items[0].thumb.length), 'errors', errs);
  await b.close();
})();
