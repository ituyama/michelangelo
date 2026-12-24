// Michelangelo's server: sign-in with X, posted pieces, likes, comments, reports. Everything else is static files.
const DAY = 86400000, SESSION_DAYS = 30, HIDE_AT_REPORTS = 5;
const LIMIT = { title: 40, comment: 280, code: 3000, image: 300000, worksPerUser: 60, worksPerDay: 20, commentsPerMin: 6, reason: 200 };

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, headers) });
const fail = (status, error) => json({ error }, status);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const rand = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sha256 = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
const newId = () => b64url(crypto.getRandomValues(new Uint8Array(9)));
const cookies = (req) => Object.fromEntries((req.headers.get('cookie') || '').split(/;\s*/).filter(Boolean).map((c) => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; }));
const cookie = (name, value, maxAge, secure) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
const clean = (s, max) => typeof s === 'string' ? s.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, max) : '';
const admins = (env) => String(env.ADMIN_X_IDS || '').split(',').map((s) => s.trim()).filter(Boolean);

async function currentUser(req, env) {
  const sid = cookies(req).sid; if (!sid || !/^[0-9a-f]{64}$/.test(sid)) return null;
  const row = await env.DB.prepare('SELECT u.id, u.username, u.name, u.avatar FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires_at > ?').bind(hex(await sha256(sid)), Date.now()).first();
  if (row) row.admin = admins(env).includes(row.id);
  return row || null;
}
async function startSession(env, userId, secure) {
  const sid = rand(32);
  await env.DB.prepare('INSERT INTO sessions (hash, user_id, expires_at) VALUES (?, ?, ?)').bind(hex(await sha256(sid)), userId, Date.now() + SESSION_DAYS * DAY).run();
  return cookie('sid', sid, SESSION_DAYS * 86400, secure);
}
const pubUser = (r, p = '') => ({ id: r[p + 'uid'] || r.id, username: r[p + 'username'] || r.username, name: r[p + 'name'] || r.name, avatar: r[p + 'avatar'] || r.avatar || '' });
const pubWork = (r) => ({ id: r.id, title: r.title, likes: r.likes, comments: r.comments, t: r.created_at, image: `/img/${r.id}`, liked: !!r.liked, by: { id: r.user_id, username: r.username, name: r.name, avatar: r.avatar || '' } });
const WORK_COLS = 'w.id, w.title, w.likes, w.comments, w.created_at, w.user_id, u.username, u.name, u.avatar';

