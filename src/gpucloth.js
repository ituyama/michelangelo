/* Veil cloth on the GPU (WebGPU compute). Wraps the CPU cloth from core.js: the same particles, constraints and
   collision rules, solved in parallel. The CPU cloth stays the source of truth for the mesh and takes over whenever
   WebGPU is missing or lost. The CPU solver visits constraints one after another; here each kind of link is split
   into two colours so that no two links solved together share a particle. */
(function (root) {
  'use strict';
  const WGSL = `
struct Frame { c: vec4f, u: vec4f, n: vec4f, f: vec4f, r: vec4f, q: vec4f, g: vec4f, pin: vec4f };
struct Pass { f: vec4f, i: vec4i, j: vec4i };
@group(0) @binding(0) var<storage, read_write> X: array<vec4f>;
@group(0) @binding(1) var<storage, read_write> Pv: array<vec4f>;
@group(0) @binding(2) var<storage, read> H: array<f32>;
@group(0) @binding(3) var<uniform> F: Frame;
@group(1) @binding(0) var<uniform> U: Pass;

@compute @workgroup_size(64) fn integrate(@builtin(global_invocation_id) id: vec3u) {
  let N = u32(F.g.z); let p = id.x; if (p >= N * N) { return; }
  let x = X[p].xyz; let v = (x - Pv[p].xyz) * U.f.z;
  Pv[p] = vec4f(x, 0.); X[p] = vec4f(x + v - vec3f(0., U.f.w, 0.), 0.);
}

// one colour of one kind of link: a = (i, j + i.x), b = (i + i.y, j + i.z)
@compute @workgroup_size(64) fn link(@builtin(global_invocation_id) id: vec3u) {
  let N = i32(F.g.z); let p = i32(id.x); if (p >= N * N) { return; }
  let i = p / N; let j = p % N;
  let ca = select(i, j, U.j.x == 1);
  if (((ca / U.j.y) & 1) != U.j.z) { return; }
  if (U.j.w == 1 && (ca & 1) == 1) { return; }
  let ja = j + U.i.x; let ib = i + U.i.y; let jb = j + U.i.z;
  if (ja >= N || ib >= N || jb >= N) { return; }
  let A = u32(i * N + ja); let B = u32(ib * N + jb);
  let d = X[B].xyz - X[A].xyz; let L = max(length(d), 1e-9); let s = U.f.y * 0.5 * (L - U.f.x) / L;
  X[A] = vec4f(X[A].xyz + d * s, 0.); X[B] = vec4f(X[B].xyz - d * s, 0.);
}

// the crown stays pinned, and no point may be farther from it than the fabric allows
@compute @workgroup_size(64) fn reach(@builtin(global_invocation_id) id: vec3u) {
  let N = i32(F.g.z); let p = i32(id.x); if (p >= N * N) { return; }
  let i = p / N; let j = p % N; let mid = (N - 1) / 2; let px = F.pin.xyz;
  if (i == mid && j == mid) { X[p] = vec4f(px, 0.); return; }
  let mx = length(vec2f(f32(i - mid), f32(j - mid))) * 1.03 * F.g.w;
  let d = X[p].xyz - px; let L = length(d);
  if (L > mx) { X[p] = vec4f(px + d * (mx / L), 0.); }
}

const IA = array<u32, 5>(0u, 0u, 0u, 2u, 2u);
const IB = array<u32, 5>(2u, 1u, 1u, 1u, 1u);
const IC = array<u32, 5>(1u, 2u, 2u, 0u, 0u);
const SG = array<f32, 5>(1., 1., -1., 1., -1.);
// head ellipsoid, then the body as five depth maps: push out through the shallowest surface
@compute @workgroup_size(64) fn collide(@builtin(global_invocation_id) id: vec3u) {
  let N = u32(F.g.z); let p = id.x; if (p >= N * N) { return; }
  var x = X[p].xyz; var hit = false; let m = F.r.w;
  let c = F.c.xyz; let d0 = x - c;
  let lu = dot(d0, F.u.xyz) / F.r.x; let ln = dot(d0, F.n.xyz) / F.r.y; let lf = dot(d0, F.f.xyz) / F.r.z;
  let mm = lu * lu + ln * ln + lf * lf;
  if (mm < 1.) {
    let sc = 1. / max(sqrt(mm), 1e-6);
    x = c + F.u.xyz * (lu * sc * F.r.x) + F.n.xyz * (ln * sc * F.r.y) + F.f.xyz * (lf * sc * F.r.z); hit = true;
  }
  let G = i32(F.g.y); let k = F.g.x; let Q = F.q.xyz; let E = F.q.w;
  var best = -1; var bp = 1e9; var bsa = 0.; var bsb = 0.; var bd = 0.;
  for (var v = 0; v < 5; v++) {
    let ia = IA[v]; let ib = IB[v]; let ic = IC[v]; let sg = SG[v];
    let ga = (x[ia] - Q[ia] + E) * k; let gb = (x[ib] - Q[ib] + E) * k;
    let i0 = i32(floor(ga)); let j0 = i32(floor(gb));
    if (i0 < 0 || j0 < 0 || i0 >= G - 1 || j0 >= G - 1) { best = -1; break; }
    let q = v * G * G + j0 * G + i0;
    let h00 = H[q]; let h10 = H[q + 1]; let h01 = H[q + G]; let h11 = H[q + G + 1];
    if (h00 < -1e3 || h10 < -1e3 || h01 < -1e3 || h11 < -1e3) { best = -1; break; }
    let ta = ga - f32(i0); let tb = gb - f32(j0);
    let pen = (h00 * (1. - ta) + h10 * ta) * (1. - tb) + (h01 * (1. - ta) + h11 * ta) * tb + m - x[ic] * sg;
    if (pen <= 0.) { best = -1; break; }
    var sa = -((h10 - h00) * (1. - tb) + (h11 - h01) * tb) * k; var sb = -((h01 - h00) * (1. - ta) + (h11 - h10) * ta) * k;
    let sl = length(vec2f(sa, sb)); if (sl > 3.) { sa *= 3. / sl; sb *= 3. / sl; }
    let w = 1. + sa * sa + sb * sb; let d = pen / w;
    if (d * sqrt(w) < bp) { bp = d * sqrt(w); best = v; bsa = sa * d; bsb = sb * d; bd = d; }
  }
  if (best >= 0) { x[IA[best]] += bsa; x[IB[best]] += bsb; x[IC[best]] += bd * SG[best]; hit = true; }
  X[p] = vec4f(x, 0.);
  if (hit) { Pv[p] = vec4f(x - (x - Pv[p].xyz) * 0.2, 0.); }
}`;

  const MAX_STEPS = 8, MARGIN = 0.07, ITER = 4;
  async function init() {
    if (!root.navigator || !navigator.gpu) return null;
    const adapter = await navigator.gpu.requestAdapter(); if (!adapter) return null;
    const device = await adapter.requestDevice();
    device.pushErrorScope('validation');
    const module = device.createShaderModule({ code: WGSL });
    const bgl0 = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } }, { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } }, { binding: 3, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } }] });
    const bgl1 = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } }] });
    const layout = device.createPipelineLayout({ bindGroupLayouts: [bgl0, bgl1] });
    const pipes = {};
    for (const e of ['integrate', 'link', 'reach', 'collide']) pipes[e] = await device.createComputePipelineAsync({ layout, compute: { module, entryPoint: e } });
    const err = await device.popErrorScope(); if (err) throw new Error(err.message);
    return { device, bgl0, bgl1, pipes };
  }

  // cpu: a cloth from Torso.createCloth. onData is called whenever fresh positions have arrived from the GPU.
  function wrap(ctx, cpu, onData) {
    const { device, bgl0, bgl1, pipes } = ctx, io = cpu.gpu, N = io.N, n = N * N, groups = Math.ceil(n / 64);
    const U = GPUBufferUsage;
    const bufX = device.createBuffer({ size: n * 16, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST }), bufP = device.createBuffer({ size: n * 16, usage: U.STORAGE | U.COPY_SRC | U.COPY_DST });
    const bufF = device.createBuffer({ size: 128, usage: U.UNIFORM | U.COPY_DST }), bufR = device.createBuffer({ size: n * 32, usage: U.MAP_READ | U.COPY_DST });
    let bufH = null, bg0 = null, hSize = 0, dead = false, gen = 0, reading = false, backlog = 0, lastMove = 1, pending = [], lastCol = null;
    device.lost.then(() => { dead = true; });
    const passBuf = (f, i, j) => { const b = device.createBuffer({ size: 48, usage: U.UNIFORM | U.COPY_DST }); writePass(b, f, i, j); return b; };
    const writePass = (b, f, i, j) => { const a = new ArrayBuffer(48); new Float32Array(a, 0, 4).set(f); new Int32Array(a, 16, 4).set(i); new Int32Array(a, 32, 4).set(j); device.queue.writeBuffer(b, 0, a); };
    const bgOf = (b) => device.createBindGroup({ layout: bgl1, entries: [{ binding: 0, resource: { buffer: b } }] });
    // [rest in units of h, stiffness, a.j, b.i, b.j, colour axis (0 = i, 1 = j), colour width, even rows only]
    const S2 = Math.SQRT2, B = io.bend, KINDS = [[1, 1, 0, 0, 1, 1, 1, 0], [1, 1, 0, 1, 0, 0, 1, 0], [S2, .5, 0, 1, 1, 0, 1, 0], [S2, .5, 1, 1, 0, 0, 1, 0],
      [2, B, 0, 0, 2, 1, 2, 0], [2, B, 0, 2, 0, 0, 2, 0], [4, B * .6, 0, 0, 4, 1, 4, 1], [4, B * .6, 0, 4, 0, 0, 4, 1]];
    const links = []; for (const k of KINDS) for (const ph of [0, 1]) { const b = passBuf([0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]); links.push({ k, ph, b, bg: bgOf(b) }); }
    const steps = []; for (let i = 0; i < MAX_STEPS; i++) { const b = passBuf([0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]); steps.push({ b, bg: bgOf(b) }); }
    let hNow = 0;

    function upload() { // colliders and particles from the CPU cloth; anything still in flight is out of date
      const { h, col } = io.params(), Fm = col.frame, hf = col.hf, G = hf.G; gen++; pending = [];
      if (col !== lastCol) {
        const need = 5 * G * G * 4;
        if (need !== hSize) { if (bufH) bufH.destroy(); bufH = device.createBuffer({ size: need, usage: U.STORAGE | U.COPY_DST }); hSize = need;
          bg0 = device.createBindGroup({ layout: bgl0, entries: [{ binding: 0, resource: { buffer: bufX } }, { binding: 1, resource: { buffer: bufP } }, { binding: 2, resource: { buffer: bufH } }, { binding: 3, resource: { buffer: bufF } }] }); }
        const Hs = new Float32Array(5 * G * G); hf.maps.forEach((m, v) => Hs.set(m.H, v * G * G)); device.queue.writeBuffer(bufH, 0, Hs);
        const f = new Float32Array(32), put = (o, a, w) => { f[o] = a[0]; f[o + 1] = a[1]; f[o + 2] = a[2]; f[o + 3] = w; };
        put(0, Fm.c, 0); put(4, Fm.u, 0); put(8, Fm.n, 0); put(12, Fm.f, 0); put(16, [Fm.ru + MARGIN, Fm.rn + MARGIN, Fm.rf + MARGIN], MARGIN); put(20, hf.Q, hf.E);
        put(24, [hf.k, G, N], h); put(28, [Fm.top[0] + Fm.n[0] * 0.07, Fm.top[1] + Fm.n[1] * 0.07, Fm.top[2] + Fm.n[2] * 0.07], 0);
        device.queue.writeBuffer(bufF, 0, f); lastCol = col;
      }
      if (h !== hNow) { for (const L of links) writePass(L.b, [L.k[0] * h, L.k[1], 0, 0], [L.k[2], L.k[3], L.k[4], 0], [L.k[5], L.k[6], L.ph, L.k[7]]); hNow = h; }
      const a = new Float32Array(n * 4), b = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { a[i * 4] = io.x[i * 3]; a[i * 4 + 1] = io.x[i * 3 + 1]; a[i * 4 + 2] = io.x[i * 3 + 2]; b[i * 4] = io.prev[i * 3]; b[i * 4 + 1] = io.prev[i * 3 + 1]; b[i * 4 + 2] = io.prev[i * 3 + 2]; }
      device.queue.writeBuffer(bufX, 0, a); device.queue.writeBuffer(bufP, 0, b);
    }
    function setColliders(c, final) { cpu.setColliders(c, final); if (!dead) upload(); }
    function step() { // queued here, run on the GPU by flush()
      if (dead) return cpu.step();
      if (pending.length >= MAX_STEPS || backlog > 2) return lastMove; // the GPU is behind: let it catch up rather than pile up work
      const q = io.params(); pending.push([q.damp, q.g]); io.tick(lastMove); return lastMove;
    }
    function flush() {
      if (dead || !pending.length || !bg0) return;
      const enc = device.createCommandEncoder(), my = gen, damp = pending[pending.length - 1][0], hh = hNow;
      pending.forEach(([d, g], s) => {
        writePass(steps[s].b, [0, 0, d, g], [0, 0, 0, 0], [0, 0, 0, 0]);
        const ps = enc.beginComputePass(); ps.setBindGroup(0, bg0);
        ps.setPipeline(pipes.integrate); ps.setBindGroup(1, steps[s].bg); ps.dispatchWorkgroups(groups);
        for (let it = 0; it < ITER; it++) { // sweep the links forward, then backward, so corrections travel both ways across the sheet
          ps.setPipeline(pipes.link); for (let l = 0; l < links.length; l++) { ps.setBindGroup(1, (it & 1 ? links[links.length - 1 - l] : links[l]).bg); ps.dispatchWorkgroups(groups); }
          ps.setPipeline(pipes.reach); ps.dispatchWorkgroups(groups);
          ps.setPipeline(pipes.collide); ps.dispatchWorkgroups(groups);
        }
        ps.end();
      });
      pending = [];
      const read = !reading;
      if (read) { enc.copyBufferToBuffer(bufX, 0, bufR, 0, n * 16); enc.copyBufferToBuffer(bufP, 0, bufR, n * 16, n * 16); }
      device.queue.submit([enc.finish()]); backlog++;
      if (!read) { device.queue.onSubmittedWorkDone().then(() => { backlog--; }); return; }
      reading = true;
      bufR.mapAsync(GPUMapMode.READ).then(() => {
        const d = new Float32Array(bufR.getMappedRange()); backlog--;
        if (my === gen && !dead) { // otherwise the cloth was reset or handed to the CPU in the meantime
          let mx = 0;
          for (let i = 0; i < n; i++) { const o = i * 4, q = (n + i) * 4, x = d[o], y = d[o + 1], z = d[o + 2], vx = x - d[q], vy = y - d[q + 1], vz = z - d[q + 2], mv = vx * vx + vy * vy + vz * vz;
            if (mv > mx) mx = mv; io.x[i * 3] = x; io.x[i * 3 + 1] = y; io.x[i * 3 + 2] = z; io.prev[i * 3] = d[q]; io.prev[i * 3 + 1] = d[q + 1]; io.prev[i * 3 + 2] = d[q + 2]; }
          lastMove = Math.sqrt(mx) * damp / hh; if (!isFinite(lastMove)) { dead = true; }
        }
        bufR.unmap(); reading = false; if (my === gen) onData();
      }).catch(() => { dead = true; reading = false; });
    }
    // finish at once on the CPU (export, screenshots), then hand the result back to the GPU
    function settleSync() { gen++; pending = []; let i = 0; while (!cpu.done && i++ < 700) cpu.step(); if (!dead) upload(); }
    upload();
    return { setColliders, step, flush, settleSync, mesh: (t) => cpu.mesh(t), gpu: io, isGpu: true, get dead() { return dead; }, get ready() { return cpu.ready; }, get done() { return cpu.done; }, get busy() { return reading || backlog > 0; } };
  }
  root.GpuCloth = { init, wrap };
})(typeof self !== 'undefined' ? self : this);
