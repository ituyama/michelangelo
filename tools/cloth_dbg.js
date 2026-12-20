const fs = require('fs'), path = require('path'); const T = require('../src/core.js');
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data.json'))); const b = fs.readFileSync(path.join(__dirname, '../src/data.bin'));
const model = T.loadData(meta, b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const m = T.createBuilder(model, 2).build(Object.assign(T.defaults(), { contra: 0.9, twist: -0.35, armL: -1, armR: -1 }), { plinth: true, head: 1 });
const cloth = T.createCloth(); cloth.setColliders(m.veil);
console.log('frame top', m.veil.frame.top.map((v) => v.toFixed(2)), 'L', m.veil.frame.L.toFixed(3));
let prev = null;
for (let s = 1; s <= 600; s++) {
  const mv = cloth.step();
  if (s % 50 === 0) {
    const cm = cloth.mesh(), n = cm.pos.length / 6; let worst = 0, wi = 0;
    if (prev) for (let i = 0; i < n; i++) { const d = Math.hypot(cm.pos[i * 3] - prev[i * 3], cm.pos[i * 3 + 1] - prev[i * 3 + 1], cm.pos[i * 3 + 2] - prev[i * 3 + 2]); if (d > worst) { worst = d; wi = i; } }
    let nan = 0; for (let i = 0; i < n * 3; i++) if (!isFinite(cm.pos[i])) nan++;
    console.log(s, 'nan', nan, 'move/h', mv.toFixed(3), 'y', cm.y0.toFixed(2), cm.y1.toFixed(2), 'worst vertex moved', worst.toFixed(3), 'at', [cm.pos[wi * 3], cm.pos[wi * 3 + 1], cm.pos[wi * 3 + 2]].map((v) => v.toFixed(2)).join(','));
    prev = cm.pos.slice(0, n * 3);
  }
}