// ---------------------------------------------------------------- sign-in with X (OAuth 2.0, authorization code with PKCE)
async function xLogin(req, env, url) {
  if (!env.X_CLIENT_ID || !env.X_CLIENT_SECRET) return new Response('Xログインはまだ設定されていません。', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const state = rand(16), verifier = b64url(crypto.getRandomValues(new Uint8Array(32))), challenge = b64url(await sha256(verifier));
  const back = url.searchParams.get('back') || '/', safeBack = /^\/[A-Za-z0-9/_\-#=&.%]*$/.test(back) && !back.startsWith('//') ? back : '/';
  const q = new URLSearchParams({ response_type: 'code', client_id: env.X_CLIENT_ID, redirect_uri: url.origin + '/auth/x/callback', scope: 'users.read tweet.read', state, code_challenge: challenge, code_challenge_method: 'S256' });
  return new Response(null, { status: 302, headers: { location: 'https://x.com/i/oauth2/authorize?' + q.toString().replace(/\+/g, '%20'), 'set-cookie': cookie('ox', `${state}.${verifier}.${encodeURIComponent(safeBack)}`, 600, url.protocol === 'https:'), 'cache-control': 'no-store' } });
}
async function xCallback(req, env, url) {
  const secure = url.protocol === 'https:', ox = (cookies(req).ox || '').split('.'), state = ox[0], verifier = ox[1], back = ox.slice(2).join('.');
  const done = (to, extra = []) => { const h = new Headers({ location: to, 'cache-control': 'no-store' }); h.append('set-cookie', cookie('ox', '', 0, secure)); for (const c of extra) h.append('set-cookie', c); return new Response(null, { status: 302, headers: h }); };
  const code = url.searchParams.get('code');
  if (!code || !state || url.searchParams.get('state') !== state) return done('/?login=failed');
  const tok = await fetch('https://api.x.com/2/oauth2/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: 'Basic ' + btoa(env.X_CLIENT_ID + ':' + env.X_CLIENT_SECRET) },
    body: new URLSearchParams({ code, grant_type: 'authorization_code', redirect_uri: url.origin + '/auth/x/callback', code_verifier: verifier }) });
  if (!tok.ok) { console.log('x token', tok.status); return done('/?login=failed'); }
  const access = (await tok.json()).access_token;
  const me = await fetch('https://api.x.com/2/users/me?user.fields=profile_image_url', { headers: { authorization: 'Bearer ' + access } });
  if (!me.ok) { console.log('x me', me.status); return done('/?login=failed'); }
  const d = (await me.json()).data || {}; if (!d.id || !/^\d{1,30}$/.test(String(d.id))) return done('/?login=failed');
  const avatar = typeof d.profile_image_url === 'string' && /^https:\/\/pbs\.twimg\.com\/[A-Za-z0-9/_\-.]+$/.test(d.profile_image_url) ? d.profile_image_url : '';
  await upsertUser(env, String(d.id), clean(d.username, 30) || 'user', clean(d.name, 60) || clean(d.username, 30) || 'user', avatar);
  return done(decodeURIComponent(back || '/') || '/', [await startSession(env, String(d.id), secure)]); // the X token is not kept: it was only needed to learn who signed in
}
const upsertUser = (env, id, username, name, avatar) => env.DB.prepare('INSERT INTO users (id, username, name, avatar, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET username = excluded.username, name = excluded.name, avatar = excluded.avatar').bind(id, username, name, avatar, Date.now()).run();

// ---------------------------------------------------------------- stand-in sign-in (MOCK_LOGIN=1), until X sign-in is set up
// Anyone can pick a display name and gets an account tied to this browser's session. It proves nothing about who they are.
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safeBack = (b) => typeof b === 'string' && /^\/[A-Za-z0-9/_\-#=&.%+]*$/.test(b) && !b.startsWith('//') ? b : '/';
async function mockLogin(req, env, url) {
  if (req.method === 'POST') {
    if (req.headers.get('origin') !== url.origin) return new Response('forbidden', { status: 403 });
    const f = await req.formData(), name = clean(f.get('name'), 30) || 'ゲスト', back = safeBack(f.get('back'));
    const id = 'm' + rand(8), username = ((name.normalize('NFKC').match(/[A-Za-z0-9_]/g) || []).join('').slice(0, 12) || 'guest') + '_' + rand(2);
    await upsertUser(env, id, username, name, '');
    return new Response(null, { status: 303, headers: { location: back, 'set-cookie': await startSession(env, id, url.protocol === 'https:'), 'cache-control': 'no-store' } });
  }
  const back = safeBack(url.searchParams.get('back'));
  return new Response(`<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>仮ログイン | Michelangelo</title><link rel="stylesheet" href="/site.css">
<style>main{max-width:380px;padding-top:14vh}h2{font:400 40px/1 var(--disp);margin:0 0 10px}p{color:var(--dim);margin:0 0 22px}input[type=text]{width:100%;padding:11px 12px;background:transparent;border:1px solid var(--line);border-radius:2px;outline:none;margin-bottom:10px}input[type=text]:focus{border-color:var(--ink)}.btn{width:100%;padding:11px}</style></head>
<body><main><h2>仮ログイン</h2><p>Xログインを用意するまでの仮の入口です。表示名を決めるだけで入れます。アカウントはこのブラウザに結びつき、ログアウトすると同じアカウントには戻れません。</p>
<form method="post" action="/auth/mock"><input type="hidden" name="back" value="${esc(back)}"><input type="text" name="name" maxlength="30" placeholder="表示名" autofocus required><button class="btn primary" type="submit">この名前で入る</button></form></main></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

// ---------------------------------------------------------------- api
async function api(req, env, url, path) {
  const m = req.method, seg = path.split('/').filter(Boolean); // ['api', ...]
  if (m !== 'GET' && m !== 'HEAD') { // anything that changes data must come from our own pages
    if (req.headers.get('origin') !== url.origin) return fail(403, 'origin');
    if (m === 'POST' && !(req.headers.get('content-type') || '').startsWith('application/json')) return fail(415, 'json');
  }
  const user = await currentUser(req, env), need = () => user ? null : fail(401, 'login');
  const body = async () => { try { const t = await req.text(); if (t.length > 600000) return null; return JSON.parse(t || '{}'); } catch (e) { return null; } };

  if (seg[1] === 'me' && seg.length === 2) {
    if (m === 'GET') return json({ user: user ? { id: user.id, username: user.username, name: user.name, avatar: user.avatar, admin: user.admin } : null, login: !!(env.X_CLIENT_ID && env.X_CLIENT_SECRET), mock: env.MOCK_LOGIN === '1', dev: env.DEV_LOGIN === '1' });
    if (m === 'DELETE') { const e = need(); if (e) return e; await deleteUser(env, user.id); return json({ ok: true }, 200, { 'set-cookie': cookie('sid', '', 0, url.protocol === 'https:') }); }
  }
  if (seg[1] === 'logout' && m === 'POST') {
    const sid = cookies(req).sid; if (sid) await env.DB.prepare('DELETE FROM sessions WHERE hash = ?').bind(hex(await sha256(sid))).run();
    return json({ ok: true }, 200, { 'set-cookie': cookie('sid', '', 0, url.protocol === 'https:') });
  }
  if (seg[1] === 'works' && seg.length === 2) {
    if (m === 'GET') {
      const sort = url.searchParams.get('sort') === 'top' ? 'top' : 'new', by = url.searchParams.get('by'), off = Math.max(0, Math.min(5000, +url.searchParams.get('offset') || 0)), n = 24;
      const where = ['w.hidden = 0'], args = [user ? user.id : '']; if (by) { where.push('u.username = ? COLLATE NOCASE'); args.push(by); }
      const rows = await env.DB.prepare(`SELECT ${WORK_COLS}, (SELECT 1 FROM likes l WHERE l.work_id = w.id AND l.user_id = ?) AS liked FROM works w JOIN users u ON u.id = w.user_id WHERE ${where.join(' AND ')} ORDER BY ${sort === 'top' ? 'w.likes DESC, ' : ''}w.created_at DESC LIMIT ${n + 1} OFFSET ${off}`).bind(...args).all();
      const list = rows.results.slice(0, n).map(pubWork); return json({ works: list, next: rows.results.length > n ? off + n : null });
    }
    if (m === 'POST') {
      const e = need(); if (e) return e; const b = await body(); if (!b) return fail(400, 'body');
      const title = clean(b.title, LIMIT.title), code = typeof b.code === 'string' ? b.code : '';
      if (code.length > LIMIT.code || !/^[A-Za-z0-9_=&.\-%+]*$/.test(code)) return fail(400, 'code');
      const img = dataUrl(b.image); if (!img) return fail(400, 'image');
      const c = await env.DB.prepare('SELECT (SELECT COUNT(*) FROM works WHERE user_id = ?1) AS total, (SELECT COUNT(*) FROM works WHERE user_id = ?1 AND created_at > ?2) AS today').bind(user.id, Date.now() - DAY).first();
      if (c.total >= LIMIT.worksPerUser) return fail(429, 'too_many_works'); if (c.today >= LIMIT.worksPerDay) return fail(429, 'slow_down');
      const id = newId();
      await env.DB.prepare('INSERT INTO works (id, user_id, title, code, image, image_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, user.id, title, code, img.bytes, img.type, Date.now()).run();
      return json({ id }, 201);
    }
  }
  if (seg[1] === 'works' && seg[2] && /^[A-Za-z0-9_-]{6,20}$/.test(seg[2])) {
    const id = seg[2];
    const work = await env.DB.prepare(`SELECT ${WORK_COLS}, w.code, w.hidden, (SELECT 1 FROM likes l WHERE l.work_id = w.id AND l.user_id = ?) AS liked FROM works w JOIN users u ON u.id = w.user_id WHERE w.id = ?`).bind(user ? user.id : '', id).first();
    const canSee = work && (!work.hidden || (user && (user.admin || user.id === work.user_id)));
    if (!canSee) return fail(404, 'not_found');
    if (seg.length === 3) {
      if (m === 'GET') return json({ work: Object.assign(pubWork(work), { code: work.code, hidden: !!work.hidden, mine: !!user && user.id === work.user_id }) });
      if (m === 'DELETE') { const e = need(); if (e) return e; if (user.id !== work.user_id && !user.admin) return fail(403, 'not_yours'); await deleteWork(env, id); return json({ ok: true }); }
    }
    if (seg[3] === 'like' && seg.length === 4 && (m === 'POST' || m === 'DELETE')) {
      const e = need(); if (e) return e;
      const r = m === 'POST' ? await env.DB.prepare('INSERT OR IGNORE INTO likes (work_id, user_id, created_at) VALUES (?, ?, ?)').bind(id, user.id, Date.now()).run() : await env.DB.prepare('DELETE FROM likes WHERE work_id = ? AND user_id = ?').bind(id, user.id).run();
      if (r.meta.changes) await env.DB.prepare('UPDATE works SET likes = (SELECT COUNT(*) FROM likes WHERE work_id = ?1) WHERE id = ?1').bind(id).run();
      const n = await env.DB.prepare('SELECT likes FROM works WHERE id = ?').bind(id).first(); return json({ likes: n.likes, liked: m === 'POST' });
    }
    if (seg[3] === 'comments' && seg.length === 4) {
      if (m === 'GET') {
        const rows = await env.DB.prepare('SELECT c.id, c.body, c.created_at, c.user_id, u.username, u.name, u.avatar FROM comments c JOIN users u ON u.id = c.user_id WHERE c.work_id = ? AND c.hidden = 0 ORDER BY c.created_at LIMIT 500').bind(id).all();
        return json({ comments: rows.results.map((r) => ({ id: r.id, body: r.body, t: r.created_at, mine: !!user && (user.id === r.user_id), by: { id: r.user_id, username: r.username, name: r.name, avatar: r.avatar || '' } })) });
      }
      if (m === 'POST') {
        const e = need(); if (e) return e; const b = await body(); if (!b) return fail(400, 'body');
        const text = clean(b.body, LIMIT.comment); if (!text) return fail(400, 'empty');
        const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM comments WHERE user_id = ? AND created_at > ?').bind(user.id, Date.now() - 60000).first(); if (c.n >= LIMIT.commentsPerMin) return fail(429, 'slow_down');
        const cid = newId(), t = Date.now();
        await env.DB.batch([env.DB.prepare('INSERT INTO comments (id, work_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)').bind(cid, id, user.id, text, t), env.DB.prepare('UPDATE works SET comments = (SELECT COUNT(*) FROM comments WHERE work_id = ?1 AND hidden = 0) WHERE id = ?1').bind(id)]);
        return json({ comment: { id: cid, body: text, t, mine: true, by: { id: user.id, username: user.username, name: user.name, avatar: user.avatar } } }, 201);
      }
    }
  }
  if (seg[1] === 'comments' && seg[2] && seg.length === 3 && m === 'DELETE') {
    const e = need(); if (e) return e;
    const c = await env.DB.prepare('SELECT c.user_id, c.work_id, w.user_id AS owner FROM comments c JOIN works w ON w.id = c.work_id WHERE c.id = ?').bind(seg[2]).first(); if (!c) return fail(404, 'not_found');
    if (c.user_id !== user.id && c.owner !== user.id && !user.admin) return fail(403, 'not_yours'); // your own comment, or any comment on your own piece
    await env.DB.batch([env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(seg[2]), env.DB.prepare("DELETE FROM reports WHERE kind = 'comment' AND target = ?").bind(seg[2]), env.DB.prepare('UPDATE works SET comments = (SELECT COUNT(*) FROM comments WHERE work_id = ?1 AND hidden = 0) WHERE id = ?1').bind(c.work_id)]);
    return json({ ok: true });
  }
  if (seg[1] === 'report' && seg.length === 2 && m === 'POST') {
    const e = need(); if (e) return e; const b = await body(); if (!b) return fail(400, 'body');
    const kind = b.kind === 'comment' ? 'comment' : 'work', target = typeof b.id === 'string' && /^[A-Za-z0-9_-]{6,20}$/.test(b.id) ? b.id : null; if (!target) return fail(400, 'id');
    const table = kind === 'work' ? 'works' : 'comments', row = await env.DB.prepare(`SELECT ${kind === 'work' ? 'id' : 'work_id'} AS w FROM ${table} WHERE id = ?`).bind(target).first(); if (!row) return fail(404, 'not_found');
    await env.DB.prepare('INSERT OR IGNORE INTO reports (kind, target, user_id, reason, created_at) VALUES (?, ?, ?, ?, ?)').bind(kind, target, user.id, clean(b.reason, LIMIT.reason), Date.now()).run();
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE kind = ? AND target = ?').bind(kind, target).first();
    if (n.n >= HIDE_AT_REPORTS) { // enough different people flagged it: out of sight until someone with the admin role looks
      await env.DB.prepare(`UPDATE ${table} SET hidden = 1 WHERE id = ?`).bind(target).run();
      if (kind === 'comment') await env.DB.prepare('UPDATE works SET comments = (SELECT COUNT(*) FROM comments WHERE work_id = ?1 AND hidden = 0) WHERE id = ?1').bind(row.w).run();
    }
    return json({ ok: true });
  }
  if (seg[1] === 'admin' && seg[2] === 'reports' && m === 'GET') {
    if (!user || !user.admin) return fail(403, 'admin');
    const rows = await env.DB.prepare('SELECT kind, target, COUNT(*) AS n, MAX(created_at) AS t, GROUP_CONCAT(reason, " / ") AS reasons FROM reports GROUP BY kind, target ORDER BY t DESC LIMIT 200').all();
    return json({ reports: rows.results });
  }
  if (seg[1] === 'admin' && seg[2] === 'restore' && m === 'POST') {
    if (!user || !user.admin) return fail(403, 'admin'); const b = await body(); if (!b || typeof b.id !== 'string') return fail(400, 'body');
    const table = b.kind === 'comment' ? 'comments' : 'works';
    await env.DB.batch([env.DB.prepare(`UPDATE ${table} SET hidden = 0 WHERE id = ?`).bind(b.id), env.DB.prepare('DELETE FROM reports WHERE kind = ? AND target = ?').bind(b.kind === 'comment' ? 'comment' : 'work', b.id)]);
    return json({ ok: true });
  }
  return fail(404, 'not_found');
}
function dataUrl(s) { // a small WebP or JPEG, checked by its first bytes rather than by what it says it is
  if (typeof s !== 'string' || s.length > LIMIT.image * 1.4) return null;
  const m = /^data:image\/(webp|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(s); if (!m) return null;
  let bin; try { bin = atob(m[2]); } catch (e) { return null; }
  if (bin.length > LIMIT.image || bin.length < 100) return null;
  const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const webp = bin.slice(0, 4) === 'RIFF' && bin.slice(8, 12) === 'WEBP', jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (m[1] === 'webp' ? !webp : !jpeg) return null;
  return { bytes, type: 'image/' + m[1] };
}
const deleteWork = (env, id) => env.DB.batch([
  env.DB.prepare("DELETE FROM reports WHERE (kind = 'work' AND target = ?1) OR (kind = 'comment' AND target IN (SELECT id FROM comments WHERE work_id = ?1))").bind(id),
  env.DB.prepare('DELETE FROM comments WHERE work_id = ?').bind(id), env.DB.prepare('DELETE FROM likes WHERE work_id = ?').bind(id), env.DB.prepare('DELETE FROM works WHERE id = ?').bind(id)]);
async function deleteUser(env, uid) { // leaving takes everything with it: pieces, comments, likes, sessions
  const works = await env.DB.prepare('SELECT id FROM works WHERE user_id = ?').bind(uid).all(); for (const w of works.results) await deleteWork(env, w.id);
  const touched = await env.DB.prepare('SELECT DISTINCT work_id FROM comments WHERE user_id = ?1 UNION SELECT work_id FROM likes WHERE user_id = ?1').bind(uid).all();
  await env.DB.batch([env.DB.prepare('DELETE FROM comments WHERE user_id = ?').bind(uid), env.DB.prepare('DELETE FROM likes WHERE user_id = ?').bind(uid), env.DB.prepare('DELETE FROM reports WHERE user_id = ?').bind(uid), env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(uid), env.DB.prepare('DELETE FROM users WHERE id = ?').bind(uid)]);
  for (const t of touched.results) await env.DB.prepare('UPDATE works SET likes = (SELECT COUNT(*) FROM likes WHERE work_id = ?1), comments = (SELECT COUNT(*) FROM comments WHERE work_id = ?1 AND hidden = 0) WHERE id = ?1').bind(t.work_id).run();
}

// ---------------------------------------------------------------- pages
async function image(env, id) {
  const r = await env.DB.prepare('SELECT image, image_type FROM works WHERE id = ?').bind(id).first(); if (!r) return new Response('not found', { status: 404 });
  return new Response(r.image instanceof ArrayBuffer ? r.image : new Uint8Array(r.image), { headers: { 'content-type': r.image_type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
}
async function workPage(req, env, url, id) { // the piece's own page, with a preview card for links pasted elsewhere
  const page = await env.ASSETS.fetch(new Request(url.origin + '/work', req)); if (!page.ok) return page;
  const w = await env.DB.prepare('SELECT w.title, u.name FROM works w JOIN users u ON u.id = w.user_id WHERE w.id = ? AND w.hidden = 0').bind(id).first(); if (!w) return page;
  const title = `${w.title || '無題'} — ${w.name}`, tags = [['og:title', title], ['og:type', 'article'], ['og:url', url.origin + '/w/' + id], ['og:image', url.origin + '/img/' + id], ['og:site_name', 'Michelangelo'], ['twitter:card', 'summary_large_image'], ['twitter:title', title], ['twitter:image', url.origin + '/img/' + id]];
  return new HTMLRewriter().on('title', { element(e) { e.setInnerContent(title + ' | Michelangelo'); } })
    .on('head', { element(e) { for (const [k, v] of tags) e.append(`<meta ${k.startsWith('og:') ? 'property' : 'name'}="${k}" content="${v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}">`, { html: true }); } }).transform(page);
}
const SECURITY = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY' };
export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname; let res;
    try {
      if (path.startsWith('/api/')) res = await api(req, env, url, path);
      else if (path === '/auth/x/login') res = await xLogin(req, env, url);
      else if (path === '/auth/x/callback') res = await xCallback(req, env, url);
      else if (path === '/auth/mock' && env.MOCK_LOGIN === '1') res = await mockLogin(req, env, url);
      else if (path === '/auth/dev' && env.DEV_LOGIN === '1') { // local testing only: never set DEV_LOGIN on the deployed site
        const n = (url.searchParams.get('as') || 'tester').replace(/[^a-z0-9_]/gi, '').slice(0, 15) || 'tester', id = '9' + [...n].map((c) => c.charCodeAt(0) % 10).join('');
        await upsertUser(env, id, n, n, ''); res = new Response(null, { status: 302, headers: { location: url.searchParams.get('back') || '/', 'set-cookie': await startSession(env, id, false) } });
      }
      else if (/^\/img\/[A-Za-z0-9_-]{6,20}$/.test(path)) res = await image(env, path.slice(5));
      else if (/^\/w\/[A-Za-z0-9_-]{6,20}$/.test(path)) res = await workPage(req, env, url, path.slice(3));
      else if (/^\/u\/[A-Za-z0-9_]{1,30}$/.test(path)) res = await env.ASSETS.fetch(new Request(url.origin + '/gallery', req));
      else if (path === '/') res = await env.ASSETS.fetch(new Request(url.origin + '/gallery', req));
      else if (path === '/make') res = await env.ASSETS.fetch(new Request(url.origin + '/', req)); // the editor is index.html, which the asset server keeps at its root
      else res = await env.ASSETS.fetch(req);
    } catch (e) { console.log('error', path, e && e.message); res = fail(500, 'server'); }
    res = new Response(res.body, res); for (const k in SECURITY) res.headers.set(k, SECURITY[k]);
    return res;
  },
};
