// drawing cost in a large window: buffer size and time per frame (software GL, so only the ratio between runs means anything)
const { chromium } = require('playwright');
(async () => {
  const [port, out] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 2200, height: 1300 }, deviceScaleFactor: 2 }); const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://localhost:${port}/index.html`);
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
  await p.waitForTimeout(500); await p.waitForFunction(() => !__torso.pending(), null, { timeout: 120000 }); await p.evaluate(() => __torso.settle()); await p.waitForTimeout(1500);
  const time = (n) => p.evaluate(async (n) => {
    const c = document.querySelector('#view'), gl = c.getContext('webgl2'), px = new Uint8Array(4); const ts = [];
    for (let i = 0; i < n; i++) {
      __torso.state.yaw += 0.05; __torso.redraw();
      const t = performance.now(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ts.push(performance.now() - t);
    }
    ts.sort((a, b) => a - b); return { buf: c.width + 'x' + c.height, ms: Math.round(ts[ts.length >> 1]) };
  }, n);
  console.log('first frames', JSON.stringify(await time(2)), 'while turning', JSON.stringify(await time(8)));
  await p.waitForTimeout(1500);
  console.log('at rest', await p.evaluate(() => { const c = document.querySelector('#view'); return c.width + 'x' + c.height; }), 'errors', errs);
  if (out) await p.screenshot({ path: out });
  await b.close();
})();
