// The public site end to end, against `wrangler dev` with DEV_LOGIN=1: post from the editor, view, like, comment, report, delete.
const { chromium } = require('playwright');
const B = process.argv[3] || 'http://127.0.0.1:8787', out = process.argv[2] || '/tmp/site';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = async (name) => { const c = await b.newContext({ viewport: { width: 1300, height: 950 } }); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(name + ': ' + String(e).slice(0, 160))); p.on('dialog', (d) => d.accept('test')); if (name) await p.goto(B + '/auth/dev?as=' + name + '&back=/'); return p; };
  const log = (...a) => console.log(...a);
  // signed out: the editor offers the gallery and publishing
  const anon = await ctx(''); await anon.goto(B + '/'); await anon.waitForSelector('#note'); await anon.waitForTimeout(800);
  log('anon feed:', (await anon.textContent('#note')).slice(0, 30), '| header:', await anon.textContent('#me-slot'));
  // alice posts from the editor
  const a = await ctx('alice'); await a.goto(B + '/make#weight=0.7&cup=0.8&contra=0.6&head=0'); await a.waitForSelector('#publish:not([hidden])', { timeout: 60000 }); await a.waitForTimeout(6000);
  await a.click('#publish'); await a.waitForSelector('#pub:not([hidden])'); await a.fill('#pub-title', '<img src=x onerror=alert(1)>テスト'); await a.screenshot({ path: out + '-publish.png' });
  await a.click('#pub-go'); await a.waitForURL(/\/w\//, { timeout: 30000 }); await a.waitForSelector('#work:not([hidden])'); const wurl = a.url(), id = wurl.split('/w/')[1];
  log('posted', id, '| title:', await a.textContent('#title'), '| injected nodes:', await a.evaluate(() => document.querySelectorAll('#title img').length), '| open href ok:', (await a.getAttribute('#open', 'href')).startsWith('/make#weight=0.7'));
  const img = await a.evaluate(async (u) => { const r = await fetch(u); return [r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength]; }, '/img/' + id); log('image', img.join(' '));
  // bob likes, comments, reports
  const bb = await ctx('bob'); await bb.goto(wurl); await bb.waitForSelector('#say:not([hidden])');
  await bb.click('#like'); await bb.waitForTimeout(500); log('bob like ->', (await bb.textContent('#like')).trim());
  await bb.fill('#body', 'いい形ですね <b>bold</b>\n2行目'); await bb.click('#say button'); await bb.waitForSelector('.cm'); log('comment:', JSON.stringify(await bb.textContent('.cm p')), '| html nodes:', await bb.evaluate(() => document.querySelectorAll('.cm p *').length));
  await bb.click('#like'); await bb.waitForTimeout(400); const un = (await bb.textContent('#like')).trim(); await bb.click('#like'); await bb.waitForTimeout(400); log('unlike/like ->', un, (await bb.textContent('#like')).trim());
  await bb.screenshot({ path: out + '-work.png' });
  // rules: other people cannot delete; requests from elsewhere are refused; bad input is refused
  const r = await bb.evaluate(async (id) => { const j = (p, m, body, h) => fetch(p, { method: m, headers: Object.assign(body ? { 'content-type': 'application/json' } : {}, h || {}), body: body ? JSON.stringify(body) : undefined }).then((r) => r.status);
    return { delOther: await j('/api/works/' + id, 'DELETE'), badImage: await j('/api/works', 'POST', { title: 'x', code: 'a=1', image: 'data:image/webp;base64,AAAA' }), badCode: await j('/api/works', 'POST', { title: 'x', code: '<script>', image: 'x' }), empty: await j('/api/works/' + id + '/comments', 'POST', { body: '   ' }), admin: await j('/api/admin/reports', 'GET'), form: await fetch('/api/works/' + id + '/like', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' }).then((r) => r.status) }; }, id);
  log('rules', JSON.stringify(r));
  const cross = await (await b.newContext()).request.post(B + '/api/works/' + id + '/like', { headers: { origin: 'https://evil.example', 'content-type': 'application/json', cookie: (await bb.context().cookies()).map((c) => c.name + '=' + c.value).join('; ') }, data: '{}' }); log('cross-site post', cross.status());
  const ck = (await bb.context().cookies()).find((c) => c.name === 'sid'); log('cookie httpOnly', ck.httpOnly, 'sameSite', ck.sameSite);
  // feed and profile
  await anon.goto(B + '/'); await anon.waitForSelector('.card'); log('feed cards', await anon.locator('.card').count(), '|', (await anon.textContent('.card .t')).slice(0, 40), '|', (await anon.textContent('.card .m')).trim());
  await anon.screenshot({ path: out + '-feed.png' });
  await anon.goto(B + '/u/alice'); await anon.waitForSelector('.card'); log('profile cards', await anon.locator('.card').count(), await anon.textContent('#h'));
  const og = await (await anon.request.get(wurl)).text(); log('og:image', /property="og:image" content="[^"]+\/img\//.test(og), '| title escaped', !/<title>[^<]*<img/.test(og) && og.includes('&lt;img') || og.includes('<title>&lt;'));
  // open in the editor from the piece
  await anon.goto(wurl); await anon.waitForSelector('#work:not([hidden])'); await anon.click('#open'); await anon.waitForURL(/\/make#/); log('opened in editor:', anon.url().split('#')[1].slice(0, 30));
  // five reports hide it; alice deletes her comment thread and the piece
  for (const n of ['c1', 'c2', 'c3', 'c4', 'c5']) { const p = await ctx(n); await p.goto(wurl); await p.waitForSelector('#work:not([hidden])'); await p.click('#report'); await p.waitForTimeout(350); await p.context().close(); }
  await anon.goto(B + '/'); await anon.waitForTimeout(900); log('after 5 reports, feed cards', await anon.locator('.card').count());
  await a.goto(wurl); await a.waitForSelector('#work:not([hidden])'); log('owner still sees it, comments', await a.locator('.cm').count());
  await a.click('.cm .x'); await a.waitForTimeout(500); log('owner removed comment ->', await a.locator('.cm').count());
  await a.click('#del'); await a.waitForURL(B + '/'); const gone = await a.evaluate((id) => fetch('/api/works/' + id).then((r) => r.status), id); log('deleted ->', gone);
  // leaving removes the account
  await bb.goto(B + '/'); await bb.waitForSelector('.me'); const left = await bb.evaluate(() => fetch('/api/me', { method: 'DELETE' }).then((r) => r.status)); const me = await bb.evaluate(() => fetch('/api/me').then((r) => r.json())); log('leave', left, 'then user', me.user);
  // phone
  const ph = await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1 }); const pp = await ph.newPage(); await pp.goto(B + '/'); await pp.waitForTimeout(900); log('phone overflow', await pp.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await pp.screenshot({ path: out + '-phone.png' });
  log('errors', JSON.stringify(errs)); await b.close();
})();
