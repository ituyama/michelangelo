// The command line with a stand-in for Claude: prints the prompt size, feeds back a canned answer and checks what was applied.
const { chromium, devices } = require('playwright');
(async () => {
  const out = process.argv[2];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [n, o] of [['d', { viewport: { width: 1440, height: 900 } }], ['m', { ...devices['iPhone 13'], defaultBrowserType: undefined }]]) {
    const c = await b.newContext(o), p = await c.newPage(); const errs = [];
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { window.__answers = []; window.claude = { use: async (name) => name !== 'sample' ? null : async (input) => { window.__prompt = input; await new Promise((r) => setTimeout(r, 400)); return { text: window.__answers.shift() || 'すみません', truncated: false }; } }; });
    await p.goto('http://localhost:8765/index.html#head=0&fine=2');
    await p.waitForFunction(() => document.body.classList.contains('ready') && document.body.classList.contains('llm'), null, { timeout: 120000 });
    const st = () => p.evaluate(() => ({ cup: Math.round(__torso.state.P.cup * 100), waist: Math.round(__torso.state.P.waist * 100), mat: document.querySelector('#mat').selectedOptions[0].textContent, head: __torso.state.head, yaw: +__torso.state.yaw.toFixed(2),
      chips: [...document.querySelectorAll('.chips button.on')].map((x) => x.textContent).join(','), reply: ([...document.querySelectorAll('#chat-log .msg.bot .say')].pop() || {}).textContent, tags: ([...document.querySelectorAll('#chat-log .msg.bot')].pop() || document.body).querySelectorAll('.tags span').length, undo: !document.querySelector('#undo').disabled }));
    const say = async (text, answer) => { await p.evaluate((a) => __answers.push(a), answer); await p.fill('#ask-in', text); await p.press('#ask-in', 'Enter'); await p.waitForFunction(() => !document.querySelector('#ask').classList.contains('busy'), null, { timeout: 30000 }); await p.waitForTimeout(300); return st(); };
    if (n === 'm') await p.tap('#tabs button[data-tab=chat]');
    console.log(n, 'before', JSON.stringify(await st()));
    console.log(n, 'ok    ', JSON.stringify(await say('胸を少し大きく、腰を細く、背面を見せて', '```json\n{"params":{"cup":62,"waist":-25,"nope":5,"hips":"x"},"preset":null,"pose":"螺旋","bust":null,"material":"ブロンズ","head":"球","plinth":null,"view":"背面","reply":"胸を少し大きく、腰を細くし、背面に回しました。"}\n```')));
    if (n === 'd') console.log('prompt chars', await p.evaluate(() => __prompt.length));
    await p.waitForTimeout(1200); await p.screenshot({ path: `${out}-${n}.png` }); await p.screenshot({ path: `${out}-${n}0.png` });
    console.log(n, 'junk  ', JSON.stringify(await say('今日の天気は?', '天気は分かりません')));
    console.log(n, 'refuse', JSON.stringify(await say('女優の○○を再現して', '{"params":{},"reply":"実在の人物の再現はできません。"}')));
    console.log(n, 'errors', errs); await c.close();
  }
  await b.close();
})();
