// Veil solved on the GPU vs on the CPU: let it fall in real time (no forced settle) and compare.
// usage: node tools/gpucloth.js <out-prefix> [extra hash]
const { chromium } = require('playwright');
(async () => {
  const [out, extra] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const mode of (process.env.MODES || 'gpu=1,gpu=0').split(',')) {
    const p = await b.newPage({ viewport: { width: 1300, height: 1000 } }); const errs = [];
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 200)); }); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:8765/index.html#${mode}${extra ? '&' + extra : ''}`);
    await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 120000 });
    const t0 = Date.now();
    // time the page spends per frame while the cloth is falling
    await p.evaluate(() => { window.__gaps = []; let last = performance.now(); (function tick() { const n = performance.now(); __gaps.push(n - last); last = n; requestAnimationFrame(tick); })(); });
    await p.waitForFunction(() => !__torso.busy(), null, { timeout: 300000, polling: 250 });
    const r = await p.evaluate(() => { const c = __torso.cloth(), g = __gaps.slice().sort((a, b) => a - b), x = c.gpu.x; let y0 = 1e9, bad = 0; for (let i = 0; i < x.length; i += 3) { if (!isFinite(x[i])) bad++; if (x[i + 1] < y0) y0 = x[i + 1]; }
      return { gpu: !!c.isGpu, dead: !!c.dead, frames: g.length, medianFrameMs: Math.round(g[g.length >> 1]), p90: Math.round(g[Math.floor(g.length * 0.9)]), lowestPoint: +y0.toFixed(3), nonFinite: bad }; });
    console.log(mode, 'rest after', ((Date.now() - t0) / 1000).toFixed(1), 's', JSON.stringify(r), 'messages', errs);
    await p.waitForTimeout(800); await p.screenshot({ path: `${out}-${mode.replace('=', '')}.png`, clip: { x: 150, y: 40, width: 700, height: 900 } });
    await p.close();
  }
  await b.close();
})();
