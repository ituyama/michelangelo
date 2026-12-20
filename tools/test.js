// Sanity test: builds meshes for several parameter sets and checks they are closed (watertight) shells.
const fs = require('fs'), path = require('path');
const T = require('../src/core.js');
const meta = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/data.json')));
const b = fs.readFileSync(path.join(__dirname, '../src/data.bin'));
const model = T.loadData(meta, b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const builder = T.createBuilder(model, 2, +process.env.FINE || undefined);
function check(mesh) {
  // weld by position, then every edge must be used exactly twice with opposite direction
  const id = new Map(), w = [];
  for (let i = 0; i < mesh.pos.length; i += 3) {
    const k = mesh.pos[i].toFixed(5) + ',' + mesh.pos[i + 1].toFixed(5) + ',' + mesh.pos[i + 2].toFixed(5);
    if (!id.has(k)) id.set(k, id.size); w.push(id.get(k));
  }
  const e = new Map(); let degenerate = 0;
  for (let i = 0; i < mesh.tris.length; i += 3) {
    const t = [w[mesh.tris[i]], w[mesh.tris[i + 1]], w[mesh.tris[i + 2]]];
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) { degenerate++; continue; }
    for (let k = 0; k < 3; k++) { const a = t[k], c = t[(k + 1) % 3]; e.set(a + '>' + c, (e.get(a + '>' + c) || 0) + 1); }
  }
  let open = 0;
  for (const [k, n] of e) { const [a, c] = k.split('>'); if ((e.get(c + '>' + a) || 0) !== n) open++; }
  return { tris: mesh.tris.length / 3, open, degenerate };
}
const sets = { default: {}, contra: { contra: 1 }, contraN: { contra: -1, twist: 1 }, serp: { twist: -1, side: 1, bend: 1, legL: 1, legR: -1 }, back: { bend: -1, armL: 1, armR: -1, cutArm: 0.36 }, arms: { armL: -1, armR: -1, weight: 1, armFat: 1 }, legs: { legL: 1, legR: 1, cutThigh: 0.65, contra: 1 }, legs2: { legL: -1, legR: 1, cutThigh: 0.22, weight: 1 }, heavy: { weight: 1, cup: 1, hips: 1, thighFat: 1 }, lean: { weight: 0, muscle: 1, delts: 1, lats: 1 },
  old: { age: 1 }, fatcut: { weight: 1, armFat: 1, thighFat: 1, cutArm: 0.36, cutNeck: 0.5, cutThigh: 0.22 }, buffcut: { muscle: 1, weight: 0, delts: 1, armMuscle: 1, cutArm: 0.36, cutNeck: 0.15 }, wide: { shoulder: 1, hipW: 1, torsoV: 1, cutArm: 0.8, cutNeck: 0.5, cutThigh: 0.65 }, small: { shoulder: -1, hipW: -1, torsoV: -1, cutArm: 0.36, cutNeck: 0.15, cutThigh: 0.22 } };
let bad = 0;
for (const [name, over] of Object.entries(sets)) {
  const P = Object.assign(T.defaults(), over);
  for (const plinth of [false, true]) for (const head of plinth ? [2] : [0, 3]) {
    const t0 = performance.now(); const m = builder.build(P, { plinth, head }); const ms = performance.now() - t0;
    const r = check(m); if (r.open) bad++;
    console.log(name.padEnd(8), plinth ? 'plinth' : '      ', 'head' + head, JSON.stringify(r), 'height', (m.y1 - m.y0).toFixed(2), ms.toFixed(0) + 'ms');
  }
}
{ // veil: simulate to rest, then the merged mesh must still be closed
  const m = builder.build(Object.assign(T.defaults(), { contra: 0.9, twist: -0.35, armL: -1, armR: -1 }), { plinth: true, head: 1 });
  const cloth = T.createCloth(); cloth.setColliders(m.veil, true);
  const t0 = performance.now(); let steps = 0, mv = 1;
  while (steps < 700 && (mv > 0.004 || steps < 60)) { mv = cloth.step(); steps++; }
  const ms = performance.now() - t0, cm = cloth.mesh(), r = check(T.mergeMeshes(m, cm)); if (r.open) bad++;
  console.log('veil', JSON.stringify(r), 'steps', steps, 'last move', mv.toFixed(4), (ms / steps).toFixed(1) + 'ms/step', 'y', cm.y0.toFixed(2), cm.y1.toFixed(2), 'finite', isFinite(cm.pos[0]));
}
console.log('roundtrip', T.encode(T.decode('muscle=0.8&hips=-0.5&bogus=3')));
if (process.argv[2]) fs.writeFileSync(process.argv[2], Buffer.from(T.toSTL(builder.build(T.defaults(), { plinth: true }), 150)));
process.exit(bad ? 1 : 0);
