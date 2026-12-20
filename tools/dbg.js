const fs = require('fs'), path = require('path');
const T = require('../src/core.js');
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data.json')));
const b = fs.readFileSync(path.join(__dirname, '../src/data.bin'));
const model = T.loadData(meta, b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const builder = T.createBuilder(model, 2);
function open(mesh) {
  const id = new Map(), w = [], rep = [];
  for (let i = 0; i < mesh.pos.length; i += 3) {
    const k = mesh.pos[i].toFixed(5) + ',' + mesh.pos[i + 1].toFixed(5) + ',' + mesh.pos[i + 2].toFixed(5);
    if (!id.has(k)) { id.set(k, id.size); rep.push(i); } w.push(id.get(k));
  }
  const e = new Map();
  for (let i = 0; i < mesh.tris.length; i += 3) { const t = [w[mesh.tris[i]], w[mesh.tris[i + 1]], w[mesh.tris[i + 2]]];
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
    for (let k = 0; k < 3; k++) { const a = t[k], c = t[(k + 1) % 3]; e.set(a + '>' + c, (e.get(a + '>' + c) || 0) + 1); } }
  const pts = [];
  for (const [k, n] of e) { const [a, c] = k.split('>'); if ((e.get(c + '>' + a) || 0) !== n) pts.push(rep[a]); }
  return pts;
}
const bb = (mesh, idx) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const i of idx) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], mesh.pos[i + k]); hi[k] = Math.max(hi[k], mesh.pos[i + k]); }
  return lo.map((x) => x.toFixed(2)) + ' .. ' + hi.map((x) => x.toFixed(2)); };
const all = (m) => { const a = []; for (let i = 0; i < m.pos.length; i += 3) a.push(i); return a; };
for (const over of [{}, { cutArm: 0.8 }, { cutNeck: 0.95 }, { cutThigh: 0.65 }, { cutArm: 0.3 }, { cutNeck: 0.2 }, { cutThigh: 0.22 }, {shoulder:1,hipW:1,torsoV:1}, {shoulder:-1,hipW:-1,torsoV:-1}]) {
  const m = builder.build(Object.assign(T.defaults(), over)); const o = open(m);
  console.log(JSON.stringify(over), 'bbox', bb(m, all(m)), 'open', o.length, o.length ? bb(m, o) : '');
}
