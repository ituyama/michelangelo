/* Venus Torso — geometry core (no DOM). Works in the browser (global `Torso`) and in node. */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- parameters
  // kind: 'uni' = 0..1, 'bi' = -1..1 (decr/incr target pair), 'cut' = cut position
  const lr = (s) => ['l-' + s, 'r-' + s];
  const GROUPS = [
    { title: '全体', items: [
      { key: 'muscle', label: '筋肉量', kind: 'uni', def: 0.5 },
      { key: 'weight', label: '体脂肪', kind: 'uni', def: 0.5 },
      { key: 'age', label: '年齢', kind: 'uni', def: 0, lo: '25歳', hi: '90歳' },
      { key: 'proportion', label: 'プロポーション', kind: 'uni', def: 0.5, lo: '個性的', hi: '理想的' },
      { key: 'veins', label: '血管の透け', kind: 'uni', def: 0, lo: 'なし', hi: '濃い' },
    ] },
    { title: 'ポーズ', items: [
      { key: 'contra', label: 'コントラポスト', kind: 'bi', lo: '右脚に重心', hi: '左脚に重心' },
      { key: 'twist', label: 'ひねり', kind: 'bi' },
      { key: 'side', label: '側屈', kind: 'bi' },
      { key: 'bend', label: '前後屈', kind: 'bi', lo: '反る', hi: 'かがむ' },
      { key: 'legL', label: '左ももを前へ', kind: 'bi' },
      { key: 'legR', label: '右ももを前へ', kind: 'bi' },
      { key: 'armL', label: '左腕の上げ下げ', kind: 'bi', lo: '下げる', hi: '上げる' },
      { key: 'armR', label: '右腕の上げ下げ', kind: 'bi', lo: '下げる', hi: '上げる' },
    ] },
    { title: '骨格', items: [
      { key: 'shoulder', label: '肩幅', kind: 'bi', t: 'measure-shoulder-dist' },
      { key: 'torsoW', label: '胸郭の幅', kind: 'bi', t: 'torso-scale-horiz' },
      { key: 'torsoD', label: '胸郭の厚み', kind: 'bi', t: 'torso-scale-depth' },
      { key: 'torsoV', label: '胴の長さ', kind: 'bi', t: 'torso-scale-vert' },
      { key: 'vshape', label: '逆三角形', kind: 'bi', t: 'torso-vshape' },
      { key: 'hipW', label: '骨盤の幅', kind: 'bi', t: 'hip-scale-horiz' },
      { key: 'hipD', label: '骨盤の厚み', kind: 'bi', t: 'hip-scale-depth' },
      { key: 'waistPos', label: 'くびれの位置', kind: 'bi', t: 'hip-waist', neg: 'down', pos: 'up', lo: '低い', hi: '高い' },
      { key: 'neck', label: '首の太さ', kind: 'bi', t: 'measure-neck-circ' },
    ] },
    { title: '胸', items: [
      { key: 'cup', label: '大きさ', kind: 'uni', def: 0.5 },
      { key: 'firmness', label: '張り', kind: 'uni', def: 0.5 },
      { key: 'breastDist', label: '間隔', kind: 'bi', t: 'breast-dist' },
      { key: 'breastTrans', label: '高さ', kind: 'bi', t: 'breast-trans', neg: 'down', pos: 'up' },
      { key: 'breastVol', label: '重心', kind: 'bi', t: 'breast-volume-vert', neg: 'down', pos: 'up', lo: '下', hi: '上' },
      { key: 'breastPoint', label: '先端の尖り', kind: 'bi', t: 'breast-point' },
      { key: 'underbust', label: 'アンダーバスト', kind: 'bi', t: 'measure-underbust-circ' },
      { key: 'breastSag', label: '下垂', kind: 'bi', lo: '上向き', hi: '下垂' },
      { key: 'breastSplay', label: '向き', kind: 'bi', lo: '内向き', hi: '外向き' },
      { key: 'breastAsym', label: '左右差', kind: 'bi', lo: '右が大きい', hi: '左が大きい' },
      { key: 'breastAsymH', label: '高さの左右差', kind: 'bi', lo: '右が高い', hi: '左が高い' },
      { key: 'breastProj', label: '突出', kind: 'bi', lo: '平たい', hi: '前へ' },
      { key: 'breastBase', label: '付け根の広さ', kind: 'bi', lo: '筒状', hi: '広い' },
      { key: 'breastUpper', label: '上胸のボリューム', kind: 'bi', lo: '削げ', hi: '豊か' },
      { key: 'breastLower', label: '下胸の丸み', kind: 'bi', lo: '浅い', hi: '重い' },
      { key: 'breastCone', label: '輪郭', kind: 'bi', lo: '半球', hi: '円錐' },
      { key: 'areolaSize', label: '乳輪の大きさ', kind: 'uni', def: 0.4 },
      { key: 'areolaPuff', label: '乳輪のふくらみ', kind: 'uni', def: 0.3 },
      { key: 'areolaOval', label: '乳輪の形', kind: 'bi', lo: '縦長', hi: '横長' },
      { key: 'areolaBumps', label: '乳輪の粒', kind: 'uni', def: 0.4, lo: 'なし', hi: '多い' },
      { key: 'nippleSize', label: '乳首の太さ', kind: 'uni', def: 0.5 },
      { key: 'nippleHeight', label: '乳首の高さ', kind: 'uni', def: 0.4 },
      { key: 'nippleShape', label: '乳首の形', kind: 'bi', lo: '先細り', hi: '先太り' },
      { key: 'nippleTop', label: '先端', kind: 'bi', lo: '平ら', hi: '丸い' },
      { key: 'nippleTilt', label: '乳首の向き', kind: 'bi', lo: '下向き', hi: '上向き' },
      { key: 'nippleTexture', label: '皺・質感', kind: 'uni', def: 0.5 },
      { key: 'nippleInvL', label: '陥没(左)', kind: 'uni', def: 0 },
      { key: 'nippleInvR', label: '陥没(右)', kind: 'uni', def: 0 },
    ] },
    { title: '腹・腰', items: [
      { key: 'waist', label: 'ウエスト', kind: 'bi', t: 'measure-waist-circ' },
      { key: 'stomachTone', label: '腹の締まり', kind: 'bi', t: 'stomach-tone' },
      { key: 'belly', label: '腹のふくらみ', kind: 'bi', t: 'stomach-pregnant' },
      { key: 'navel', label: 'へそまわり', kind: 'bi', t: 'stomach-navel', neg: 'in', pos: 'out', lo: '凹', hi: '凸' },
      { key: 'navelSize', label: 'へその大きさ', kind: 'uni', def: 0.4 },
      { key: 'navelDepth', label: 'へその深さ', kind: 'uni', def: 0.5 },
      { key: 'navelShape', label: 'へその形', kind: 'bi', lo: '縦長', hi: '横長' },
      { key: 'navelHood', label: 'へその上の被さり', kind: 'uni', def: 0.4 },
      { key: 'navelOut', label: '出べそ', kind: 'uni', def: 0 },
      { key: 'hips', label: 'ヒップ', kind: 'bi', t: 'measure-hips-circ' },
      { key: 'buttocks', label: '臀部のボリューム', kind: 'bi', t: 'buttocks-volume' },
      { key: 'pelvisTone', label: '骨盤まわりの締まり', kind: 'bi', t: 'pelvis-tone' },
    ] },
    { title: '骨の浮き', items: [
      { key: 'collar', label: '鎖骨', kind: 'uni', def: 0.25 },
      { key: 'ribs', label: '肋骨', kind: 'uni', def: 0 },
      { key: 'hipBone', label: '腰骨', kind: 'uni', def: 0.15 },
    ] },
    { title: '背中・尻', items: [
      { key: 'spineGroove', label: '背骨の溝', kind: 'uni', def: 0.3 },
      { key: 'scapula', label: '肩甲骨', kind: 'uni', def: 0.2 },
      { key: 'dimples', label: '腰のえくぼ', kind: 'uni', def: 0.2 },
      { key: 'glutealFold', label: '尻の下の折れ目', kind: 'uni', def: 0.3 },
    ] },
    { title: '筋肉の切れ', items: [
      { key: 'abs', label: '腹筋', kind: 'uni', def: 0 },
      { key: 'vline', label: '腹斜筋(Vライン)', kind: 'uni', def: 0 },
      { key: 'serratus', label: '前鋸筋', kind: 'uni', def: 0 },
      { key: 'backMuscle', label: '背筋', kind: 'uni', def: 0 },
      { key: 'pecLine', label: '大胸筋の輪郭', kind: 'uni', def: 0 },
    ] },
    { title: 'たるみ・段', items: [
      { key: 'bellySag', label: '下腹のたるみ', kind: 'uni', def: 0 },
      { key: 'bellyRoll', label: '腹の段', kind: 'uni', def: 0 },
      { key: 'loveHandle', label: '脇腹の肉', kind: 'uni', def: 0 },
      { key: 'backRoll', label: '背中の段', kind: 'uni', def: 0 },
      { key: 'buttSag', label: '尻の垂れ', kind: 'uni', def: 0 },
    ] },
    { title: '筋肉・脂肪(部位別)', items: [
      { key: 'lats', label: '広背筋', kind: 'bi', t: 'torso-muscle-dorsi' },
      { key: 'pecs', label: '大胸筋', kind: 'bi', t: 'torso-muscle-pectoral' },
      { key: 'delts', label: '三角筋', kind: 'bi', t: lr('upperarm-shoulder-muscle') },
      { key: 'armMuscle', label: '上腕の筋肉', kind: 'bi', t: lr('upperarm-muscle') },
      { key: 'armFat', label: '上腕の脂肪', kind: 'bi', t: lr('upperarm-fat') },
      { key: 'thighMuscle', label: '太ももの筋肉', kind: 'bi', t: lr('upperleg-muscle') },
      { key: 'thighFat', label: '太ももの脂肪', kind: 'bi', t: lr('upperleg-fat') },
    ] },
    { title: '体型タイプ', items: [
      { key: 'sHourglass', label: '砂時計', kind: 'uni', def: 0, t: 'bodyshapes-elvs-fem-neat-hourglass' },
      { key: 'sFull', label: '豊満な砂時計', kind: 'uni', def: 0, t: 'bodyshapes-elvs-fem-full-hourglass' },
      { key: 'sPear', label: '洋なし', kind: 'uni', def: 0, t: 'bodyshapes-elvs-fem-triangle' },
      { key: 'sInvTri', label: '逆三角', kind: 'uni', def: 0, t: 'bodyshapes-elvs-fem-invert-triangle' },
      { key: 'sRect', label: '長方形', kind: 'uni', def: 0, t: 'bodyshapes-elvs-fem-rectangle' },
      { key: 'sApple', label: 'りんご', kind: 'uni', def: 0, t: 'bodyshapes-elvs-fem-apple' },
      { key: 'sColumn', label: 'スリム', kind: 'uni', def: 0, t: 'bodyshapes-elvs-fem-lean-column' },
    ] },
    { title: '体型タイプ(男性)', items: [
      { key: 'mTrapezoid', label: '台形', kind: 'uni', def: 0, t: 'bodyshapes-elvs-man-trapezoid' },
      { key: 'mInvTri', label: '逆三角', kind: 'uni', def: 0, t: 'bodyshapes-elvs-man-invert-triangle' },
      { key: 'mRect', label: '長方形', kind: 'uni', def: 0, t: 'bodyshapes-elvs-man-rectangle' },
      { key: 'mTri', label: '三角', kind: 'uni', def: 0, t: 'bodyshapes-elvs-man-triangle' },
      { key: 'mApple', label: 'りんご', kind: 'uni', def: 0, t: 'bodyshapes-elvs-man-apple' },
      { key: 'mColumn', label: 'スリム', kind: 'uni', def: 0, t: 'bodyshapes-elvs-man-lean-column' },
    ] },
    { title: '男性器', items: [
      { key: 'penisLength', label: '長さ', kind: 'bi', t: 'penis-length' },
      { key: 'penisCirc', label: '太さ', kind: 'bi', t: 'penis-circ' },
      { key: 'testicles', label: '陰嚢', kind: 'bi', t: 'penis-testicles', lo: '小さい', hi: '大きい' },
    ] },
    { title: '切り口', items: [
      { key: 'cutNeck', label: '首', kind: 'cut', def: 0.4, min: 0.15, max: 0.5, lo: '短い', hi: '長い' },
      { key: 'cutArm', label: '腕', kind: 'cut', def: 0.42, min: 0.36, max: 0.8, lo: '短い', hi: '長い' },
      { key: 'cutThigh', label: '太もも', kind: 'cut', def: 0.36, min: 0.22, max: 0.65, lo: '短い', hi: '長い' },
    ] },
  ];
  const PARAMS = [].concat(...GROUPS.map((g) => g.items));
  for (const p of PARAMS) {
    if (p.kind === 'bi') { p.min = -1; p.max = 1; p.def = 0; }
    if (p.kind === 'uni') { p.min = 0; p.max = 1; }
  }
  const defaults = () => Object.fromEntries(PARAMS.map((p) => [p.key, p.def]));
  // Sliders that only mean something on the female body: breast volume and form, and the female figure types.
  const FEMALE_KEYS = PARAMS.filter((p) => /^(cup|firmness|breast[A-Z]|underbust$|s[A-Z])/.test(p.key)).map((p) => p.key);
  const MALE_KEYS = PARAMS.filter((p) => /^(m[A-Z]|pecLine$|penis|testicles$)/.test(p.key)).map((p) => p.key);
  const femaleOver = () => Object.fromEntries(MALE_KEYS.map((k) => [k, 0]));
  const maleOver = () => Object.assign(Object.fromEntries(FEMALE_KEYS.map((k) => [k, 0])), { firmness: 1, male: 1 });

  // ---------------------------------------------------------------- data
  function loadData(meta, buf) {
    const m = {
      nBody: meta.nBody, nVerts: meta.nVerts, joints: meta.joints,
      base: new Float32Array(buf, meta.base, meta.nVerts * 3),
      quads: new Uint32Array(new Uint16Array(buf, meta.quads, meta.nQuads * 4)),
      flag: new Uint8Array(buf, meta.flag, meta.nBody),
      targets: {},
    };
    if (meta.gen) m.gen = { first: meta.gen.first, n: meta.gen.n, quads: new Uint32Array(new Uint16Array(buf, meta.gen.quads, meta.gen.nQuads * 4)) };
    for (const [name, t] of Object.entries(meta.targets)) {
      m.targets[name] = { idx: new Uint16Array(buf, t.idx, t.n), d: new Int16Array(buf, t.d, t.n * 3), scale: t.scale };
    }
    return m;
  }

  // ---------------------------------------------------------------- params -> target weights
  const tri = (v) => { const lo = Math.max(0, 1 - 2 * v), hi = Math.max(0, 2 * v - 1); return { min: lo, max: hi, average: 1 - lo - hi }; };
  function targetWeights(P) {
    const w = {};
    const add = (n, x) => { if (x > 1e-5) w[n] = (w[n] || 0) + x; };
    const ages = { young: 1 - P.age, old: P.age };
    const M = tri(P.muscle), W = tri(P.weight), C = tri(P.cup), Fm = tri(P.firmness);
    const prop = { ideal: Math.max(0, 2 * P.proportion - 1), uncommon: Math.max(0, 1 - 2 * P.proportion) };
    const sex = P.male ? 'male' : 'female'; // the same mesh carries both bodies; the male one has no separate breast shapes
    for (const a in ages) {
      for (const e of ['caucasian', 'asian', 'african']) add(`${e}-${sex}-${a}`, ages[a] / 3);
      for (const m in M) for (const wt in W) {
        const k = ages[a] * M[m] * W[wt];
        if (k <= 1e-5) continue;
        add(`universal-${sex}-${a}-${m}muscle-${wt}weight`, k);
        for (const p in prop) add(`${sex}-${a}-${m}muscle-${wt}weight-${p}proportions`, k * prop[p]);
        if (!P.male) for (const c in C) for (const f in Fm) add(`female-${a}-${m}muscle-${wt}weight-${c}cup-${f}firmness`, k * C[c] * Fm[f]);
      }
    }
    add('nipple-point-decr', 1);
    for (const p of PARAMS) {
      const v = P[p.key];
      if (!p.t || !v) continue;
      const names = Array.isArray(p.t) ? p.t : [p.t];
      for (const n of names) {
        if (p.kind === 'uni') add(n, v);
        else add(n + '-' + (v < 0 ? (p.neg || 'decr') : (p.pos || 'incr')), Math.abs(v));
      }
    }
    return w;
  }

  function morph(model, weights, out) {
    out = out || new Float32Array(model.nVerts * 3);
    out.set(model.base);
    for (const name in weights) {
      const t = model.targets[name];
      if (!t) continue;
      const k = weights[name] * t.scale, idx = t.idx, d = t.d;
      for (let i = 0, n = idx.length; i < n; i++) {
        const o = idx[i] * 3, s = i * 3;
        out[o] += d[s] * k; out[o + 1] += d[s + 1] * k; out[o + 2] += d[s + 2] * k;
      }
    }
    return out;
  }

  function joint(model, pos, name) {
    const ix = model.joints[name]; let x = 0, y = 0, z = 0;
    for (const i of ix) { x += pos[i * 3]; y += pos[i * 3 + 1]; z += pos[i * 3 + 2]; }
    return [x / ix.length, y / ix.length, z / ix.length];
  }

  // ---------------------------------------------------------------- pose
  // A bend deformer along the spine (twist / side bend / forward bend spread over the waist),
  // a pelvis tilt for contrapposto, and angle-blended rotations of the thighs and upper arms.
  const DEG = Math.PI / 180, POSE_KEYS = ['contra', 'twist', 'side', 'bend', 'legL', 'legR', 'armL', 'armR'];
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function rotM(ax, ay, az) { // Rz(az) * Rx(ax) * Ry(ay)
    const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
    const a = [cy, 0, sy, sx * sy, cx, -sx * cy, -cx * sy, sx, cx * cy]; // Rx*Ry, row-major
    return [cz * a[0] - sz * a[3], cz * a[1] - sz * a[4], cz * a[2] - sz * a[5], sz * a[0] + cz * a[3], sz * a[1] + cz * a[4], sz * a[2] + cz * a[5], a[6], a[7], a[8]];
  }
  const about = (R, q) => R.concat([q[0] - (R[0] * q[0] + R[1] * q[1] + R[2] * q[2]), q[1] - (R[3] * q[0] + R[4] * q[1] + R[5] * q[2]), q[2] - (R[6] * q[0] + R[7] * q[1] + R[8] * q[2])]);
  const xf = (A, p) => [A[0] * p[0] + A[1] * p[1] + A[2] * p[2] + A[9], A[3] * p[0] + A[4] * p[1] + A[5] * p[2] + A[10], A[6] * p[0] + A[7] * p[1] + A[8] * p[2] + A[11]];
  function mulA(A, B) { // A after B
    const o = new Array(12);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
      o[9 + r] = A[r * 3] * B[9] + A[r * 3 + 1] * B[10] + A[r * 3 + 2] * B[11] + A[9 + r];
    }
    return o;
  }
  function makePose(P, J) { // J: rest joint positions by name
    if (!POSE_KEYS.some((k) => P[k])) return null;
    const K = 10, c = P.contra;
    const ang = { x: P.bend * 32 * DEG, y: P.twist * 45 * DEG + c * 5 * DEG, z: P.side * 28 * DEG - c * 17 * DEG };
    const y0 = J.pelvis[1] + 0.3, y1 = J['spine-1'][1];
    const piv = (k) => { const t = k / K; return [0, y0 + (y1 - y0) * t, J.pelvis[2] + (J['spine-1'][2] - J.pelvis[2]) * t]; };
    const seg = (f, k) => about(rotM(ang.x * f / K, ang.y * f / K, ang.z * f / K), piv(k));
    const C = [[1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]];
    for (let k = 0; k < K; k++) C.push(mulA(C[k], seg(1, k)));
    const root = about(rotM(0, 0, c * 10 * DEG), J.pelvis);
    const spine = (p, s) => { if (s <= 0) return p; if (s >= K) return xf(C[K], p); const k = Math.floor(s); return xf(mulA(C[k], seg(s - k, k)), p); };
    const sOf = (y) => K * sstep(y0, y1, y);
    const side = { l: { sg: 1, leg: (P.legL * 35 + Math.max(0, -c) * 14) * DEG, arm: (P.armL > 0 ? 40 : 28) * P.armL * DEG }, r: { sg: -1, leg: (P.legR * 35 + Math.max(0, c) * 14) * DEG, arm: (P.armR > 0 ? 40 : 28) * P.armR * DEG } };
    for (const k in side) {
      const S = side[k], a = J[k + '-shoulder'], b = J[k + '-elbow'];
      S.hip = J[k + '-upper-leg']; S.sh = a; S.len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      S.dir = [(b[0] - a[0]) / S.len, (b[1] - a[1]) / S.len, (b[2] - a[2]) / S.len];
    }
    const legRot = (S, p, w) => xf(about(rotM(-S.leg * w, 0, 0), S.hip), p);
    const armRot = (S, p, w) => xf(about(rotM(0, 0, S.sg * S.arm * w), S.sh), p);
    function vert(p, flag) {
      const S = p[0] >= 0 ? side.l : side.r; let s = sOf(p[1]), q = p;
      if (S.leg) {
        const wx = sstep(0.05, 0.5, Math.abs(p[0])), below = 1 - sstep(S.hip[1] - 1.5, S.hip[1] - 0.8, p[1]); // the midline only holds back above the crotch
        const w = (1 - sstep(S.hip[1] - 0.75, S.hip[1] + 0.3, p[1])) * (wx + (1 - wx) * below);
        if (w > 0) q = legRot(S, q, w);
      }
      const r = [p[0] - S.sh[0], p[1] - S.sh[1], p[2] - S.sh[2]], al = r[0] * S.dir[0] + r[1] * S.dir[1] + r[2] * S.dir[2];
      const perp = Math.sqrt(Math.max(0, r[0] * r[0] + r[1] * r[1] + r[2] * r[2] - al * al));
      const wa = flag ? Math.max(sstep(-0.12, 0.42, al / S.len), 0.0) : sstep(-0.12, 0.42, al / S.len) * (1 - sstep(0.6, 1.0, perp));
      if (flag) s = K; else if (wa > 0) s += (K - s) * wa;
      if (S.arm && wa > 0) q = armRot(S, q, wa);
      return xf(root, spine(q, s));
    }
    const top = (p) => xf(root, spine(p, K));
    const joints = { neck: top(J.neck), head: top(J.head) };
    for (const k in side) {
      const S = side[k];
      joints[k + '-shoulder'] = top(S.sh); joints[k + '-elbow'] = top(armRot(S, J[k + '-elbow'], 1));
      joints[k + '-upper-leg'] = xf(root, S.hip); joints[k + '-knee'] = xf(root, legRot(S, J[k + '-knee'], 1));
    }
    const R = mulA(root, C[K]);
    return { vert, joints, gravity: [-R[3], -R[4], -R[5]] }; // 'down' as the rib cage sees it
  }

  // ---------------------------------------------------------------- Catmull-Clark
  function buildSubdiv(quads, nV, fixBoundary) {
    const nF = quads.length / 4;
    const emap = new Map(); const ev = []; const ef = [];
    const fe = new Uint32Array(nF * 4);
    for (let f = 0; f < nF; f++) for (let k = 0; k < 4; k++) {
      const a = quads[f * 4 + k], b = quads[f * 4 + (k + 1) % 4];
      const key = a < b ? a * nV + b : b * nV + a;
      let e = emap.get(key);
      if (e === undefined) { e = ev.length / 2; emap.set(key, e); ev.push(a, b); ef.push(f, -1); }
      else ef[e * 2 + 1] = f;
      fe[f * 4 + k] = e;
    }
    const nE = ev.length / 2;
    const vEdges = Array.from({ length: nV }, () => []), vFaces = Array.from({ length: nV }, () => []);
    for (let e = 0; e < nE; e++) { vEdges[ev[e * 2]].push(e); vEdges[ev[e * 2 + 1]].push(e); }
    for (let f = 0; f < nF; f++) for (let k = 0; k < 4; k++) vFaces[quads[f * 4 + k]].push(f);
    // flatten per-vertex rule: type 0 copy, 1 interior, 2 boundary
    const vType = new Uint8Array(nV), vStart = new Uint32Array(nV + 1); const vList = [];
    for (let v = 0; v < nV; v++) {
      vStart[v] = vList.length;
      const E = vEdges[v];
      if (!E.length) continue;
      const bnd = E.filter((e) => ef[e * 2 + 1] < 0);
      if (bnd.length) {
        if (bnd.length === 2 && !fixBoundary) { vType[v] = 2; for (const e of bnd) vList.push(ev[e * 2] === v ? ev[e * 2 + 1] : ev[e * 2]); }
      } else {
        vType[v] = 1;
        for (const e of E) vList.push(ev[e * 2] === v ? ev[e * 2 + 1] : ev[e * 2]);
        for (const f of vFaces[v]) vList.push(nV + f);
      }
    }
    vStart[nV] = vList.length;
    const out = new Uint32Array(nF * 16);
    for (let f = 0; f < nF; f++) {
      const fp = nV + f;
      for (let k = 0; k < 4; k++) {
        const o = (f * 4 + k) * 4;
        out[o] = quads[f * 4 + k]; out[o + 1] = nV + nF + fe[f * 4 + k]; out[o + 2] = fp; out[o + 3] = nV + nF + fe[f * 4 + (k + 3) % 4];
      }
    }
    const EV = new Uint32Array(ev), EF = new Int32Array(ef), VL = new Uint32Array(vList);
    const nOut = nV + nF + nE;
    function compute(src, dst, S) {
      S = S || 3;
      for (let f = 0; f < nF; f++) {
        const a = quads[f * 4] * S, b = quads[f * 4 + 1] * S, c = quads[f * 4 + 2] * S, d = quads[f * 4 + 3] * S, o = (nV + f) * S;
        for (let k = 0; k < S; k++) dst[o + k] = (src[a + k] + src[b + k] + src[c + k] + src[d + k]) * 0.25;
      }
      for (let e = 0; e < nE; e++) {
        const a = EV[e * 2] * S, b = EV[e * 2 + 1] * S, o = (nV + nF + e) * S, f1 = EF[e * 2 + 1];
        if (f1 < 0) for (let k = 0; k < S; k++) dst[o + k] = (src[a + k] + src[b + k]) * 0.5;
        else {
          const p = (nV + EF[e * 2]) * S, q = (nV + f1) * S;
          for (let k = 0; k < S; k++) dst[o + k] = (src[a + k] + src[b + k] + dst[p + k] + dst[q + k]) * 0.25;
        }
      }
      for (let v = 0; v < nV; v++) {
        const o = v * S, s = vStart[v], e = vStart[v + 1], t = vType[v];
        if (t === 0) { for (let k = 0; k < S; k++) dst[o + k] = src[o + k]; }
        else if (t === 2) {
          const a = VL[s] * S, b = VL[s + 1] * S;
          for (let k = 0; k < S; k++) dst[o + k] = src[o + k] * 0.75 + (src[a + k] + src[b + k]) * 0.125;
        } else {
          const n = (e - s) / 2, inv = 1 / (n * n), w = (n - 2) / n;
          for (let k = 0; k < S; k++) {
            let acc = 0;
            for (let i = s; i < s + n; i++) acc += src[VL[i] * S + k];
            for (let i = s + n; i < e; i++) acc += dst[VL[i] * S + k];
            dst[o + k] = src[o + k] * w + acc * inv;
          }
        }
      }
      return dst;
    }
    const edge = (a, b) => nV + nF + emap.get(a < b ? a * nV + b : b * nV + a);
    return { nIn: nV, nOut, quads: out, compute, edge };
  }

  // ---------------------------------------------------------------- normals
  function smoothNormals(pos, tris, nV) {
    const n = new Float32Array(nV * 3);
    for (let i = 0; i < tris.length; i += 3) {
      const a = tris[i] * 3, b = tris[i + 1] * 3, c = tris[i + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
    }
    for (let i = 0; i < n.length; i += 3) {
      const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
    }
    return n;
  }

  // ---------------------------------------------------------------- plane clipping with caps
  function earClip(pts) { // pts: flat [x,y,...] CCW; returns index triples
    const n = pts.length / 2, idx = []; for (let i = 0; i < n; i++) idx.push(i);
    const out = [];
    const cross = (a, b, c) => (pts[b * 2] - pts[a * 2]) * (pts[c * 2 + 1] - pts[a * 2 + 1]) - (pts[b * 2 + 1] - pts[a * 2 + 1]) * (pts[c * 2] - pts[a * 2]);
    let guard = 0;
    while (idx.length > 3 && guard++ < 100000) {
      let found = false;
      for (let i = 0; i < idx.length; i++) {
        const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
        if (cross(a, b, c) <= 1e-14) continue;
        let ok = true;
        for (let j = 0; j < idx.length && ok; j++) {
          const p = idx[j];
          if (p === a || p === b || p === c) continue;
          if (cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0) ok = false;
        }
        if (!ok) continue;
        out.push(a, b, c); idx.splice(i, 1); found = true; break;
      }
      if (!found) { out.push(idx[idx.length - 1], idx[0], idx[1]); idx.splice(0, 1); }
    }
    if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
    return out;
  }

  // mesh: {pos:[], nrm:[], tris:[], mask:[]} (plain arrays). plane: {p,n,bit}. Removes the n-positive side.
  function clipPlane(mesh, plane) {
    const { pos, nrm } = mesh, [px, py, pz] = plane.p, [nx, ny, nz] = plane.n, bit = plane.bit || 0;
    const nV0 = pos.length / 3, dist = new Float64Array(nV0);
    for (let i = 0; i < nV0; i++) {
      const d = (pos[i * 3] - px) * nx + (pos[i * 3 + 1] - py) * ny + (pos[i * 3 + 2] - pz) * nz;
      dist[i] = d === 0 ? -1e-9 : d;
    }
    const tris = [], mask = [], emap = new Map(), next = new Map();
    const cut = (a, b) => { // a inside, b outside
      const key = a * nV0 + b; let v = emap.get(key);
      if (v !== undefined) return v;
      const t = dist[a] / (dist[a] - dist[b]); v = pos.length / 3;
      for (let k = 0; k < 3; k++) pos.push(pos[a * 3 + k] + (pos[b * 3 + k] - pos[a * 3 + k]) * t);
      let x = nrm[a * 3] + (nrm[b * 3] - nrm[a * 3]) * t, y = nrm[a * 3 + 1] + (nrm[b * 3 + 1] - nrm[a * 3 + 1]) * t, z = nrm[a * 3 + 2] + (nrm[b * 3 + 2] - nrm[a * 3 + 2]) * t;
      const l = Math.hypot(x, y, z) || 1; nrm.push(x / l, y / l, z / l);
      emap.set(key, v); return v;
    };
    const T = mesh.tris, M = mesh.mask;
    for (let i = 0, ti = 0; i < T.length; i += 3, ti++) {
      let a = T[i], b = T[i + 1], c = T[i + 2]; const m = M[ti];
      if (bit && !(m & bit)) { tris.push(a, b, c); mask.push(m); continue; }
      const oa = dist[a] > 0, ob = dist[b] > 0, oc = dist[c] > 0, cnt = oa + ob + oc;
      if (cnt === 0) { tris.push(a, b, c); mask.push(m); continue; }
      if (cnt === 3) continue;
      if (cnt === 1) { // rotate so that a is the outside vertex
        if (ob) { const t = a; a = b; b = c; c = t; } else if (oc) { const t = a; a = c; c = b; b = t; }
        const ab = cut(b, a), ca = cut(c, a);
        tris.push(ab, b, c, ab, c, ca); mask.push(m, m); next.set(ca, ab);
      } else { // rotate so that a is the inside vertex
        if (!ob) { const t = a; a = b; b = c; c = t; } else if (!oc) { const t = a; a = c; c = b; b = t; }
        const ab = cut(a, b), ca = cut(a, c);
        tris.push(a, ab, ca); mask.push(m); next.set(ab, ca);
      }
    }
    // cap: walk the directed boundary loops (boundary runs with the surface on its left seen from outside)
    let ux, uy, uz;
    if (Math.abs(nx) < 0.9) { ux = 0; uy = nz; uz = -ny; } else { ux = -nz; uy = 0; uz = nx; }
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    const seen = new Set();
    for (const start of next.keys()) {
      if (seen.has(start)) continue;
      const loop = []; let v = start;
      while (v !== undefined && !seen.has(v)) { seen.add(v); loop.push(v); v = next.get(v); }
      if (loop.length < 3) continue;
      const p2 = []; let area = 0;
      for (const i of loop) p2.push(pos[i * 3] * ux + pos[i * 3 + 1] * uy + pos[i * 3 + 2] * uz, pos[i * 3] * vx + pos[i * 3 + 1] * vy + pos[i * 3 + 2] * vz);
      for (let i = 0, n = loop.length; i < n; i++) { const j = (i + 1) % n; area += p2[i * 2] * p2[j * 2 + 1] - p2[j * 2] * p2[i * 2 + 1]; }
      const rev = area < 0;
      if (rev) { loop.reverse(); const q = []; for (let i = loop.length - 1; i >= 0; i--) q.push(p2[i * 2], p2[i * 2 + 1]); p2.length = 0; p2.push(...q); }
      const base = pos.length / 3;
      for (const i of loop) { pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); nrm.push(nx, ny, nz); }
      const e = earClip(p2);
      for (let i = 0; i < e.length; i += 3) { tris.push(base + e[i], base + e[i + 1], base + e[i + 2]); mask.push(0); }
    }
    mesh.tris = tris; mesh.mask = mask;
    return mesh;
  }

  function addBox(mesh, min, max) {
    const { pos, nrm, tris, mask } = mesh;
    const faces = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const n of faces) {
      const ax = n[0] ? 0 : n[1] ? 1 : 2, s = n[ax], u = (ax + 1) % 3, v = (ax + 2) % 3, b = pos.length / 3;
      for (const [cu, cv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const p = [0, 0, 0]; p[ax] = s > 0 ? max[ax] : min[ax]; p[u] = cu ? max[u] : min[u]; p[v] = cv ? max[v] : min[v];
        pos.push(...p); nrm.push(...n);
      }
      if (s > 0) tris.push(b, b + 1, b + 2, b, b + 2, b + 3); else tris.push(b, b + 2, b + 1, b, b + 3, b + 2);
      mask.push(0, 0);
    }
  }

  // ---------------------------------------------------------------- head coverings
  // The head stands on the neck axis: an egg (2) or a sphere (3). The veil (1) is an egg with a simulated cloth over it.
  function headFrame(neck, head) {
    const L = Math.hypot(head[0] - neck[0], head[1] - neck[1], head[2] - neck[2]);
    const n = [(head[0] - neck[0]) / L, (head[1] - neck[1]) / L, (head[2] - neck[2]) / L];
    let u = [1 - n[0] * n[0], -n[0] * n[1], -n[0] * n[2]]; const ul = Math.hypot(...u); u = u.map((x) => x / ul);
    const f = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]; // forward (+z side)
    const cen = 1.32 * L, hh = 1.04 * L, fwd = 0.13 * L;
    const at = (a, x, z) => [neck[0] + n[0] * a + u[0] * x + f[0] * z, neck[1] + n[1] * a + u[1] * x + f[1] * z, neck[2] + n[2] * a + u[2] * x + f[2] * z];
    return { L, n, u, f, cen, hh, fwd, at, c: at(cen, 0, fwd), top: at(cen + hh, 0, fwd), ru: 0.7 * L, rn: hh, rf: 0.86 * L };
  }
  function addHead(mesh, kind, neck, head) {
    const F = headFrame(neck, head), L = F.L, N = 96, Mr = 56, pos = [], tris = [];
    for (let i = 0; i <= Mr; i++) {
      const t = i / Mr, a = F.cen + F.hh * Math.cos(Math.PI * t), e = Math.sin(Math.PI * t);
      const taper = 1 - 0.2 * Math.max(0, (F.cen - a) / F.hh); // narrower toward the chin
      for (let j = 0; j < N; j++) {
        const th = j / N * Math.PI * 2;
        const q = kind === 3 ? F.at(a, 0.98 * L * e * Math.cos(th), 0.98 * L * e * Math.sin(th) + F.fwd * 0.6)
          : F.at(a, F.ru * e * taper * Math.cos(th), F.rf * e * taper * Math.sin(th) + F.fwd);
        pos.push(q[0], q[1], q[2]);
      }
    }
    for (let i = 0; i < Mr; i++) for (let j = 0; j < N; j++) {
      const a = i * N + j, b = i * N + (j + 1) % N, c = a + N, e = b + N;
      tris.push(a, e, c, a, b, e);
    }
    const nrm = smoothNormals(pos, tris, pos.length / 3), base = mesh.pos.length / 3;
    for (let i = 0; i < pos.length; i++) { mesh.pos.push(pos[i]); mesh.nrm.push(nrm[i]); }
    for (let i = 0; i < tris.length; i++) mesh.tris.push(base + tris[i]);
    for (let i = 0; i < tris.length / 3; i++) mesh.mask.push(0);
  }

  // Depth maps of the upper body seen from above, front, back, left and right. A point is inside the body
  // when it is behind all five surfaces; the cloth is pushed out through the nearest one.
  const VIEWS = [[0, 2, 1, 1], [0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, 1], [2, 1, 0, -1]]; // [axis a, axis b, depth axis, sign]
  function depthMaps(pos, tris, Q, E, yMin) {
    const G = 176, k = (G - 1) / (2 * E), maps = VIEWS.map(([ia, ib, ic, sg]) => ({ ia, ib, ic, sg, H: new Float32Array(G * G).fill(-1e4) }));
    const splat = (p0, p1, p2) => {
      const p = [p0, p1, p2];
      for (const m of maps) {
        const i = Math.round((p[m.ia] - Q[m.ia] + E) * k), j = Math.round((p[m.ib] - Q[m.ib] + E) * k), v = p[m.ic] * m.sg;
        if (i >= 0 && j >= 0 && i < G && j < G && v > m.H[j * G + i]) m.H[j * G + i] = v;
      }
    };
    for (let t = 0; t < tris.length; t += 3) {
      const a = tris[t] * 3, b = tris[t + 1] * 3, c = tris[t + 2] * 3;
      if (pos[a + 1] < yMin && pos[b + 1] < yMin && pos[c + 1] < yMin) continue;
      for (const [wa, wb, wc] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [1 / 3, 1 / 3, 1 / 3]])
        splat(pos[a] * wa + pos[b] * wb + pos[c] * wc, pos[a + 1] * wa + pos[b + 1] * wb + pos[c + 1] * wc, pos[a + 2] * wa + pos[b + 2] * wb + pos[c + 2] * wc);
    }
    for (const m of maps) for (let pass = 0; pass < 2; pass++) { // close pinholes between samples
      const src = m.H.slice();
      for (let j = 1; j < G - 1; j++) for (let i = 1; i < G - 1; i++) {
        if (src[j * G + i] > -1e3) continue;
        let cnt = 0, sum = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const v = src[(j + dj) * G + i + di]; if (v > -1e3) { cnt++; sum += v; } }
        if (cnt >= 4) m.H[j * G + i] = sum / cnt;
      }
    }
    return { G, k, Q, E, maps };
  }

  // Position-based cloth: a square of fabric, turned 45 degrees, dropped over the head and left to settle.
  const BEND = 0.35; // resistance to folding: higher gives broader, calmer folds
  function createCloth(N) {
    N = N || 101;
    const n = N * N, x = new Float32Array(n * 3), prev = new Float32Array(n * 3), mid = (N - 1) / 2, pinI = (mid * N + mid) | 0;
    let h = 0, col = null, ready = false, age = 0, lastMove = 1, landed = false;
    const reach = new Float32Array(n); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) reach[i * N + j] = Math.hypot(i - mid, j - mid) * 1.03;
    const quads = new Uint32Array((N - 1) * (N - 1) * 4);
    for (let i = 0, q = 0; i < N - 1; i++) for (let j = 0; j < N - 1; j++) { quads[q++] = i * N + j; quads[q++] = i * N + j + 1; quads[q++] = (i + 1) * N + j + 1; quads[q++] = (i + 1) * N + j; }
    const sub = buildSubdiv(quads, n), nS = sub.nOut, sp = new Float32Array(nS * 3), nQ = sub.quads.length / 4;
    const top = new Uint32Array(nQ * 6);
    for (let i = 0; i < nQ; i++) { const a = sub.quads[i * 4], b = sub.quads[i * 4 + 1], c = sub.quads[i * 4 + 2], d = sub.quads[i * 4 + 3]; top.set([a, b, c, a, c, d], i * 6); }
    // closed shell: top sheet, mirrored underside, and a strip around the hem
    const ecount = new Map();
    for (let i = 0; i < nQ; i++) for (let e = 0; e < 4; e++) { const a = sub.quads[i * 4 + e], b = sub.quads[i * 4 + (e + 1) % 4], key = Math.min(a, b) * nS + Math.max(a, b); ecount.set(key, (ecount.get(key) || 0) + 1); }
    const hem = [];
    for (let i = 0; i < nQ; i++) for (let e = 0; e < 4; e++) { const a = sub.quads[i * 4 + e], b = sub.quads[i * 4 + (e + 1) % 4]; if (ecount.get(Math.min(a, b) * nS + Math.max(a, b)) === 1) hem.push(a, b); }
    const tris = new Uint32Array(top.length * 2 + hem.length * 3);
    tris.set(top);
    for (let i = 0; i < top.length; i += 3) { tris[top.length + i] = top[i] + nS; tris[top.length + i + 1] = top[i + 2] + nS; tris[top.length + i + 2] = top[i + 1] + nS; }
    for (let i = 0, o = top.length * 2; i < hem.length; i += 2) { const a = hem[i], b = hem[i + 1]; tris[o++] = b; tris[o++] = a; tris[o++] = a + nS; tris[o++] = b; tris[o++] = a + nS; tris[o++] = b + nS; }
    const pos = new Float32Array(nS * 6), nrm = new Float32Array(nS * 6);

    let ref = null; // head position the cloth was last dropped on
    function setColliders(c, final) { // c: { frame, hf }; final: the body has stopped changing
      col = c; h = 2 * 2.75 * c.frame.L / (N - 1);
      const F = c.frame, moved = !ref || Math.hypot(F.top[0] - ref.top[0], F.top[1] - ref.top[1], F.top[2] - ref.top[2]) > 0.1 * F.L
        || F.n[0] * ref.n[0] + F.n[1] * ref.n[1] + F.n[2] * ref.n[2] < 0.9976;
      if (!ready || !isFinite(x[0]) || (final && moved)) {
        // the head moved: a dragged cloth tangles, so lay a fresh sheet above the crown and let it fall again
        const t = F.top, r = Math.SQRT1_2;
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
          const a = (i - mid) * h, b = (j - mid) * h, o = (i * N + j) * 3;
          x[o] = t[0] + (a - b) * r; x[o + 1] = t[1] + 0.06 + 0.0004 * Math.sin(i * 12.9898 + j * 78.233); x[o + 2] = t[2] + (a + b) * r;
        }
        prev.set(x); ready = true; landed = false; age = 0; ref = { top: F.top.slice(), n: F.n.slice() };
      } else if (landed) age = 0; // same head, slightly different body: a short re-settle is enough
    }
    function link(a, b, rest, k) {
      a *= 3; b *= 3;
      const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, s = k * 0.5 * (d - rest) / d;
      x[a] += dx * s; x[a + 1] += dy * s; x[a + 2] += dz * s; x[b] -= dx * s; x[b + 1] -= dy * s; x[b + 2] -= dz * s;
    }
    function collide() {
      const F = col.frame, hf = col.hf, m = 0.07, ru = F.ru + m, rn = F.rn + m, rf = F.rf + m, c = F.c, u = F.u, nn = F.n, f = F.f;
      const G = hf.G, k = hf.k, Q = hf.Q, E = hf.E, maps = hf.maps, fr = 0.8; let bd = 0;
      for (let o = 0; o < n * 3; o += 3) {
        let hit = false;
        const dx = x[o] - c[0], dy = x[o + 1] - c[1], dz = x[o + 2] - c[2];
        const lu = (dx * u[0] + dy * u[1] + dz * u[2]) / ru, ln = (dx * nn[0] + dy * nn[1] + dz * nn[2]) / rn, lf = (dx * f[0] + dy * f[1] + dz * f[2]) / rf;
        const mm = lu * lu + ln * ln + lf * lf;
        if (mm < 1) {
          const sc = 1 / (Math.sqrt(mm) || 1e-6), a = lu * sc * ru, b = ln * sc * rn, d = lf * sc * rf;
          x[o] = c[0] + u[0] * a + nn[0] * b + f[0] * d; x[o + 1] = c[1] + u[1] * a + nn[1] * b + f[1] * d; x[o + 2] = c[2] + u[2] * a + nn[2] * b + f[2] * d; hit = true;
        }
        // body: find the shallowest of the five surfaces this particle is behind
        let best = -1, bp = 1e9, bsa = 0, bsb = 0;
        for (let v = 0; v < 5; v++) {
          const M = maps[v], ga = (x[o + M.ia] - Q[M.ia] + E) * k, gb = (x[o + M.ib] - Q[M.ib] + E) * k, i0 = Math.floor(ga), j0 = Math.floor(gb);
          if (i0 < 0 || j0 < 0 || i0 >= G - 1 || j0 >= G - 1) { best = -1; break; }
          const q = j0 * G + i0, H = M.H, h00 = H[q], h10 = H[q + 1], h01 = H[q + G], h11 = H[q + G + 1];
          if (h00 < -1e3 || h10 < -1e3 || h01 < -1e3 || h11 < -1e3) { best = -1; break; }
          const ta = ga - i0, tb = gb - j0, pen = (h00 * (1 - ta) + h10 * ta) * (1 - tb) + (h01 * (1 - ta) + h11 * ta) * tb + m - x[o + M.ic] * M.sg;
          if (pen <= 0) { best = -1; break; }
          let sa = -((h10 - h00) * (1 - tb) + (h11 - h01) * tb) * k, sb = -((h01 - h00) * (1 - ta) + (h11 - h10) * ta) * k;
          const sl = Math.hypot(sa, sb); if (sl > 3) { sa *= 3 / sl; sb *= 3 / sl; }
          const d = pen / (1 + sa * sa + sb * sb); // distance to the local tangent plane, along its normal
          if (d * Math.sqrt(1 + sa * sa + sb * sb) < bp) { bp = d * Math.sqrt(1 + sa * sa + sb * sb); best = v; bsa = sa * d; bsb = sb * d; bd = d; }
        }
        if (best >= 0) { const M = maps[best]; x[o + M.ia] += bsa; x[o + M.ib] += bsb; x[o + M.ic] += bd * M.sg; hit = true; }
        if (hit) { prev[o] = x[o] - (x[o] - prev[o]) * (1 - fr); prev[o + 1] = x[o + 1] - (x[o + 1] - prev[o + 1]) * (1 - fr); prev[o + 2] = x[o + 2] - (x[o + 2] - prev[o + 2]) * (1 - fr); }
      }
    }
    function step() { // returns the largest particle movement of this step
      const g = 0.012 * h, limit = landed ? 170 : 520, damp = age < limit * 0.5 ? 0.982 : 0.9, d2 = h * Math.SQRT2; let maxMove = 0;
      for (let o = 0; o < n * 3; o += 3) {
        const vx = (x[o] - prev[o]) * damp, vy = (x[o + 1] - prev[o + 1]) * damp, vz = (x[o + 2] - prev[o + 2]) * damp;
        const mv = vx * vx + vy * vy + vz * vz; if (mv > maxMove) maxMove = mv;
        prev[o] = x[o]; prev[o + 1] = x[o + 1]; prev[o + 2] = x[o + 2];
        x[o] += vx; x[o + 1] += vy - g; x[o + 2] += vz;
      }
      const pin = col.frame.top, pn = col.frame.n;
      const px = pin[0] + pn[0] * 0.07, py = pin[1] + pn[1] * 0.07, pz = pin[2] + pn[2] * 0.07;
      for (let it = 0; it < 3; it++) {
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
          const p = i * N + j;
          if (j + 1 < N) link(p, p + 1, h, 1);
          if (i + 1 < N) link(p, p + N, h, 1);
          if (i + 1 < N && j + 1 < N) { link(p, p + N + 1, d2, 0.5); link(p + 1, p + N, d2, 0.5); }
          if (j + 2 < N) link(p, p + 2, 2 * h, BEND);
          if (i + 2 < N) link(p, p + 2 * N, 2 * h, BEND);
          if (j + 4 < N && !(j & 1)) link(p, p + 4, 4 * h, BEND * 0.6);
          if (i + 4 < N && !(i & 1)) link(p, p + 4 * N, 4 * h, BEND * 0.6);
        }
        x[pinI * 3] = px; x[pinI * 3 + 1] = py; x[pinI * 3 + 2] = pz;
        for (let p = 0, o = 0; p < n; p++, o += 3) { // no point may be farther from the crown than the fabric allows
          const dx = x[o] - px, dy = x[o + 1] - py, dz = x[o + 2] - pz, d = Math.sqrt(dx * dx + dy * dy + dz * dz), mx = reach[p] * h;
          if (d > mx) { const sc = mx / d; x[o] = px + dx * sc; x[o + 1] = py + dy * sc; x[o + 2] = pz + dz * sc; }
        }
        collide();
      }
      age++; lastMove = Math.sqrt(maxMove) / h;
      if (!landed && age > 80 && (lastMove < 0.02 || age > 520)) { landed = true; age = 171; }
      return lastMove;
    }
    function mesh(thick) {
      thick = thick || 0.07;
      sub.compute(x, sp);
      const nr = smoothNormals(sp, top, nS), t = thick / 2;
      let y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < nS * 3; i++) {
        pos[i] = sp[i] + nr[i] * t; pos[nS * 3 + i] = sp[i] - nr[i] * t; nrm[i] = nr[i]; nrm[nS * 3 + i] = -nr[i];
        if (i % 3 === 1) { if (sp[i] < y0) y0 = sp[i]; if (sp[i] > y1) y1 = sp[i]; }
      }
      return { pos, nrm, tris, y0: y0 - t, y1: y1 + t };
    }
    // For a GPU solver: it advances x and prev itself and reports each step here, so falling, landing and
    // coming to rest follow the same rules as step() above. step() can take over again at any time.
    const gpu = { N, x, prev, bend: BEND,
      params: () => ({ h, g: 0.012 * h, damp: age < (landed ? 170 : 520) * 0.5 ? 0.982 : 0.9, col }),
      tick: (move) => { age++; lastMove = move; if (!landed && age > 80 && (lastMove < 0.02 || age > 520)) { landed = true; age = 171; } } };
    return { setColliders, step, mesh, gpu, get ready() { return ready; }, get done() { return landed && age > 80 && (lastMove < 0.02 || age > 170); } };
  }
  function mergeMeshes(a, b) {
    const pos = new Float32Array(a.pos.length + b.pos.length), nrm = new Float32Array(pos.length), tris = new Uint32Array(a.tris.length + b.tris.length);
    pos.set(a.pos); pos.set(b.pos, a.pos.length); nrm.set(a.nrm); nrm.set(b.nrm, a.nrm.length); tris.set(a.tris);
    const off = a.pos.length / 3; for (let i = 0; i < b.tris.length; i++) tris[a.tris.length + i] = b.tris[i] + off;
    return { pos, nrm, tris, y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), veins: a.veins, veinH: a.veinH };
  }

  // ---------------------------------------------------------------- pipeline
  function createBuilder(model, levels, fine) {
    levels = levels || 2;
    // the male genital piece: its own small mesh, subdivided on its own and set into the body at the pubis
    const GEN = (() => {
      const g = model.gen; if (!g) return null;
      const chain = []; let gq = g.quads, gn = g.n; for (let l = 0; l < Math.min(3, levels + 1); l++) { const sd = buildSubdiv(gq, gn); chain.push(sd); gq = sd.quads; gn = sd.nOut; }
      const cnt = new Map(), key = (a, b) => a < b ? a * 4096 + b : b * 4096 + a, rim0 = new Set();
      for (let i = 0; i < g.quads.length; i += 4) for (let k = 0; k < 4; k++) { const e = key(g.quads[i + k], g.quads[i + (k + 1) % 4]); cnt.set(e, (cnt.get(e) || 0) + 1); }
      for (const [e, c] of cnt) if (c === 1) { rim0.add(Math.floor(e / 4096)); rim0.add(e % 4096); }
      const fc = new Map(), fk = (a, b) => a < b ? a * gn + b : b * gn + a, rimE = []; // rim edges of the fine mesh, in face order
      for (let i = 0; i < gq.length; i += 4) for (let k = 0; k < 4; k++) { const e = fk(gq[i + k], gq[i + (k + 1) % 4]); fc.set(e, (fc.get(e) || 0) + 1); }
      for (let i = 0; i < gq.length; i += 4) for (let k = 0; k < 4; k++) { const a = gq[i + k], b = gq[i + (k + 1) % 4]; if (fc.get(fk(a, b)) === 1) rimE.push(a, b); }
      return { first: g.first, n: g.n, chain, quads: gq, nOut: gn, rim0: [...rim0], rimE, bufs: chain.map((sd) => new Float32Array(sd.nOut * 3)) };
    })();
    function addGenital(mesh, coarse, pose) {
      const G = GEN, src = new Float32Array(G.n * 3), gc = [0, 0, 0], rc = [0, 0, 0];
      for (let i = 0; i < G.n; i++) { let p = [coarse[(G.first + i) * 3], coarse[(G.first + i) * 3 + 1], coarse[(G.first + i) * 3 + 2]]; if (pose) p = pose.vert(p, 0); for (let k = 0; k < 3; k++) { src[i * 3 + k] = p[k]; gc[k] += p[k] / G.n; } }
      for (const v of G.rim0) for (let k = 0; k < 3; k++) rc[k] += src[v * 3 + k] / G.rim0.length;
      let inw = [rc[0] - gc[0], rc[1] - gc[1], rc[2] - gc[2]]; const il = Math.hypot(inw[0], inw[1], inw[2]) || 1; inw = inw.map((x) => x / il);
      for (const v of G.rim0) for (let k = 0; k < 3; k++) src[v * 3 + k] += inw[k] * 0.07; // the root sits under the skin, so no seam shows
      let cur = src; G.chain.forEach((sd, k) => { cur = sd.compute(cur, G.bufs[k]); });
      const nV = G.nOut, tr = [];
      for (let i = 0; i < G.quads.length; i += 4) { const a = G.quads[i], b = G.quads[i + 1], c = G.quads[i + 2], d = G.quads[i + 3]; tr.push(a, b, c, a, c, d); }
      const pos = Array.from(cur.subarray(0, nV * 3)); pos.push(rc[0] + inw[0] * 0.3, rc[1] + inw[1] * 0.3, rc[2] + inw[2] * 0.3); // closed at the back, inside the body
      for (let i = 0; i < G.rimE.length; i += 2) tr.push(G.rimE[i + 1], G.rimE[i], nV);
      let nr = smoothNormals(Float32Array.from(pos), tr, nV + 1), out = 0;
      for (let i = 0; i < nV; i++) out += nr[i * 3] * (pos[i * 3] - gc[0]) + nr[i * 3 + 1] * (pos[i * 3 + 1] - gc[1]) + nr[i * 3 + 2] * (pos[i * 3 + 2] - gc[2]);
      if (out < 0) { for (let i = 0; i < tr.length; i += 3) { const t = tr[i + 1]; tr[i + 1] = tr[i + 2]; tr[i + 2] = t; } nr = nr.map((x) => -x); }
      const off = mesh.pos.length / 3;
      for (let i = 0; i < pos.length; i++) { mesh.pos.push(pos[i]); mesh.nrm.push(nr[i]); }
      for (let i = 0; i < tr.length; i += 3) { mesh.tris.push(tr[i] + off, tr[i + 1] + off, tr[i + 2] + off); mesh.mask.push(0); }
    }
    const subs = []; let q = model.quads, n = model.nBody;
    let f1 = Float32Array.from(model.flag, (x) => x & 1), f2 = Float32Array.from(model.flag, (x) => (x >> 1) & 1);
    for (let l = 0; l < levels; l++) {
      const s = buildSubdiv(q, n); subs.push(s);
      f1 = s.compute(f1, new Float32Array(s.nOut), 1); f2 = s.compute(f2, new Float32Array(s.nOut), 1);
      s.buf = new Float32Array(s.nOut * 3); q = s.quads; n = s.nOut;
    }
    const vflag = new Uint8Array(n);
    for (let i = 0; i < n; i++) vflag[i] = (f1[i] > 0.9999 ? 1 : 0) | (f2[i] > 0.9999 ? 2 : 0);

    // ---- breasts: soft region weights (where the cup-size morph moves the surface) and the two apex vertices
    const nB = model.nBody, wB = new Float32Array(nB), apex = [-1, -1];
    {
      const t = model.targets['female-young-averagemuscle-averageweight-maxcup-averagefirmness']; let mx = 0;
      for (let i = 0; i < t.idx.length; i++) if (t.idx[i] < nB) { const m = Math.hypot(t.d[i * 3], t.d[i * 3 + 1], t.d[i * 3 + 2]); wB[t.idx[i]] = m; if (m > mx) mx = m; }
      for (let i = 0; i < nB; i++) wB[i] = sstep(0.03, 0.6, wB[i] / mx);
      const np = model.targets['nipple-point-incr'], best = [0, 0];
      if (np) for (let i = 0; i < np.idx.length; i++) {
        const v = np.idx[i], sd = model.base[v * 3] >= 0 ? 0 : 1, m = Math.hypot(np.d[i * 3], np.d[i * 3 + 1], np.d[i * 3 + 2]);
        if (m > best[sd]) { best[sd] = m; apex[sd] = v; }
      }
    }
    let wSub = new Float32Array(model.nVerts); wSub.set(wB); for (const sd2 of subs) wSub = sd2.compute(wSub, new Float32Array(sd2.nOut), 1);
    const refBuf = new Float32Array(model.nVerts * 3);
    const side = new Uint8Array(nB); for (let i = 0; i < nB; i++) side[i] = model.base[i * 3] >= 0 ? 0 : 1;

    // ---- triangles. At full quality a disc around each apex is subdivided two more levels (16x the faces),
    // and the ring of faces around it is re-triangulated so the surface stays closed.
    const nQ = q.length / 4, T = [], TM = [], patches = [], cents = [], FINE = fine || 3;
    let nAll = n;
    const inPatch = new Uint8Array(nQ);
    if (levels >= 2 && apex[0] >= 0 && apex[1] >= 0) {
      const tmp = new Float32Array(model.nVerts * 3); morph(model, targetWeights(defaults()), tmp);
      let cur = tmp; for (const s of subs) cur = s.compute(cur, new Float32Array(s.nOut * 3));
      const bnd = new Map();
      let navelV = -1; { const t = model.targets['stomach-navel-in']; let best = 0; if (t) for (let i = 0; i < t.idx.length; i++) { const v = t.idx[i]; if (v >= nB || Math.abs(model.base[v * 3]) > 0.02) continue; const m = Math.hypot(t.d[i * 3], t.d[i * 3 + 1], t.d[i * 3 + 2]); if (m > best) { best = m; navelV = v; } } }
      const centres = navelV >= 0 ? [apex[0], apex[1], navelV] : [apex[0], apex[1]];
      for (let sd = 0; sd < centres.length; sd++) {
        const cv = centres[sd], rad = sd === 2 ? 0.4 : 0.44;
        const ax = cur[cv * 3], ay = cur[cv * 3 + 1], az = cur[cv * 3 + 2], near = (v) => Math.hypot(cur[v * 3] - ax, cur[v * 3 + 1] - ay, cur[v * 3 + 2] - az) < rad;
        const g2l = new Map(), l2g = [], lq = [];
        for (let i = 0; i < nQ; i++) {
          if (!(near(q[i * 4]) && near(q[i * 4 + 1]) && near(q[i * 4 + 2]) && near(q[i * 4 + 3]))) continue;
          inPatch[i] = sd + 1;
          for (let k = 0; k < 4; k++) { const g = q[i * 4 + k]; if (!g2l.has(g)) { g2l.set(g, l2g.length); l2g.push(g); } lq.push(g2l.get(g)); }
        }
        // one ring of neighbouring faces goes along as a margin, so the kept part is subdivided with interior rules
        const nIn = lq.length / 4, nLin = l2g.length;
        for (let i = 0; i < nQ; i++) {
          if (inPatch[i] === sd + 1) continue;
          if (!(g2l.has(q[i * 4]) && g2l.get(q[i * 4]) < nLin) && !(g2l.has(q[i * 4 + 1]) && g2l.get(q[i * 4 + 1]) < nLin) && !(g2l.has(q[i * 4 + 2]) && g2l.get(q[i * 4 + 2]) < nLin) && !(g2l.has(q[i * 4 + 3]) && g2l.get(q[i * 4 + 3]) < nLin)) continue;
          for (let k = 0; k < 4; k++) { const g = q[i * 4 + k]; if (!g2l.has(g)) { g2l.set(g, l2g.length); l2g.push(g); } lq.push(g2l.get(g)); }
        }
        const nL = l2g.length, chain = []; let cq = new Uint32Array(lq), cn = nL;
        for (let k = 0; k < FINE; k++) { const sd2 = buildSubdiv(cq, cn, true); chain.push(sd2); cq = sd2.quads; cn = sd2.nOut; }
        const last = chain[FINE - 1], base = nAll, glob = (k) => (k < nL ? l2g[k] : base + k - nL);
        nAll += last.nOut - nL;
        const split = (a, b, k) => { if (k === FINE) return []; const m = chain[k].edge(a, b); return split(a, m, k + 1).concat([m], split(m, b, k + 1)); };
        const ec = new Map(), bv = new Set();
        for (let i = 0; i < nIn * 4; i += 4) for (let k = 0; k < 4; k++) { const a = lq[i + k], b = lq[i + (k + 1) % 4], key = Math.min(a, b) * nL + Math.max(a, b); ec.set(key, (ec.get(key) || 0) + 1); }
        for (const [key, c] of ec) if (c === 1) {
          const a = Math.floor(key / nL), b = key % nL, mid = split(a, b, 0), ga = l2g[a], gb = l2g[b];
          bv.add(a); bv.add(b);
          bnd.set(ga + ':' + gb, mid.map(glob)); bnd.set(gb + ':' + ga, mid.map(glob).reverse());
        }
        for (let i = 0; i < nIn * Math.pow(4, FINE) * 4; i += 4) { const a = glob(last.quads[i]), b = glob(last.quads[i + 1]), c = glob(last.quads[i + 2]), d = glob(last.quads[i + 3]); T.push(a, b, c, a, c, d); TM.push(0, 0); }
        patches.push({ sd, nL, nLin, l2g, chain, sB: last, base, bv: Array.from(bv), apexL: g2l.get(cv), bIn: new Float32Array(nL * 3), bufs: chain.map((c) => new Float32Array(c.nOut * 3)), bB: null });
      }
      for (let i = 0; i < nQ; i++) {
        if (inPatch[i]) continue;
        const v = [q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]], poly = []; let split = false;
        for (let k = 0; k < 4; k++) { poly.push(v[k]); const e = bnd.get(v[k] + ':' + v[(k + 1) % 4]); if (e) { for (const x of e) poly.push(x); split = true; } }
        if (!split) continue;
        inPatch[i] = 9; const c = nAll++; cents.push(c, v[0], v[1], v[2], v[3]);
        for (let k = 0; k < poly.length; k++) { T.push(c, poly[k], poly[(k + 1) % poly.length]); TM.push(0); }
      }
    }
    for (let i = 0; i < nQ; i++) {
      if (inPatch[i]) continue;
      const a = q[i * 4], b = q[i * 4 + 1], c = q[i * 4 + 2], d = q[i * 4 + 3];
      T.push(a, b, c, a, c, d); TM.push(vflag[a] & vflag[b] & vflag[c], vflag[a] & vflag[c] & vflag[d]);
    }
    const tris = new Uint32Array(T), tmask = new Uint8Array(TM), all = new Float32Array(nAll * 3);

    // ---- areola and nipple. The refined disc is first gathered toward the apex (more vertices where the detail is),
    // then every vertex is placed on a profile of revolution (areola dome, fillet, wall, cap) rather than pushed along
    // the normal, so walls can stand vertical and an inverted nipple really folds inward. Fine relief goes on top.
    const hash = (x, y, k) => { const h = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return h - Math.floor(h); };
    const vnoise = (x, y, k) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      return (hash(xi, yi, k) * (1 - u) + hash(xi + 1, yi, k) * u) * (1 - v) + (hash(xi, yi + 1, k) * (1 - u) + hash(xi + 1, yi + 1, k) * u) * v; };
    const fbm = (x, y, k) => 0.55 * vnoise(x, y, k) + 0.3 * vnoise(x * 2.1 + 5, y * 2.1 + 3, k) + 0.15 * vnoise(x * 4.3 + 1, y * 4.3 + 7, k);
    const cracks = (x, y, k) => { // 0 on the borders between cells, rising to 1 inside them
      const xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const d = Math.hypot(xi + i + hash(xi + i, yi + j, k) - x, yi + j + hash(xi + i, yi + j, k + 9) - y); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
      return sstep(0, 0.5, f2 - f1); };
    const TAU = Math.PI * 2;
    const wob = (th, k) => 0.55 * Math.sin(th + TAU * hash(1, k, 0)) + 0.3 * Math.sin(2 * th + TAU * hash(2, k, 0)) + 0.2 * Math.sin(3 * th + TAU * hash(3, k, 0)) + 0.12 * Math.sin(5 * th + TAU * hash(5, k, 0)); // seamless round the circle
    const hash3 = (x, y, z, k) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + k * 19.19) * 43758.5453; return h - Math.floor(h); };
    const cell3 = (x, y, z, k) => { // distance to the nearest and second nearest scattered point
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let f1 = 9, f2 = 9;
      for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const X = xi + a, Y = yi + b, Z = zi + c, d = Math.hypot(X + hash3(X, Y, Z, k) - x, Y + hash3(X, Y, Z, k + 1) - y, Z + hash3(X, Y, Z, k + 2) - z);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
      return [f1, f2];
    };
    const angd = (a, b) => { let d = a - b; d -= TAU * Math.round(d / TAU); return d; };
    function detail(pt, P) {
      const sB = pt.sB, bB = pt.bB, apexL = pt.apexL, ax = bB[apexL * 3], ay = bB[apexL * 3 + 1], az = bB[apexL * 3 + 2], Q = sB.quads, nV = sB.nOut, sd = pt.sd;
      let nx = 0, ny = 0, nz = 0;
      for (let i = 0; i < Q.length; i += 4) {
        const a = Q[i] * 3, b = Q[i + 1] * 3, d = Q[i + 3] * 3, w = Math.exp(-(Math.pow(bB[a] - ax, 2) + Math.pow(bB[a + 1] - ay, 2) + Math.pow(bB[a + 2] - az, 2)) / 0.02);
        if (w < 1e-3) continue;
        const ux = bB[b] - bB[a], uy = bB[b + 1] - bB[a + 1], uz = bB[b + 2] - bB[a + 2], vx = bB[d] - bB[a], vy = bB[d + 1] - bB[a + 1], vz = bB[d + 2] - bB[a + 2];
        nx += (uy * vz - uz * vy) * w; ny += (uz * vx - ux * vz) * w; nz += (ux * vy - uy * vx) * w;
      }
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      let t1x = nz, t1z = -nx; { const l = Math.hypot(t1x, t1z) || 1; t1x /= l; t1z /= l; } // sideways
      const t2x = ny * t1z, t2y = nz * t1x - nx * t1z, t2z = -ny * t1x; // up
      const loc = (i) => { const dx = bB[i] - ax, dy = bB[i + 1] - ay, dz = bB[i + 2] - az; return [dx * t1x + dz * t1z, dx * t2x + dy * t2y + dz * t2z, dx * nx + dy * ny + dz * nz]; };
      let lim = 1e9; for (const v of pt.bv) { const l = loc(v * 3), r = Math.hypot(l[0], l[1]); if (r < lim) lim = r; }
      lim *= 0.9;
      // quadric height field of the smooth breast surface over the tangent plane (least squares)
      const M = []; for (let i = 0; i < 6; i++) M.push(new Float64Array(7));
      for (let i = 0; i < nV * 3; i += 3) {
        const l = loc(i); if (Math.hypot(l[0], l[1]) > lim) continue;
        const f = [l[0] * l[0], l[0] * l[1], l[1] * l[1], l[0], l[1], 1];
        for (let r = 0; r < 6; r++) { for (let c = 0; c < 6; c++) M[r][c] += f[r] * f[c]; M[r][6] += f[r] * l[2]; }
      }
      for (let c = 0; c < 6; c++) {
        let pv = c; for (let r = c + 1; r < 6; r++) if (Math.abs(M[r][c]) > Math.abs(M[pv][c])) pv = r;
        const tmp = M[c]; M[c] = M[pv]; M[pv] = tmp; const d = M[c][c] || 1e-12;
        for (let r = 0; r < 6; r++) if (r !== c) { const k = M[r][c] / d; for (let j = c; j < 7; j++) M[r][j] -= k * M[c][j]; }
      }
      const qc = M.map((r, i) => r[6] / (r[i] || 1e-12)), quad = (a, b) => qc[0] * a * a + qc[1] * a * b + qc[2] * b * b + qc[3] * a + qc[4] * b + qc[5];

      const inv = sd ? P.nippleInvR : P.nippleInvL, k = 1 - 2 * inv, tex = 2 * P.nippleTexture, shape = P.nippleShape || 0, top = P.nippleTop || 0;
      const ra = Math.min(0.1 + 0.26 * P.areolaSize, lim * 0.82), ha = 0.07 * P.areolaPuff;
      const rb = Math.min(0.03 + 0.06 * P.nippleSize, ra * 0.55), rbF = rb * 1.4, rt = rb * (1 + 0.28 * shape);
      const hn = 0.2 * P.nippleHeight, hc0 = Math.min(rt * (0.75 + 0.3 * top), 0.62 * hn), hw0 = hn - hc0;
      const pit = k < 0 ? -k * (0.04 + 0.55 * rb) : 0, hw = k >= 0 ? hw0 * k : -pit * 0.75, hc = k >= 0 ? hc0 * (0.25 + 0.75 * k) * (hn > 0 ? 1 : 0) : -pit * 0.25;
      const rtE = k >= 0 ? rt : rt * (1 + 0.25 * k), rp = Math.min(rb * 1.9, ra * 0.62), tw = Math.abs(hw) / (Math.abs(hw) + 1.3 * rtE + 1e-6);
      const sa = 1 + 0.22 * (P.areolaOval || 0), sb = 1 - 0.22 * (P.areolaOval || 0), a0 = 0.22;
      const lipH = inv > 0 ? (0.01 + 0.22 * rb) * Math.min(1, 2 * inv) * (k < 0 ? 1 : 0.4) : 0, lip = (R) => lipH * Math.exp(-Math.pow((R - rbF * 1.05) / (0.6 * rb), 2)); // rolled rim round an inverted nipple
      // profile: parameter radius -> [radius, height, zone]   zone 0 skin, 1 areola, 2 wall, 3 cap
      const prof = (r, th) => {
        const raE = ra * (1 + 0.045 * wob(th, sd + 3)), irr = 0.07 * wob(th, sd + 50), lean = 0.06 * wob(th, sd + 51);
        if (r >= raE) return [r, 0, 0, 1];
        if (r >= rp) {
          const s2 = (r - rp) / (raE - rp), e = 1 - s2 * s2;
          let H = ha * e * e;
          const R = rbF + (raE - rbF) * s2;
          return [R, H + lip(R), 1, s2];
        }
        const tau = 1 - r / rp;
        if (k < 0) { const R = rbF * Math.pow(1 - tau, 0.9); return [R, ha + lip(R) - pit * sstep(0.05, 0.95, tau), 4, tau]; } // inverted: a smooth funnel
        if (tau < tw) { const w = tau / tw; return [(rb + (rtE - rb) * w) * (1 + irr * sstep(0, 0.35, w)) + (rbF - rb) * Math.pow(1 - w, 3), ha + hw * Math.pow(w, 1.5) + lean * hc * w * w * w, 2, w]; }
        const c = (tau - tw) / (1 - tw), cc = Math.cos(c * Math.PI / 2);
        return [rtE * (1 + irr) * Math.pow(cc, 0.7), ha + hw + hc * Math.sin(c * Math.PI / 2) + lean * hc * cc, 3, c];
      };
      // Montgomery glands: 4 to 28 on a real areola; scattered low domes, more of them toward the outer half
      const glands = [], nG = Math.round(28 * P.areolaBumps);
      for (let g = 0; g < nG; g++) {
        const th = TAU * hash(g, 1, sd + 20), rr = rbF * 1.2 + (ra * 0.86 - rbF * 1.2) * Math.sqrt(0.08 + 0.92 * hash(g, 2, sd + 20));
        const gk = Math.min(1, ra / 0.2); // glands stay in scale with a small areola
        glands.push([rr * Math.cos(th), rr * Math.sin(th), gk * (0.011 + 0.012 * hash(g, 3, sd + 20)), gk * (0.0015 + 0.003 * hash(g, 4, sd + 20))]);
      }
      // fissures that run across the tip toward the middle, and the duct openings between them (4 to 18 in life)
      const nF = 6 + Math.floor(3 * hash(7, sd, 1)), fis = [], ducts = [];
      for (let j = 0; j < nF; j++) fis.push([(j + 0.7 * (hash(j, sd, 40) - 0.5)) * TAU / nF, 0.0035 + 0.003 * hash(j, sd, 41), 0.5 + 0.5 * hash(j, sd, 42), TAU * hash(j, sd, 43)]);
      for (let j = 0; j < 9; j++) { const th = TAU * hash(j, sd, 44), rr = 0.5 * rtE * Math.sqrt(hash(j, sd, 45)); ducts.push([rr * Math.cos(th), rr * Math.sin(th)]); }
      const out = new Float32Array(nV * 3);
      for (let i = 0; i < nV * 3; i += 3) {
        const l = loc(i), r0 = Math.hypot(l[0], l[1]);
        if (r0 >= lim) { out[i] = bB[i]; out[i + 1] = bB[i + 1]; out[i + 2] = bB[i + 2]; continue; }
        const t = r0 / lim, res = (l[2] - quad(l[0], l[1])) * (P.male ? sstep(0.5, 0.95, t) : 1), // the male base shape has a dent of its own at the nipple; leave it out
           g = a0 + (1 - a0) * t * t * (3 - 2 * t); // gather toward the apex, slope-matched at the rim
        const pa = l[0] * g / sa, pb = l[1] * g / sb, r = Math.hypot(pa, pb) || 1e-9, th = Math.atan2(pb, pa), ca = pa / r, cb = pb / r;
        const p0 = prof(r, th), e = 0.004 * rp, p1 = prof(r + e, th), p2 = prof(Math.max(0, r - e), th);
        let tR = p1[0] - p2[0], tH = p1[1] - p2[1]; { const m = Math.hypot(tR, tH) || 1; tR /= m; tH /= m; }
        const nR = -tH, nH = tR, zone = p0[2], w = p0[3]; let R = p0[0], H = p0[1], dl = 0;
        if (tex > 0) {
          const X = R * ca, Y = R * cb;
          if (zone === 3 || zone === 2) { // the nipple itself: rounded papillae all over, fissures across the tip
            const c3 = cell3(X / 0.018 + 7 * sd, Y / 0.018, H / 0.018, sd + 5), dome = Math.max(0, 1 - Math.pow(c3[0] / 0.62, 2));
            const on = zone === 3 ? 1 : sstep(0, 0.3, w);
            dl += 0.0012 * tex * (dome - 0.45) * on;
            const q = R / rtE, fz = zone === 3 ? sstep(0.02, 0.3, q) : 0.55 * w * w * w;
            for (const f of fis) {
              const d = angd(th, f[0] + 0.3 * Math.sin(3 * q + f[3])); if (Math.abs(d) > 1.2) continue;
              const lat = Math.sin(Math.abs(d)) * R / f[1]; if (lat < 3) dl -= 0.003 * tex * f[2] * fz * Math.exp(-lat * lat);
            }
            if (zone === 3) {
              dl -= 0.0025 * tex * Math.exp(-Math.pow(q / 0.24, 2)); // the hollow in the middle
              for (const dq of ducts) { const d = Math.hypot(X - dq[0], Y - dq[1]) / 0.0045; if (d < 2.5) dl -= 0.0016 * tex * Math.exp(-d * d); }
            } else dl -= 0.0016 * tex * (vnoise(X / 0.03 + 3, Y / 0.03 + H / 0.007, sd + 8) - 0.5) * (1 - w); // soft rings near the base
          } else if (zone === 4) { dl += 0.0016 * tex * (fbm(X / 0.02, Y / 0.02, sd + 6) - 0.5);
          } else if (zone === 1) { // areola: faint puckers radiating from the nipple, pebbled skin, soft edge
            const fade = 1 - w * w, pk = Math.sin(th * 11 + 3 * wob(th, sd + 11));
            dl -= 0.0011 * tex * pk * pk * Math.pow(1 - w, 2.5);
            dl += 0.0014 * tex * (fbm(X / 0.02, Y / 0.02, sd + 12) - 0.5) * fade;
          }
        }
        for (const gl of glands) { if (zone !== 1) break; const d = Math.hypot(R * ca - gl[0], R * cb - gl[1]) / gl[2]; if (d < 1) { const c = Math.cos(d * Math.PI / 2); dl += gl[3] * c * c; } }
        R += dl * nR; H += dl * nH;
        const ov = zone === 0 ? 1 : zone === 1 ? w * w : 0; // the areola may be oval, the nipple stays round
        let fa = R * ca * (1 + (sa - 1) * ov), fb = R * cb * (1 + (sb - 1) * ov);
        if (zone === 0) { fa = l[0] * g; fb = l[1] * g; if (r0 < lim) { const un = (r * 1) ; fa = un * ca * sa; fb = un * cb * sb; } }
        if (k < 0) fb *= 1 + 0.62 * k * (1 - sstep(0.2 * rp, 1.25 * rp, r)); // an inverted nipple closes to a horizontal slit
        fb += 0.7 * (P.nippleTilt || 0) * Math.max(0, H - ha) * (zone === 2 || zone === 3 ? 1 : 0);
        const al = quad(fa, fb) + res + H;
        out[i] = ax + fa * t1x + fb * t2x + al * nx; out[i + 1] = ay + fb * t2y + al * ny; out[i + 2] = az + fa * t1z + fb * t2z + al * nz;
      }
      bB.set(out);
      const tipH = quad(0, 0) + ha + Math.max(0, hw + hc);
      return [ax + tipH * nx, ay + tipH * ny, az + tipH * nz];
    }
    // ---- navel: the same refined-disc technique. A pit with a soft funnel round it, a knot at the bottom (or standing
    // proud for an outie), and an upper lip that can roll down over the opening.
    function navel(pt, P) {
      const sB = pt.sB, bB = pt.bB, apexL = pt.apexL, ax = bB[apexL * 3], ay = bB[apexL * 3 + 1], az = bB[apexL * 3 + 2], Q = sB.quads, nV = sB.nOut;
      let nx = 0, ny = 0, nz = 0;
      for (let i = 0; i < Q.length; i += 4) {
        const a = Q[i] * 3, b = Q[i + 1] * 3, d = Q[i + 3] * 3, dd = Math.pow(bB[a] - ax, 2) + Math.pow(bB[a + 1] - ay, 2) + Math.pow(bB[a + 2] - az, 2);
        if (dd < 0.012 || dd > 0.07) continue; // the ring round the old dimple, not the dimple itself
        const ux = bB[b] - bB[a], uy = bB[b + 1] - bB[a + 1], uz = bB[b + 2] - bB[a + 2], vx = bB[d] - bB[a], vy = bB[d + 1] - bB[a + 1], vz = bB[d + 2] - bB[a + 2];
        nx += uy * vz - uz * vy; ny += uz * vx - ux * vz; nz += ux * vy - uy * vx;
      }
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      let t1x = nz, t1z = -nx; { const l = Math.hypot(t1x, t1z) || 1; t1x /= l; t1z /= l; }
      const t2x = ny * t1z, t2y = nz * t1x - nx * t1z, t2z = -ny * t1x;
      const loc = (i) => { const dx = bB[i] - ax, dy = bB[i + 1] - ay, dz = bB[i + 2] - az; return [dx * t1x + dz * t1z, dx * t2x + dy * t2y + dz * t2z, dx * nx + dy * ny + dz * nz]; };
      let lim = 1e9; for (const v of pt.bv) { const l = loc(v * 3), r = Math.hypot(l[0], l[1]); if (r < lim) lim = r; }
      lim *= 0.9;
      const R0 = Math.min(0.04 + 0.06 * P.navelSize, lim * 0.3), M = []; for (let i = 0; i < 6; i++) M.push(new Float64Array(7));
      for (let i = 0; i < nV * 3; i += 3) { // fit the belly surface from the ring outside the navel
        const l = loc(i), r = Math.hypot(l[0], l[1]); if (r > lim || r < R0 * 1.8) continue;
        const f = [l[0] * l[0], l[0] * l[1], l[1] * l[1], l[0], l[1], 1];
        for (let r2 = 0; r2 < 6; r2++) { for (let c = 0; c < 6; c++) M[r2][c] += f[r2] * f[c]; M[r2][6] += f[r2] * l[2]; }
      }
      for (let c = 0; c < 6; c++) {
        let pv = c; for (let r = c + 1; r < 6; r++) if (Math.abs(M[r][c]) > Math.abs(M[pv][c])) pv = r;
        const tmp = M[c]; M[c] = M[pv]; M[pv] = tmp; const d = M[c][c] || 1e-12;
        for (let r = 0; r < 6; r++) if (r !== c) { const k = M[r][c] / d; for (let j = c; j < 7; j++) M[r][j] -= k * M[c][j]; }
      }
      const qc = M.map((r, i) => r[6] / (r[i] || 1e-12)), quad = (a, b) => qc[0] * a * a + qc[1] * a * b + qc[2] * b * b + qc[3] * a + qc[4] * b + qc[5];
      const sh = P.navelShape || 0, sa = 0.88 + (sh > 0 ? 0.6 * sh : 0.28 * sh), sb = 1.2 - (sh > 0 ? 0.45 * sh : 0.4 * sh); // a little taller than wide by default
      const out = P.navelOut, D = Math.min((0.55 + 0.8 * P.navelDepth) * R0, 0.035 + 0.17 * P.navelDepth * (0.5 + P.weight)) * (1 - 0.8 * out), hood = P.navelHood * (1 - out), a0 = 0.25; // deeper with body fat, as measured
      const folds = []; for (let j = 0; j < 4; j++) folds.push([-Math.PI / 2 + (j - 1.5) * 0.9 + 0.5 * (hash(j, 60, 1) - 0.5), 0.5 + 0.5 * hash(j, 61, 1)]);
      const res = new Float32Array(nV * 3);
      for (let i = 0; i < nV * 3; i += 3) {
        const l = loc(i), r0 = Math.hypot(l[0], l[1]);
        if (r0 >= lim) { res[i] = bB[i]; res[i + 1] = bB[i + 1]; res[i + 2] = bB[i + 2]; continue; }
        const t = r0 / lim, g = a0 + (1 - a0) * t * t * (3 - 2 * t); let a = l[0] * g, b = l[1] * g;
        const bs = b + 0.18 * R0 * sb, u = Math.hypot(a / sa, bs / (sb * (1.08 - 0.2 * Math.tanh(bs / (0.5 * R0))))) / R0, th = Math.atan2(b, a), up = Math.max(0, Math.sin(th)); // steep above, a gentle ramp below
        const keep = sstep(0.9, 3.3, Math.hypot(l[0], l[1]) / R0); // the old coarse dimple is flattened away under the new one
        const edge = 1 - sstep(0.55, 0.98, t); // everything fades out before the rim of the refined disc
        let h = -D * Math.pow(1 - sstep(0, 1.3, u), 1.3) - 0.25 * D * (1 - sstep(0.4, 3.2, u)); // pit and funnel
        const knot = Math.exp(-(Math.pow(a / sa, 2) + Math.pow((b + 0.12 * R0) / sb, 2)) / Math.pow(0.42 * R0, 2)); // sits a little low
        h += knot * (0.28 * D + out * (0.9 * D + 0.05 + 0.05 * P.navelSize)) * (1 + 0.3 * (fbm(a / 0.035, b / 0.035, 31) - 0.5)); // the scar knot
        for (const f of folds) { const d = angd(th, f[0]); if (Math.abs(d) < 1.2) { const lat = Math.sin(Math.abs(d)) * Math.hypot(a, b) / 0.007; if (lat < 3) h -= 0.006 * f[1] * (1 - sstep(0.25, 1.2, u)) * sstep(0.05, 0.3, u) * Math.exp(-lat * lat); } } // a few soft folds running into the pit
        if (out > 0) h -= 0.012 * out * Math.exp(-Math.pow((u - 0.8) / 0.22, 2)); // groove round an outie
        if (hood > 0) { // the upper lip rolls down over the opening
          const w = hood * up * Math.exp(-Math.pow((u - 0.95) / 0.45, 2));
          b -= 0.75 * R0 * sb * w * edge; h += 0.3 * D * w;
        }
        h *= edge;
        const al = quad(a, b) + (l[2] - quad(l[0], l[1])) * keep + h;
        res[i] = ax + a * t1x + b * t2x + al * nx; res[i + 1] = ay + b * t2y + al * ny; res[i + 2] = az + a * t1z + b * t2z + al * nz;
      }
      bB.set(res);
    }
    const coarse = new Float32Array(model.nVerts * 3);
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const dir = (a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); return d.map((x) => x / l); };

    // ---- superficial veins: courses drawn on the front of the reference body and pinned to mesh vertices, so they ride
    // every morph and pose. Left side given; the right is mirrored with its own jitter. [x, y] in dm, then strength.
    const VEIN_PATHS = [
      [[[0.75, 4.75], [0.85, 4.3], [1.0, 3.95], [1.12, 3.68]], 1],        // down the upper chest to the areola
      [[[0.85, 4.3], [0.62, 4.02], [0.5, 3.72], [0.6, 3.46]], 0.8],       // its medial branch
      [[[1.78, 4.05], [1.58, 3.82], [1.4, 3.58]], 0.8],                   // from the armpit across the outer breast
      [[[0.22, 3.95], [0.36, 3.6], [0.56, 3.22], [0.8, 3.04]], 0.6],      // beside the breastbone, curling under
      [[[0.62, -0.35], [0.6, 0.1], [0.5, 0.6], [0.43, 1.0], [0.4, 1.3]], 0.9],  // superficial epigastric: groin toward the navel
      [[[0.6, 0.1], [0.9, 0.42], [1.14, 0.72], [1.24, 1.02]], 0.7],       // superficial circumflex iliac: out along the hip
      [[[0.75, -0.5], [0.7, -0.9], [0.72, -1.3]], 0.7],                   // great saphenous, top of the thigh
      [[[1.72, 4.6], [1.93, 4.28], [2.08, 3.98], [2.2, 3.7]], 0.9],       // cephalic, front of the upper arm
    ];
    let veinIdx = null, REF = null;
    let baseCrotch = 9; for (let i = 0; i < nB; i++) if (Math.abs(model.base[i * 3]) < 0.06 && model.base[i * 3 + 1] < baseCrotch) baseCrotch = model.base[i * 3 + 1];
    const wallV = []; for (let i = 0; i < nB; i++) if (!model.flag[i] && model.base[i * 3 + 2] > 0.2 && model.base[i * 3 + 1] > 1.5 && model.base[i * 3 + 1] < 4.5) wallV.push(i);
    // ---- swimwear: real cloth, not paint. The cut is drawn once on the reference body (dm; nipples at +-1.06, 3.36,
    // under-bust 2.9, crotch -0.92) so it rides every morph and pose; each build then lays it on the body as it stands:
    //   panels  the skin under the pattern, clipped at its outline, lifted by the cloth's thickness and pulled taut, so it
    //           spans hollows and tents over a nipple instead of following every bump. A closed shell: nothing shows through.
    //   strings centre lines traced round the body, pulled tight the same way, swept into tubes.
    //   flesh   gives way under a string: a groove with a slight swell beside it, deeper on a softer body.
    // kind 1 = micro, 2 = regular.
    const WEAR = {};
    function wearTopo(kind, noTop) {
      const ck = kind + (noTop ? 10 : 0); if (WEAR[ck]) return WEAR[ck];
      const big = kind === 2, r = REF.ref, rn = REF.refN, N = nAll;
      const cx = 1.06, cy = 3.36, ht = big ? 0.95 : 0.5, hb = big ? 0.52 : 0.32, wb = big ? 0.74 : 0.4, yu = 2.9, yt = cy - hb;
      const A = [cx - 0.14, cy + ht], B = [cx + wb, yt], C = [cx - wb, yt];
      const yc = -0.92, fTop = big ? 0.3 : -0.08, fW = big ? 1.0 : 0.5, bTop = big ? 0.55 : 0.5, bW = big ? 1.25 : 0.3, wBot = big ? 0.2 : 0.13, yHip = big ? 0.52 : 0.62;
      const edge = (x, y, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1]; return ((x - a[0]) * ey - (y - a[1]) * ex) / Math.hypot(ex, ey); };
      const strapX = (y) => y < 4.88 ? A[0] + (0.66 - A[0]) * (y - A[1]) / (4.88 - A[1]) : 0.66 + (0.5 - 0.66) * (y - 4.88) / (5.32 - 4.88);
      // per vertex: the panel pattern (signed distance), each string's level function with the region it lives in, and the distance to the nearest string
      const Pf = new Float32Array(N).fill(-1), S = new Float32Array(N).fill(9), NS = 6, F = [], R = [];
      for (let k = 0; k < NS; k++) { F.push(new Float32Array(N)); R.push(new Uint8Array(N)); }
      for (let i = 0; i < N; i++) {
        const sx = r[i * 3], x = Math.abs(sx), y = r[i * 3 + 1], z = r[i * 3 + 2], ny = rn[i * 3 + 1], nz = rn[i * 3 + 2];
        const lvl = Math.max(0.35, Math.sqrt(Math.max(0, 1 - ny * ny))); // a level line is closer, along the surface, where the surface lies flat
        const put = (k, f, d) => { F[k][i] = f; R[k][i] = 1; if (d < S[i]) S[i] = d; };
        if (!noTop && y > 2.3 && y < 6) {
          const front = z > 0.3 && (nz > -0.15 || (x - cx) * (x - cx) + (y - cy) * (y - cy) < 0.09); // a nipple's own wall can face backwards: it is still the front
          if (front && y < 4.6) Pf[i] = Math.min(edge(x, y, A, B), edge(x, y, B, C), edge(x, y, C, A));
          if (y < 3.7) { const d = y - (yu + (yt - yu) * sstep(0.35, 1.05, z)); put(0, d, Math.abs(d) / lvl); } // band round the chest: under the bust at the back and sides, up to the cups in front
          if (front && y > A[1] - 0.08 && y < 5.36 && x > 0.2) { const d = x - strapX(Math.min(y, 5.32)); put(sx > 0 ? 1 : 2, d, Math.abs(d)); }   // straps to the neck
          if (y > 5.0 && x < 0.9 && nz < 0.45) { const d = y - 5.32; put(3, d, Math.abs(d) / lvl); }                                             // tie behind the neck
        } else if (y < 1.1 && y > -1.04) {
          const front = z > 0.3, top = front ? fTop : bTop, wt = front ? fW : bW;
          const hw = wBot + (wt - wBot) * Math.min(1, Math.max(0, (y - yc) / (top - yc)));
          Pf[i] = Math.min(hw - x, (top - y) / lvl);
          if (x > wt * 0.86 && y > -0.5) { const d = y - (top + (yHip - top) * sstep(wt * 0.8, 1.45, x)); put(sx > 0 ? 4 : 5, d, Math.abs(d) / lvl); }     // strings to the hips
        }
      }
      // panels: the body's triangles clipped at the pattern's outline
      const key = (i, j) => i < j ? i * N + j : j * N + i;
      const clip = (() => {
        const ids = new Map(), ea = [], eb = [], et = [], T2 = [];
        const vid = (i, j, t) => { const k = key(i, j); let v = ids.get(k); if (v === undefined) { v = ea.length; ids.set(k, v); if (i < j) { ea.push(i); eb.push(j); et.push(t); } else { ea.push(j); eb.push(i); et.push(1 - t); } } return v; };
        const poly = [];
        for (let f = 0; f < tris.length; f += 3) {
          if (tmask[f / 3]) continue;
          const v = [tris[f], tris[f + 1], tris[f + 2]]; if (v[0] >= N || v[1] >= N || v[2] >= N) continue;
          const a = Pf[v[0]] > 0, b = Pf[v[1]] > 0, c = Pf[v[2]] > 0; if (!a && !b && !c) continue;
          poly.length = 0;
          for (let k = 0; k < 3; k++) { const p = v[k], q = v[(k + 1) % 3], pi = Pf[p] > 0, qi = Pf[q] > 0; if (pi) poly.push(vid(p, p, 0)); if (pi !== qi) poly.push(vid(p, q, Pf[p] / (Pf[p] - Pf[q]))); }
          for (let k = 1; k + 1 < poly.length; k++) if (poly[0] !== poly[k] && poly[k] !== poly[k + 1] && poly[0] !== poly[k + 1]) T2.push(poly[0], poly[k], poly[k + 1]);
        }
        const n = ea.length, cnt = new Map();
        for (let f = 0; f < T2.length; f += 3) for (let k = 0; k < 3; k++) { const a = T2[f + k], b = T2[f + (k + 1) % 3], kk = a < b ? a * n + b : b * n + a; cnt.set(kk, (cnt.get(kk) || 0) + 1); }
        const rim = [], onRim = new Uint8Array(n), nb = Array.from({ length: n }, () => []);
        for (let f = 0; f < T2.length; f += 3) for (let k = 0; k < 3; k++) { const a = T2[f + k], b = T2[f + (k + 1) % 3]; nb[a].push(b); nb[b].push(a); if (cnt.get(a < b ? a * n + b : b * n + a) === 1) { rim.push(a, b); onRim[a] = onRim[b] = 1; } }
        return { n, ea: Uint32Array.from(ea), eb: Uint32Array.from(eb), et: Float32Array.from(et), tris: Uint32Array.from(T2), rim: Uint32Array.from(rim), onRim, nb: nb.map((l) => Uint32Array.from(new Set(l))) };
      })();
      // strings: where each level function crosses zero, joined end to end into lines
      const chains = [];
      for (let k = 0; k < NS; k++) {
        const Fk = F[k], Rk = R[k], ids = new Map(), ea = [], eb = [], et = [], link = [];
        const vid = (i, j) => { const kk = key(i, j); let v = ids.get(kk); if (v === undefined) { v = ea.length; ids.set(kk, v); const a = Math.min(i, j), b = Math.max(i, j); ea.push(a); eb.push(b); et.push(Fk[a] / (Fk[a] - Fk[b])); link.push([]); } return v; };
        for (let f = 0; f < tris.length; f += 3) {
          if (tmask[f / 3]) continue;
          const v0 = tris[f], v1 = tris[f + 1], v2 = tris[f + 2]; if (v0 >= N || v1 >= N || v2 >= N || !Rk[v0] || !Rk[v1] || !Rk[v2]) continue;
          const s0 = Fk[v0] > 0, s1 = Fk[v1] > 0, s2 = Fk[v2] > 0; if (s0 === s1 && s1 === s2) continue;
          const c = []; if (s0 !== s1) c.push(vid(v0, v1)); if (s1 !== s2) c.push(vid(v1, v2)); if (s2 !== s0) c.push(vid(v2, v0));
          if (c.length === 2 && c[0] !== c[1]) { link[c[0]].push(c[1]); link[c[1]].push(c[0]); }
        }
        const used = new Uint8Array(ea.length);
        const walk = (start) => { const line = [start]; used[start] = 1; let cur = start; for (;;) { const nx = link[cur].find((q) => !used[q]); if (nx === undefined) break; used[nx] = 1; line.push(nx); cur = nx; } return line; };
        const lines = [];
        for (let v = 0; v < ea.length; v++) if (!used[v] && link[v].length === 1) lines.push([walk(v), false]);
        for (let v = 0; v < ea.length; v++) if (!used[v] && link[v].length === 2) { const l = walk(v); lines.push([l, link[l[l.length - 1]].includes(l[0]) && l.length > 2]); }
        for (const [line, closed] of lines) {
          // thin the line out to a point every 2 mm or so (on the reference body)
          const refAt = (v) => { const a = ea[v] * 3, b = eb[v] * 3, t = et[v]; return [r[a] + (r[b] - r[a]) * t, r[a + 1] + (r[b + 1] - r[a + 1]) * t, r[a + 2] + (r[b + 2] - r[a + 2]) * t]; };
          const keep = []; let last = null, len = 0;
          for (const v of line) { const q = refAt(v); if (last) { const d = Math.hypot(q[0] - last[0], q[1] - last[1], q[2] - last[2]); if (d < 0.02 && v !== line[line.length - 1]) continue; len += d; } keep.push(v); last = q; }
          if (keep.length < 6 || len < 0.25) continue;
          chains.push({ closed, ea: Uint32Array.from(keep, (v) => ea[v]), eb: Uint32Array.from(keep, (v) => eb[v]), et: Float32Array.from(keep, (v) => et[v]) });
        }
      }
      return (WEAR[ck] = { big, S, Pf, clip, chains });
    }
    function wearCarve(W, all, nrm, P, relief, baseN) { // flesh gives way under a taut string, and a nipple is pressed down by the cloth over it
      const dig = 0.01 + 0.03 * Math.min(1, Math.max(0, P.weight)), S = W.S, Pf = W.Pf, SQ = 0.4;
      if (relief) for (let i = 0; i < nAll; i++) {
        const k = SQ * sstep(0, 0.06, Pf[i]); if (!k) continue; const o = i * 3;
        for (let d = 0; d < 3; d++) { all[o + d] -= relief[o + d] * k; relief[o + d] *= 1 - k; }
      }
      for (let i = 0; i < nAll; i++) {
        const d = S[i]; if (d > 0.25) continue;
        const a = d / 0.04, b = (d - 0.095) / 0.04, h = dig * (-Math.exp(-a * a) + 0.28 * Math.exp(-b * b));
        all[i * 3] += nrm[i * 3] * h; all[i * 3 + 1] += nrm[i * 3 + 1] * h; all[i * 3 + 2] += nrm[i * 3 + 2] * h;
      }
    }
    function wearBuild(W, all, nrm, relief, baseN) {
      const pos = [], out = [];
      const at = (ea, eb, et, k, S3, N3) => { // a point on a body edge, with the body's normal there
        const a = ea[k] * 3, b = eb[k] * 3, t = et[k];
        S3[0] = all[a] + (all[b] - all[a]) * t; S3[1] = all[a + 1] + (all[b + 1] - all[a + 1]) * t; S3[2] = all[a + 2] + (all[b + 2] - all[a + 2]) * t;
        let nx = nrm[a] + (nrm[b] - nrm[a]) * t, ny = nrm[a + 1] + (nrm[b + 1] - nrm[a + 1]) * t, nz = nrm[a + 2] + (nrm[b + 2] - nrm[a + 2]) * t; const l = Math.hypot(nx, ny, nz) || 1;
        N3[0] = nx / l; N3[1] = ny / l; N3[2] = nz / l;
      };
      const s3 = [0, 0, 0], n3 = [0, 0, 0];
      { // panels. Each point stays on the line through its place on the skin; tension averages it toward its neighbours,
        // and the body underneath stops it from sinking below the cloth's own thickness.
        const c = W.clip, n = c.n, th = 0.012, sk = new Float32Array(n * 3), nn = new Float32Array(n * 3), x = new Float32Array(n * 3), y = new Float32Array(n * 3);
        const bump = new Float32Array(n), floorH = new Float32Array(n).fill(th);
        for (let k = 0; k < n; k++) { // sk: the smooth skin under this point; nn: its normal; bump: how far the real skin stands off it
          at(c.ea, c.eb, c.et, k, s3, n3);
          const a = c.ea[k] * 3, b = c.eb[k] * 3, t = c.et[k];
          let nx = baseN[a] + (baseN[b] - baseN[a]) * t, ny = baseN[a + 1] + (baseN[b + 1] - baseN[a + 1]) * t, nz = baseN[a + 2] + (baseN[b + 2] - baseN[a + 2]) * t; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
          const rx = relief ? relief[a] + (relief[b] - relief[a]) * t : 0, ry = relief ? relief[a + 1] + (relief[b + 1] - relief[a + 1]) * t : 0, rz = relief ? relief[a + 2] + (relief[b + 2] - relief[a + 2]) * t : 0;
          sk[k * 3] = s3[0] - rx; sk[k * 3 + 1] = s3[1] - ry; sk[k * 3 + 2] = s3[2] - rz; nn[k * 3] = nx; nn[k * 3 + 1] = ny; nn[k * 3 + 2] = nz;
          bump[k] = rx * nx + ry * ny + rz * nz;
        }
        // The cloth is a sheet with tension and some stiffness, lowered onto the body from outside. Each point travels along
        // the line through its place on the smooth skin and stops where the real skin (nipple, ridges, sideways bulges) is in the way.
        const hgt = new Float32Array(n), d2 = new Float32Array(n);
        { // 1. where each line meets the body: the highest real skin point within a millimetre of the line
          const RS2 = 0.014 * 0.014, G = 0.03, grid = new Map(), ob = [], key3 = (i, j, l) => ((i + 2048) * 4096 + (j + 2048)) * 4096 + (l + 2048); let far = 0;
          if (relief) for (let k = 0; k < n; k++) {
            const a = c.ea[k] * 3, b = c.eb[k] * 3, t = c.et[k], rx = relief[a] + (relief[b] - relief[a]) * t, ry = relief[a + 1] + (relief[b + 1] - relief[a + 1]) * t, rz = relief[a + 2] + (relief[b + 2] - relief[a + 2]) * t, r2 = rx * rx + ry * ry + rz * rz;
            if (r2 < 1e-6) continue; if (r2 > far) far = r2;
            const X = sk[k * 3] + rx, Y = sk[k * 3 + 1] + ry, Z = sk[k * 3 + 2] + rz, q = key3(Math.floor(X / G), Math.floor(Y / G), Math.floor(Z / G));
            let l = grid.get(q); if (!l) grid.set(q, l = []); l.push(ob.length); ob.push(X, Y, Z);
          }
          far = Math.sqrt(far) + G;
          const near = new Uint8Array(n); // only lines that pass close to some relief need the search
          if (ob.length) { const cg = new Set(); for (let o = 0; o < ob.length; o += 3) cg.add(key3(Math.floor(ob[o] / 0.3), Math.floor(ob[o + 1] / 0.3), Math.floor(ob[o + 2] / 0.3)));
            for (let k = 0; k < n; k++) { const i = Math.floor(sk[k * 3] / 0.3), j = Math.floor(sk[k * 3 + 1] / 0.3), l = Math.floor(sk[k * 3 + 2] / 0.3); out: for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let d = -1; d <= 1; d++) if (cg.has(key3(i + a, j + b, l + d))) { near[k] = 1; break out; } } }
          if (ob.length) for (let k = 0; k < n; k++) {
            if (!near[k]) continue;
            const px = sk[k * 3], py = sk[k * 3 + 1], pz = sk[k * 3 + 2], nx = nn[k * 3], ny = nn[k * 3 + 1], nz = nn[k * 3 + 2]; let e = 0;
            for (let hh = 0; hh < far; hh += G) { // walk out along the line through the cells it crosses
              const qx = px + nx * hh, qy = py + ny * hh, qz = pz + nz * hh, cx = Math.floor(qx / G), cy = Math.floor(qy / G), cz = Math.floor(qz / G);
              for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) {
                const L = grid.get(key3(cx + i, cy + j, cz + l)); if (!L) continue;
                for (let q = 0; q < L.length; q++) { const o = L[q], dx = ob[o] - px, dy = ob[o + 1] - py, dz = ob[o + 2] - pz, h = dx * nx + dy * ny + dz * nz; if (h > e && dx * dx + dy * dy + dz * dz - h * h < RS2) e = h; }
              }
            }
            floorH[k] = th + e;
          }
        }
        for (let k = 0; k < n; k++) { const nbk = c.nb[k], o = k * 3; let q = 0; for (let j = 0; j < nbk.length; j++) { const m = nbk[j] * 3, dx = sk[m] - sk[o], dy = sk[m + 1] - sk[o + 1], dz = sk[m + 2] - sk[o + 2]; q += dx * dx + dy * dy + dz * dz; } d2[k] = nbk.length ? q / nbk.length : 0; }
        { // 2. start above everything: stiffness limits how steeply the sheet can leave a point it rests on
          const SL = 0.7; hgt.set(floorH);
          for (let sw = 0; sw < 8; sw++) for (let u = 0; u < n; u++) {
            const k = sw & 1 ? n - 1 - u : u; if (c.onRim[k]) continue; const nbk = c.nb[k], o = k * 3; let h = hgt[k];
            for (let j = 0; j < nbk.length; j++) { const m = nbk[j], q = m * 3, dx = sk[q] - sk[o], dy = sk[q + 1] - sk[o + 1], dz = sk[q + 2] - sk[o + 2], v = hgt[m] - SL * Math.sqrt(dx * dx + dy * dy + dz * dz); if (v > h) h = v; }
            hgt[k] = h;
          }
        }
        { // 3. let it down: tension pulls each point toward its neighbours, the ties pull the sheet onto the body, the body stops it
          const PR = 2.5, OM = 1.5;
          for (let it = 0; it < 220; it++) for (let u = 0; u < n; u++) {
            const k = it & 1 ? n - 1 - u : u; if (c.onRim[k]) continue; const nbk = c.nb[k], L = nbk.length; if (!L) continue; const o = k * 3; let ax = 0, ay = 0, az = 0;
            for (let j = 0; j < L; j++) { const m = nbk[j], q = m * 3, h = hgt[m]; ax += sk[q] + nn[q] * h; ay += sk[q + 1] + nn[q + 1] * h; az += sk[q + 2] + nn[q + 2] * h; }
            const hm = (ax / L - sk[o]) * nn[o] + (ay / L - sk[o + 1]) * nn[o + 1] + (az / L - sk[o + 2]) * nn[o + 2] - PR * d2[k];
            const h = hgt[k] + OM * (hm - hgt[k]); hgt[k] = h < floorH[k] ? floorH[k] : h > 0.25 ? 0.25 : h;
          }
          for (let it = 0; it < 12; it++) for (let u = 0; u < n; u++) { // stiffness: no sharp inward crease where the sheet lands or bridges
            const k = it & 1 ? n - 1 - u : u; if (c.onRim[k]) continue; const nbk = c.nb[k], L = nbk.length; if (!L) continue; const o = k * 3; let ax = 0, ay = 0, az = 0;
            for (let j = 0; j < L; j++) { const m = nbk[j], q = m * 3, h = hgt[m]; ax += sk[q] + nn[q] * h; ay += sk[q + 1] + nn[q + 1] * h; az += sk[q + 2] + nn[q + 2] * h; }
            const hm = (ax / L - sk[o]) * nn[o] + (ay / L - sk[o + 1]) * nn[o + 1] + (az / L - sk[o + 2]) * nn[o + 2]; if (hm > hgt[k]) hgt[k] = Math.min(0.25, hm);
          }
        }
        for (let k = 0; k < n * 3; k++) x[k] = sk[k] + nn[k] * hgt[(k / 3) | 0];
        { // Poke-through check: any skin point still at or above the sheet is tucked just under it (the cloth compresses it).
          const G = 0.02, grid = new Map(), key3 = (i, j, l) => ((i + 2048) * 4096 + (j + 2048)) * 4096 + (l + 2048), GAP = 0.005;
          for (let k = 0; k < n; k++) if (floorH[k] > th + 1e-4 || hgt[k] > th + 1e-4) { const q = key3(Math.floor(x[k * 3] / G), Math.floor(x[k * 3 + 1] / G), Math.floor(x[k * 3 + 2] / G)); let l = grid.get(q); if (!l) grid.set(q, l = []); l.push(k); }
          if (relief && grid.size) for (let pass = 0; pass < 2; pass++) for (let k = 0; k < n; k++) {
            if (c.ea[k] !== c.eb[k] && c.et[k] !== 0) continue; const i = c.ea[k] * 3; if (relief[i] * relief[i] + relief[i + 1] * relief[i + 1] + relief[i + 2] * relief[i + 2] < 1e-6) continue;
            const X = all[i], Y = all[i + 1], Z = all[i + 2], cx = Math.floor(X / G), cy = Math.floor(Y / G), cz = Math.floor(Z / G); let best = 1e9, bj = -1;
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let d = -1; d <= 1; d++) { const L = grid.get(key3(cx + a, cy + b, cz + d)); if (!L) continue; for (let q = 0; q < L.length; q++) { const j = L[q] * 3, e = (x[j] - X) * (x[j] - X) + (x[j + 1] - Y) * (x[j + 1] - Y) + (x[j + 2] - Z) * (x[j + 2] - Z); if (e < best) { best = e; bj = j; } } }
            if (bj < 0) continue; const sgn = (X - x[bj]) * nn[bj] + (Y - x[bj + 1]) * nn[bj + 1] + (Z - x[bj + 2]) * nn[bj + 2] + GAP;
            if (sgn > 0) { all[i] -= nn[bj] * sgn; all[i + 1] -= nn[bj + 1] * sgn; all[i + 2] -= nn[bj + 2] * sgn; W.tucked = (W.tucked || 0) + 1; }
          }
        }
        for (let k = 0; k < n * 3; k++) pos.push(x[k]);                         // outer face
        for (let k = 0; k < n * 3; k++) pos.push(sk[k] - nn[k] * 0.03);         // inner face, just under the skin
        for (let f = 0; f < c.tris.length; f += 3) { out.push(c.tris[f], c.tris[f + 1], c.tris[f + 2]); out.push(c.tris[f] + n, c.tris[f + 2] + n, c.tris[f + 1] + n); }
        for (let e = 0; e < c.rim.length; e += 2) { const a = c.rim[e], b = c.rim[e + 1]; out.push(b, a, a + n, b, a + n, b + n); } // hem
      }
      for (const ch of W.chains) { // strings
        const n = ch.ea.length, rad = W.big ? 0.02 : 0.017, K = 6, sk = new Float32Array(n * 3), nn = new Float32Array(n * 3), x = new Float32Array(n * 3), y = new Float32Array(n * 3), lo = rad * 0.45;
        for (let k = 0; k < n; k++) { at(ch.ea, ch.eb, ch.et, k, s3, n3); for (let d = 0; d < 3; d++) { sk[k * 3 + d] = s3[d]; nn[k * 3 + d] = n3[d]; x[k * 3 + d] = s3[d] + n3[d] * lo; } }
        for (let it = 0; it < 120; it++) {
          for (let k = 0; k < n; k++) {
            const o = k * 3; if (!ch.closed && (k === 0 || k === n - 1)) { y[o] = x[o]; y[o + 1] = x[o + 1]; y[o + 2] = x[o + 2]; continue; }
            const a = ((k + n - 1) % n) * 3, b = ((k + 1) % n) * 3;
            const px = x[o] + 0.6 * ((x[a] + x[b]) / 2 - x[o]), py = x[o + 1] + 0.6 * ((x[a + 1] + x[b + 1]) / 2 - x[o + 1]), pz = x[o + 2] + 0.6 * ((x[a + 2] + x[b + 2]) / 2 - x[o + 2]);
            const h = Math.min(0.2, Math.max(lo, (px - sk[o]) * nn[o] + (py - sk[o + 1]) * nn[o + 1] + (pz - sk[o + 2]) * nn[o + 2]));
            y[o] = sk[o] + nn[o] * h; y[o + 1] = sk[o + 1] + nn[o + 1] * h; y[o + 2] = sk[o + 2] + nn[o + 2] * h;
          }
          x.set(y);
        }
        const base = pos.length / 3;
        for (let k = 0; k < n; k++) {
          const o = k * 3, a = (ch.closed ? (k + n - 1) % n : Math.max(0, k - 1)) * 3, b = (ch.closed ? (k + 1) % n : Math.min(n - 1, k + 1)) * 3;
          let tx = x[b] - x[a], ty = x[b + 1] - x[a + 1], tz = x[b + 2] - x[a + 2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
          const dn = nn[o] * tx + nn[o + 1] * ty + nn[o + 2] * tz; let ux = nn[o] - tx * dn, uy = nn[o + 1] - ty * dn, uz = nn[o + 2] - tz * dn; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
          const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
          for (let j = 0; j < K; j++) { const an = j / K * Math.PI * 2, cs = Math.cos(an) * rad, sn = Math.sin(an) * rad; pos.push(x[o] + ux * cs + vx * sn, x[o + 1] + uy * cs + vy * sn, x[o + 2] + uz * cs + vz * sn); }
        }
        const segs = ch.closed ? n : n - 1;
        for (let k = 0; k < segs; k++) for (let j = 0; j < K; j++) { const a = base + k * K + j, b = base + k * K + (j + 1) % K, c2 = base + ((k + 1) % n) * K + j, d = base + ((k + 1) % n) * K + (j + 1) % K; out.push(a, b, c2, b, d, c2); }
        if (!ch.closed) for (const [k, flip] of [[0, false], [n - 1, true]]) { // close the ends
          const cI = pos.length / 3; pos.push(x[k * 3], x[k * 3 + 1], x[k * 3 + 2]);
          for (let j = 0; j < K; j++) { const a = base + k * K + j, b = base + k * K + (j + 1) % K; if (flip) out.push(cI, a, b); else out.push(cI, b, a); }
        }
      }
      const P3 = Float32Array.from(pos), T3 = Uint32Array.from(out);
      let y0 = 1e9, y1 = -1e9; for (let i = 1; i < P3.length; i += 3) { if (P3[i] < y0) y0 = P3[i]; if (P3[i] > y1) y1 = P3[i]; }
      return { pos: P3, nrm: Float32Array.from(smoothNormals(P3, T3, P3.length / 3)), tris: T3, y0, y1 };
    }
    // ---- surface anatomy: bone edges, back and seat, muscle separation. Each is a height field drawn on the reference
    // body (dm, at slider 1) and stored per vertex, so it rides every morph and pose. Signs: + stands proud, - sinks.
    const FEAT = {};
    const DETAILS = (() => {
      const gs = (x, c, w) => { const t = (x - c) / w; return Math.exp(-t * t); };
      const win = (y, a, b, e) => sstep(a - e, a + e, y) * (1 - sstep(b - e, b + e, y));
      const dpl = (x, y, pts) => { let best = 1e9; for (let k = 0; k + 1 < pts.length; k++) { const ax = pts[k][0], ay = pts[k][1], bx = pts[k + 1][0] - ax, by = pts[k + 1][1] - ay; let t = ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by); t = t < 0 ? 0 : t > 1 ? 1 : t; const d = Math.hypot(x - ax - bx * t, y - ay - by * t); if (d < best) best = d; } return best; };
      const CLAV = [[0.16, 4.9], [0.6, 4.88], [1.1, 4.97], [1.62, 5.04]], ARCH = [[0, 2.95], [0.42, 2.62], [0.82, 2.28], [1.12, 1.98]];
      const VL = [[1.02, 0.52], [0.62, 0.02], [0.27, -0.42]], SMED = [[0.52, 4.5], [0.6, 3.5], [0.74, 3.36]], SLAT = [[0.74, 3.36], [1.36, 4.25]], SSP = [[0.58, 4.42], [1.5, 4.72]];
      const PEC = [[0.1, 3.1], [0.5, 2.98], [1.0, 2.95], [1.45, 3.1], [1.75, 3.5]];
      const lean = (P) => Math.min(1.4, Math.max(0.25, 1.5 - 1.6 * P.weight)), mus = (P) => (0.4 + 1.2 * P.muscle) * Math.min(1.3, Math.max(0.2, 1.45 - 1.6 * P.weight));
      return [
        { key: 'collar', k: lean, f: (x, y, z, nx, ny, nz) => { const F = sstep(-0.15, 0.3, nz); if (!F || y < 4.4) return 0; const d = dpl(x, y, CLAV);
          return F * (0.048 * gs(d, 0, 0.08) - 0.022 * gs(dpl(x, y - 0.17, CLAV), 0, 0.1) * sstep(0.25, 0.6, x) - 0.012 * gs(dpl(x, y + 0.17, CLAV), 0, 0.1) - 0.03 * gs(Math.hypot(x, y - 4.98), 0, 0.13)); } },
        { key: 'ribs', k: lean, f: (x, y, z, nx, ny, nz) => { if (y < 1.6 || y > 4.9) return 0; const F = sstep(0, 0.4, nz), phi = Math.atan2(x, z - 0.45), u = y + 0.32 * Math.cos(phi);
          const offBreast = sstep(0.62, 0.95, Math.hypot(x - 1.06, y - 3.42)), lat = sstep(0.45, 1.0, phi) * (1 - sstep(2.2, 2.7, phi));
          let h = F * (0.015 * gs(dpl(x, y, ARCH), 0, 0.14) - 0.02 * gs(dpl(x * 1.15, y + 0.24, ARCH), 0, 0.2) * win(y, 1.9, 2.9, 0.15)); // costal arch and the hollow under it
          h += 0.013 * Math.cos(6.2832 * u / 0.27) * lat * win(y, 2.0, 3.3, 0.18) * offBreast;                                   // ribs round the side
          h += F * 0.008 * Math.cos(6.2832 * (y - 0.12 * x) / 0.3) * gs(x, 0.38, 0.3) * win(y, 3.75, 4.7, 0.15) * offBreast;     // upper ribs by the breastbone
          return h; } },
        { key: 'hipBone', k: lean, f: (x, y, z, nx, ny, nz) => { if (y < -0.3 || y > 1.6) return 0; const F = sstep(0, 0.4, nz), phi = Math.atan2(x, z - 0.4), yc = 0.55 + 0.5 * sstep(0.7, 1.7, phi);
          return F * (0.024 * gs(Math.hypot(x - 1.0, (y - 0.55) * 0.7), 0, 0.19) - 0.018 * gs(Math.hypot(x - 0.7, y - 0.3), 0, 0.25)) + 0.022 * gs(y, yc, 0.09) * win(phi, 0.85, 2.3, 0.2); } },
        { key: 'spineGroove', k: () => 1, f: (x, y, z, nx, ny, nz) => { const B = sstep(0.1, 0.5, -nz); if (!B) return 0; return -B * 0.024 * gs(x, 0, 0.15) * win(y, 0.65, 4.75, 0.2) * (0.55 + 0.6 * gs(y, 1.5, 0.9)); } },
        { key: 'scapula', k: lean, f: (x, y, z, nx, ny, nz) => { const B = sstep(0.05, 0.45, -nz); if (!B || y < 3 || y > 5) return 0;
          return B * (0.018 * gs(dpl(x, y, SMED), 0, 0.14) + 0.01 * gs(dpl(x, y, SLAT), 0, 0.15) + 0.014 * gs(dpl(x, y, SSP), 0, 0.13) - 0.008 * gs(x, 0.26, 0.18) * win(y, 3.5, 4.5, 0.25)); } },
        { key: 'dimples', k: () => 1, f: (x, y, z, nx, ny, nz) => nz < 0 ? -0.032 * gs(Math.hypot(x - 0.45, y - 0.72), 0, 0.085) : 0 },
        { key: 'glutealFold', k: () => 1, f: (x, y, z, nx, ny, nz) => { if (z > 0.25 || y > -0.3) return 0; const yf = -1.0 + 0.14 * sstep(0.5, 1.3, x), m = sstep(0.1, 0.25, x) * (1 - sstep(0.95, 1.4, x)) * sstep(0.25, -0.05, z);
          return m * (-0.04 * gs(y, yf, 0.065) + 0.02 * gs(y, yf + 0.22, 0.15)); } },
        { key: 'abs', k: mus, f: (x, y, z, nx, ny, nz) => { const F = sstep(0.2, 0.6, nz); if (!F || x > 0.95 || y < 0.3 || y > 3.1) return 0; const xl = 0.6 + 0.06 * (y - 1.5), ins = 1 - sstep(xl - 0.12, xl, x);
          let h = -0.02 * gs(x, 0, 0.05) * win(y, 1.75, 2.9, 0.1) - 0.008 * gs(x, 0, 0.05) * win(y, 0.5, 1.35, 0.1);                  // linea alba
          for (const yi of [1.6, 2.04, 2.46]) h -= 0.013 * gs(y + 0.05 * Math.cos(x * 5), yi, 0.05) * ins * (yi < 1.7 ? sstep(0.12, 0.3, x) : 1);                         // tendinous intersections
          h -= 0.014 * gs(x, xl, 0.065) * win(y, 0.7, 2.75, 0.15);                                                                 // linea semilunaris
          h += 0.012 * gs(x, 0.3, 0.2) * win(y, 0.8, 2.85, 0.15);
          return F * h; } },
        { key: 'vline', k: mus, f: (x, y, z, nx, ny, nz) => { const F = sstep(0.1, 0.5, nz); if (!F || y > 1.2 || y < -0.7) return 0; return F * (-0.024 * gs(dpl(x, y, VL), 0, 0.075) + 0.013 * gs(dpl(x - 0.16, y - 0.2, VL), 0, 0.16)); } },
        { key: 'serratus', k: mus, f: (x, y, z, nx, ny, nz) => { if (y < 2 || y > 3.5 || x < 0.8) return 0; let h = 0; for (let k = 0; k < 4; k++) h += gs(Math.hypot((x - 1.08 - 0.035 * k) * 0.8, y - 2.28 - 0.29 * k), 0, 0.105); return 0.015 * h * sstep(0.25, 0.65, Math.abs(nx)) * sstep(-0.2, 0.2, nz); } },
        { key: 'pecLine', k: mus, f: (x, y, z, nx, ny, nz) => { const F = sstep(0.05, 0.45, nz); if (!F || y < 2.5 || y > 4.8) return 0; // the lower edge of the chest muscle, the plate above it, and the furrow down the breastbone
          const d = dpl(x, y, PEC), above = sstep(-0.05, 0.25, y - (2.97 + 0.12 * Math.abs(x - 0.9))), offNip = sstep(0.3, 0.42, Math.hypot(x - 1.02, y - 3.38)); // the fine nipple surface is left alone
          return F * offNip * (-0.022 * gs(d, 0, 0.07) * sstep(0.08, 0.3, x) + 0.012 * gs(dpl(x, y - 0.3, PEC), 0, 0.24) * above - 0.016 * gs(x, 0, 0.07) * win(y, 3.0, 4.55, 0.15)); } },
        { key: 'backMuscle', k: mus, f: (x, y, z, nx, ny, nz) => { const B = sstep(0.1, 0.5, -nz); if (!B) return 0; return B * (0.022 * gs(x, 0.27, 0.14) * win(y, 0.75, 2.7, 0.3) + 0.012 * gs(x, 0.5, 0.25) * win(y, 4.3, 4.95, 0.2)); } },
      ];
    })();
    function makeVeins(ref) {
      const out = [];
      for (const mir of [1, -1]) VEIN_PATHS.forEach((vp, pi) => {
        const seed = pi * 2 + (mir > 0 ? 0 : 1), W = vp[0].map((w, k) => [mir * (w[0] + 0.07 * (hash(seed, k, 71) - 0.5)), w[1] + 0.07 * (hash(seed, k, 72) - 0.5)]);
        const idx = [];
        for (let k = 0; k + 1 < W.length; k++) {
          const len = Math.hypot(W[k + 1][0] - W[k][0], W[k + 1][1] - W[k][1]), ns = Math.max(2, Math.round(len / 0.09));
          for (let j = k ? 1 : 0; j <= ns; j++) {
            const t = j / ns, y = W[k][1] + (W[k + 1][1] - W[k][1]) * t, x = W[k][0] + (W[k + 1][0] - W[k][0]) * t + 0.055 * Math.sin(y * 6.3 + seed * 1.7) + 0.035 * Math.sin(y * 14.1 + seed * 4.3); // veins meander
            let zm = -1e9; for (let i = 0; i < n; i++) { const dx = ref[i * 3] - x, dy = ref[i * 3 + 1] - y; if (dx * dx + dy * dy < 0.0225 && ref[i * 3 + 2] > zm) zm = ref[i * 3 + 2]; }
            let best = -1, bd = 1e9; for (let i = 0; i < n; i++) { if (ref[i * 3 + 2] < zm - 0.3) continue; const dx = ref[i * 3] - x, dy = ref[i * 3 + 1] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
            if (best >= 0 && best !== idx[idx.length - 1]) idx.push(best);
          }
        }
        if (idx.length > 2) out.push({ idx, s: vp[1] * (0.8 + 0.4 * hash(seed, 5, 74)) });
      });
      return out;
    }
    // world-space segments of the veins on the current body: [ax, ay, az, sa, bx, by, bz, sb] each
    function veinSegs(amt) {
      const segs = [];
      for (const v of veinIdx) {
        let pts = v.idx.map((i) => [all[i * 3], all[i * 3 + 1], all[i * 3 + 2]]);
        for (let it = 0; it < 2; it++) pts = pts.map((q, k) => k === 0 || k === pts.length - 1 ? q : [0, 1, 2].map((c) => (pts[k - 1][c] + 2 * q[c] + pts[k + 1][c]) / 4));
        const step = Math.max(1, Math.round(pts.length / 8)), keep = []; for (let k = 0; k < pts.length - 1; k += step) keep.push(k); keep.push(pts.length - 1);
        const st = (k) => v.s * amt * Math.min(1, 3.2 * Math.sin(Math.PI * Math.min(1, Math.max(0, k / (pts.length - 1))))); // fades in and out at the ends
        for (let k = 0; k + 1 < keep.length && segs.length < 128 * 8; k++) { const a = pts[keep[k]], b = pts[keep[k + 1]]; segs.push(a[0], a[1], a[2], st(keep[k]), b[0], b[1], b[2], st(keep[k + 1])); }
      }
      return new Float32Array(segs);
    }
    const VEIN_H = 0.004; // dm: the most a vein lifts the skin, and only on a lean body
    function veinHeight(S, x, y, z) {
      let h = 0;
      for (let i = 0; i < S.length; i += 8) {
        const ax = S[i], ay = S[i + 1], az = S[i + 2], bx = S[i + 4] - ax, by = S[i + 5] - ay, bz = S[i + 6] - az, px = x - ax, py = y - ay, pz = z - az;
        const l2 = bx * bx + by * by + bz * bz || 1e-9; let t = (px * bx + py * by + pz * bz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 0.0081) continue;
        const s = S[i + 3] + (S[i + 7] - S[i + 3]) * t, sg = 0.018 + 0.012 * s, v = s * Math.exp(-d2 / (sg * sg)); if (v > h) h = v;
      }
      return h;
    }

    function build(P, opts) {
      opts = opts || {};
      if (!opts.free) P = natural(P);
      P = Object.assign({}, P, opts.male ? maleOver() : femaleOver());
      if (P.penisLength > 0) P.penisLength *= 0.22; // the source shape's full range runs far past life size
      const wantDetail = !opts._ref && DETAILS.some((d) => P[d.key] > 0);
      if (!REF && !opts._ref && (P.veins > 0 || wantDetail || opts.wear)) REF = build(Object.assign(defaults(), Object.fromEntries(DETAILS.map((d) => [d.key, 0]))), { _ref: true, free: true });
      if (!veinIdx && !opts._ref && P.veins > 0) veinIdx = makeVeins(REF.ref);
      morph(model, targetWeights(P), coarse);
      const rest = {}; for (const name in model.joints) rest[name] = joint(model, coarse, name);
      const pose = makePose(P, rest), posed = pose ? Object.assign({}, rest, pose.joints) : rest;
      // breasts: droop, direction, left/right difference, and the pull of gravity when the rib cage tilts
      const chest = []; let navelAt = null;
      if (apex[0] >= 0 && apex[1] >= 0) {
        const g = pose ? pose.gravity : [0, -1, 0], soft = (0.25 + 0.6 * (1 - P.firmness)) * (0.12 + 0.5 * P.cup);
        const gd = [g[0] * soft, (g[1] + 1) * soft, g[2] * soft];
        for (let sd = 0; sd < 2; sd++) {
          let cx = 0, cy = 0, cz = 0, cw = 0;
          for (let i = 0; i < nB; i++) if (side[i] === sd && wB[i] > 0) { const w = wB[i]; cx += coarse[i * 3] * w; cy += coarse[i * 3 + 1] * w; cz += coarse[i * 3 + 2] * w; cw += w; }
          cx /= cw; cy /= cw; cz /= cw;
          const A = [coarse[apex[sd] * 3], coarse[apex[sd] * 3 + 1], coarse[apex[sd] * 3 + 2]], r = Math.hypot(A[0] - cx, A[1] - cy, A[2] - cz), sg = sd ? -1 : 1;
          const root = [cx, cy, cz - 0.45 * r], top = [cx, cy + 0.9 * r, cz - 0.5 * r];
          const F = dir(root, A), sh2 = P.breastProj || P.breastBase || P.breastUpper || P.breastLower || P.breastCone;
          const any = P.breastSag || P.breastSplay || P.breastAsym || P.breastAsymH || sh2 || gd[0] || gd[1] || gd[2];
          if (any) for (let i = 0; i < nB; i++) {
            const w = wB[i]; if (side[i] !== sd || w <= 0) continue;
            let p = [coarse[i * 3], coarse[i * 3 + 1], coarse[i * 3 + 2]];
            if (sh2) { // reshape in the breast's own frame: along its axis F and radially around it
              const d0 = [p[0] - root[0], p[1] - root[1], p[2] - root[2]]; let al = d0[0] * F[0] + d0[1] * F[1] + d0[2] * F[2];
              let rd = [d0[0] - al * F[0], d0[1] - al * F[1], d0[2] - al * F[2]]; const rho = Math.hypot(rd[0], rd[1], rd[2]), t = Math.min(1, rho / (1.15 * r)), up = rd[1] / (rho || 1);
              let ks = 1 + 0.4 * P.breastProj * w, kr = 1;
              if (P.breastBase) kr *= 1 + P.breastBase * w * (P.breastBase < 0 ? 0.3 * (1 - sstep(0.2, 1.3, al / r)) : 0.22); // narrow: pinch near the chest wall
              let add = 0;
              if (P.breastUpper) add += 0.3 * r * P.breastUpper * w * Math.max(0, up) * t * (1 - t) * 4 * 0.6;
              if (P.breastLower) add += 0.3 * r * P.breastLower * w * Math.max(0, -up) * t * (1 - t) * 4 * 0.6;
              if (P.breastCone) add -= 0.38 * r * P.breastCone * w * (t - t * t) * 2;
              al = al * ks + add;
              const dropY = P.breastLower > 0 ? -0.12 * r * P.breastLower * w * Math.max(0, -up) : 0;
              p = [root[0] + al * F[0] + rd[0] * kr, root[1] + al * F[1] + rd[1] * kr + dropY, root[2] + al * F[2] + rd[2] * kr];
            }
            if (P.breastAsymH) p[1] += sg * 0.18 * P.breastAsymH * w;
            if (P.breastAsym) { const k = 1 + sg * 0.2 * P.breastAsym * w; p = [root[0] + (p[0] - root[0]) * k, root[1] + (p[1] - root[1]) * k, root[2] + (p[2] - root[2]) * k]; }
            if (P.breastSplay) p = xf(about(rotM(0, sg * P.breastSplay * 20 * DEG * w, 0), root), p);
            if (P.breastSag) p = xf(about(rotM(P.breastSag * 24 * DEG * w, 0, 0), top), p);
            const wg = Math.pow(w, 1.3);
            coarse[i * 3] = p[0] + gd[0] * wg; coarse[i * 3 + 1] = p[1] + gd[1] * wg; coarse[i * 3 + 2] = p[2] + gd[2] * wg;
          }
        }
      }
      // slack flesh: a lower belly that hangs, folds across the belly and back, flanks that spill over, a dropped seat.
      // All amplitudes are kept to what a real body shows; they grow a little with body fat.
      if (P.bellySag || P.bellyRoll || P.loveHandle || P.backRoll || P.buttSag) {
        const lg = (rest['l-upper-leg'][1] + rest['r-upper-leg'][1]) / 2, s2 = rest['spine-2'], H = s2[1] - lg, zc = s2[2] + 0.17 * H, fat = 0.55 + 0.6 * P.weight;
        const gs = (x, c, w) => Math.exp(-Math.pow((x - c) / w, 2));
        for (let i = 0; i < nB; i++) {
          const y = coarse[i * 3 + 1], t = (y - lg) / H; if (t < -0.5 || t > 1.5) continue;
          const rx = coarse[i * 3], rz = coarse[i * 3 + 2] - zc, r = Math.hypot(rx, rz) || 1, cf = rz / r, sx = Math.abs(rx) / r;
          if (Math.abs(rx) > 0.62 * H && t > 1.05) continue; // not the arms
          const front = sstep(-0.1, 0.6, cf), back = sstep(0.1, 0.7, -cf), wide = sstep(-0.45, 0.3, cf), flank = sstep(0.35, 0.9, sx) * (0.55 + 0.45 * back);
          let dr = 0, dy = 0, dz = 0;
          if (P.bellySag) { const w = gs(t, 0.3, 0.33) * front; dy -= 0.115 * H * P.bellySag * fat * w; dz += 0.05 * H * P.bellySag * fat * w; dr -= 0.028 * H * P.bellySag * gs(t, -0.04, 0.09) * front; }
          if (P.bellyRoll) { const a = P.bellyRoll * fat * H; dr += a * (-0.045 * gs(t, 0.56, 0.075) * wide + 0.03 * (gs(t, 0.73, 0.11) + gs(t, 0.4, 0.12)) * wide - 0.026 * gs(t, 0.97, 0.07) * front); }
          if (P.loveHandle) { dr += H * P.loveHandle * (0.07 * fat * gs(t, 0.62, 0.13) - 0.024 * gs(t, 0.88, 0.075)) * flank; dy -= 0.03 * H * P.loveHandle * gs(t, 0.62, 0.16) * flank; }
          if (P.backRoll) { const a = P.backRoll * fat * H * back * (0.3 + 0.7 * sstep(0.1, 0.6, sx)); dr += a * (-0.028 * gs(t, 1.22, 0.07) + 0.03 * gs(t, 1.08, 0.09) - 0.022 * gs(t, 0.94, 0.07) + 0.018 * gs(t, 0.82, 0.08)); }
          if (P.buttSag) { dy -= 0.085 * H * P.buttSag * back * gs(t, 0.05, 0.25); dr += H * P.buttSag * back * (-0.028 * gs(t, 0.36, 0.15) + 0.02 * gs(t, -0.14, 0.12)); }
          coarse[i * 3] += dr * rx / r; coarse[i * 3 + 1] += dy; coarse[i * 3 + 2] += dr * rz / r + dz;
        }
      }
      // contact: flesh does not pass through flesh. Thighs and breasts flatten against each other at the midline, and
      // a breast that has dropped rests on the chest wall beneath it instead of sinking in.
      {
        const gap = 0.012; let hits = 0;
        for (let i = 0; i < nB; i++) {
          if (wB[i] > 0.05) { const sg = side[i] ? -1 : 1; if (coarse[i * 3] * sg < gap) { coarse[i * 3] = sg * gap; hits++; } }
        }
        if (apex[0] >= 0) {
          morph(model, targetWeights(Object.assign({}, P, { cup: 0, firmness: 1, breastTrans: 0, breastVol: 0 })), refBuf);
          for (let i = 0; i < nB; i++) {
            if (wB[i] < 0.02) continue;
            const drop = sstep(0.03, 0.16, refBuf[i * 3 + 1] - coarse[i * 3 + 1]); if (!drop) continue;
            const x = coarse[i * 3], y = coarse[i * 3 + 1]; let sw = 0, sz = 0;
            for (const j of wallV) { const dx = refBuf[j * 3] - x, dy = refBuf[j * 3 + 1] - y, d2 = dx * dx + dy * dy; if (d2 > 0.09) continue; const w = Math.exp(-d2 / 0.0144); sw += w; sz += w * refBuf[j * 3 + 2]; }
            if (sw < 1e-4) continue;
            const zt = sz / sw + 0.02; if (coarse[i * 3 + 2] < zt) { coarse[i * 3 + 2] += (zt - coarse[i * 3 + 2]) * drop; hits++; }
          }
        }
        if (opts.debug) console.log('contact hits', hits);
      }
      if (pose) for (let i = 0; i < model.nBody; i++) {
        const q = pose.vert([coarse[i * 3], coarse[i * 3 + 1], coarse[i * 3 + 2]], model.flag[i]);
        coarse[i * 3] = q[0]; coarse[i * 3 + 1] = q[1]; coarse[i * 3 + 2] = q[2];
      }
      { // thighs press flat against each other on the plane between the hips
        const L = posed['l-upper-leg'], R = posed['r-upper-leg'], C = [(L[0] + R[0]) / 2, 0, (L[2] + R[2]) / 2]; let nx = L[0] - R[0], nz = L[2] - R[2]; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
        let hits = 0;
        for (let i = 0; i < nB; i++) {
          const bx = model.base[i * 3]; if (Math.abs(bx) < 0.03 || model.base[i * 3 + 1] > baseCrotch - 0.03) continue;
          const sg = bx > 0 ? 1 : -1, d = ((coarse[i * 3] - C[0]) * nx + (coarse[i * 3 + 2] - C[2]) * nz) * sg;
          if (d < 0.012) { coarse[i * 3] += nx * sg * (0.012 - d); coarse[i * 3 + 2] += nz * sg * (0.012 - d); hits++; }
        }
        if (opts.debug) console.log('thigh hits', hits);
      }
      let cur = coarse;
      for (const s of subs) cur = s.compute(cur, s.buf);
      all.set(cur.subarray(0, n * 3));
      for (const pt of patches) {
        for (let k = 0; k < pt.nL; k++) { const g = pt.l2g[k] * 3; pt.bIn[k * 3] = all[g]; pt.bIn[k * 3 + 1] = all[g + 1]; pt.bIn[k * 3 + 2] = all[g + 2]; }
        { let c = pt.bIn; pt.chain.forEach((sd2, k) => { c = sd2.compute(c, pt.bufs[k]); }); pt.bB = c; }
        if (opts.wear) pt.pre = pt.bB.slice();
        if (pt.sd === 2) navelAt = (navel(pt, P), [pt.bB[pt.apexL * 3], pt.bB[pt.apexL * 3 + 1], pt.bB[pt.apexL * 3 + 2]]); else chest.push(detail(pt, P));
        for (let k = 0; k < pt.nLin; k++) { const g = pt.l2g[k] * 3; all[g] = pt.bB[k * 3]; all[g + 1] = pt.bB[k * 3 + 1]; all[g + 2] = pt.bB[k * 3 + 2]; }
        all.set(pt.bB.subarray(pt.nL * 3), pt.base * 3);
      }
      for (let i = 0; i < cents.length; i += 5) for (let k = 0; k < 3; k++) all[cents[i] * 3 + k] = (all[cents[i + 1] * 3 + k] + all[cents[i + 2] * 3 + k] + all[cents[i + 3] * 3 + k] + all[cents[i + 4] * 3 + k]) / 4;
      let relief = null; // how far fine relief (nipple, navel) stands off the smooth skin, per vertex: [dx, dy, dz]
      if (opts.wear) {
        relief = new Float32Array(nAll * 3);
        for (const pt of patches) {
          for (let k = 0; k < pt.nLin; k++) { const g = pt.l2g[k] * 3; for (let d = 0; d < 3; d++) relief[g + d] = pt.bB[k * 3 + d] - pt.pre[k * 3 + d]; }
          for (let k = pt.nL; k * 3 < pt.bB.length; k++) { const g = (pt.base + k - pt.nL) * 3; for (let d = 0; d < 3; d++) relief[g + d] = pt.bB[k * 3 + d] - pt.pre[k * 3 + d]; }
        }
      }
      const veins = P.veins > 0 && veinIdx ? veinSegs(P.veins * (0.55 + 0.9 * (1 - P.weight)) * (0.8 + 0.4 * P.muscle)) : null; // lean bodies show them more
      const veinLift = VEIN_H * (1 - sstep(0.2, 0.55, P.weight)) * (0.5 + P.muscle); // under fat a vein shows as colour only
      if (!chest.length && apex[0] >= 0) for (const a of apex) chest.push([all[a * 3], all[a * 3 + 1], all[a * 3 + 2]]);
      let meas = null;
      if (opts.measure && apex[0] >= 0) { // tape measurements (dm) on the unposed body: convex outline of level slices, arms left out
        const girth = (y, noBreast) => {
          const pts = [];
          for (let i = 0; i < tris.length; i += 3) {
            if (tmask[i / 3]) continue;
            for (let k = 0; k < 3; k++) {
              const a = tris[i + k] * 3, b = tris[i + (k + 1) % 3] * 3, ya = all[a + 1], yb = all[b + 1];
              if (noBreast && ((a / 3 < n ? wSub[a / 3] : 1) > 0.25 || (b / 3 < n ? wSub[b / 3] : 1) > 0.25)) continue;
              if ((ya < y) !== (yb < y)) { const t = (y - ya) / (yb - ya); pts.push([all[a] + (all[b] - all[a]) * t, all[a + 2] + (all[b + 2] - all[a + 2]) * t]); }
            }
          }
          if (pts.length < 3) return 0;
          pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
          const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = [];
          for (const pass of [pts, pts.slice().reverse()]) { const st = h.length; for (const q of pass) { while (h.length - st >= 2 && cr(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); }
          let L = 0; for (let i = 0; i < h.length; i++) { const q = h[(i + 1) % h.length]; L += Math.hypot(q[0] - h[i][0], q[1] - h[i][1]); }
          return L;
        };
        const scan = (y0, y1, n, max) => { let best = max ? 0 : 1e9, by = y0; for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n, g = girth(y); if (g > 0 && (max ? g > best : g < best)) { best = g; by = y; } } return [best, by]; };
        let crotchY = 9; for (let i = 0; i < nB; i++) if (Math.abs(coarse[i * 3]) < 0.06 && coarse[i * 3 + 1] < crotchY) crotchY = coarse[i * 3 + 1];
        const nipY = (all[apex[0] * 3 + 1] + all[apex[1] * 3 + 1]) / 2, legY = (rest['l-upper-leg'][1] + rest['r-upper-leg'][1]) / 2;
        // the fold under the breast sits on the rib cage: find it from the same body with the smallest, firmest breast
        morph(model, targetWeights(Object.assign({}, P, { cup: 0, firmness: 1, breastTrans: 0, breastVol: 0 })), refBuf);
        const foldY = (refBuf[apex[0] * 3 + 1] + refBuf[apex[1] * 3 + 1]) / 2 - 0.55;
        const bust = scan(nipY - 0.25, nipY + 0.25, 10, true), under = [girth(foldY, true), foldY];
        const waist = scan(legY + 0.7, under[1] - 0.15, 24, false), hip = scan(crotchY + 0.35, Math.min(waist[1] - 0.3, legY + 0.9), 18, true);
        meas = { bust: bust[0], under: under[0], waist: waist[0], hip: hip[0], y: { bust: bust[1], under: under[1], waist: waist[1], hip: hip[1] } };
      }
      let nrm = smoothNormals(all, tris, nAll);
      if (opts._ref) return { ref: all.slice(0, nAll * 3), refN: Float32Array.from(nrm) };
      if (wantDetail) {
        const acc = new Float32Array(nAll); let any = false;
        for (const d of DETAILS) {
          const a = P[d.key] * d.k(P); if (!(a > 0)) continue;
          let F = FEAT[d.key];
          if (!F) { F = FEAT[d.key] = new Float32Array(nAll); const r = REF.ref, rn = REF.refN; for (let i = 0; i < nAll; i++) F[i] = d.f(Math.abs(r[i * 3]), r[i * 3 + 1], r[i * 3 + 2], rn[i * 3], rn[i * 3 + 1], rn[i * 3 + 2]); }
          for (let i = 0; i < nAll; i++) acc[i] += a * F[i]; any = true;
        }
        if (any) for (let i = 0; i < nAll; i++) { const h = acc[i]; if (h) { all[i * 3] += nrm[i * 3] * h; all[i * 3 + 1] += nrm[i * 3 + 1] * h; all[i * 3 + 2] += nrm[i * 3 + 2] * h; } }
        if (any) nrm = smoothNormals(all, tris, nAll);
      }
      if (veins && veinLift > 0) for (let i = 0; i < nAll * 3; i += 3) { const h = veinHeight(veins, all[i], all[i + 1], all[i + 2]); if (h > 0) { all[i] += nrm[i] * h * veinLift; all[i + 1] += nrm[i + 1] * h * veinLift; all[i + 2] += nrm[i + 2] * h * veinLift; } }
      let wearMesh = null;
      if (opts.wear && REF) { const W = wearTopo(opts.wear === 2 ? 2 : 1, !!opts.male); let baseN = nrm; // normals of the skin without its fine relief: the cloth is laid over that smooth surface
        if (relief) { const sm = Float32Array.from(all.subarray(0, nAll * 3)); for (let i = 0; i < nAll * 3; i++) sm[i] -= relief[i]; baseN = smoothNormals(sm, tris, nAll); }
        wearCarve(W, all, nrm, P, relief, baseN); nrm = smoothNormals(all, tris, nAll); W.tucked = 0; wearMesh = wearBuild(W, all, nrm, relief, baseN); if (W.tucked) nrm = smoothNormals(all, tris, nAll); wearMesh.tucked = W.tucked; }
      const mesh = { pos: Array.from(all), nrm: Array.from(nrm), tris: Array.from(tris), mask: Array.from(tmask) };
      const J = (name) => posed[name];
      const planes = [];
      for (const [side, bit] of [['l', 1], ['r', 2]]) {
        const a = J(side + '-shoulder'), b = J(side + '-elbow');
        planes.push({ p: lerp(a, b, P.cutArm), n: dir(a, b), bit });
      }
      const nk = J('neck'), hd = J('head');
      planes.push({ p: lerp(nk, hd, opts.head ? 0.5 : P.cutNeck), n: dir(nk, hd) });
      const tl = lerp(J('l-upper-leg'), J('l-knee'), P.cutThigh), tr = lerp(J('r-upper-leg'), J('r-knee'), P.cutThigh);
      let ty = Math.max(tl[1], tr[1]);
      for (const k of ['l', 'r']) { // a tilted thigh lifts the rim of the cropped mesh: keep the cut above it
        const h = J(k + '-upper-leg'), kn = J(k + '-knee'), len = Math.hypot(kn[0] - h[0], kn[1] - h[1], kn[2] - h[2]);
        ty = Math.max(ty, h[1] + (kn[1] - h[1]) * 0.75 + 1.15 * Math.hypot(kn[0] - h[0], kn[2] - h[2]) / len + 0.1);
      }
      planes.push({ p: [0, ty, 0], n: [0, -1, 0] });
      for (const pl of planes) clipPlane(mesh, pl);
      if (GEN && opts.male && opts.gen !== false && !opts.wear) addGenital(mesh, coarse, pose);
      let veil = null;
      if (opts.head === 1) { // the cloth needs to know what it falls on
        const frame = headFrame(nk, hd);
        veil = { frame, nk, hd, hf: depthMaps(mesh.pos, mesh.tris, [frame.c[0], frame.c[1] - 2.2 * frame.L, frame.c[2]], 4.6 * frame.L, nk[1] - 5 * frame.L) };
      }
      if (opts.head) addHead(mesh, opts.head === 3 ? 3 : 2, nk, hd);
      if (opts.plinth) {
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let i = 0; i < mesh.pos.length; i += 3) if (mesh.pos[i + 1] < ty + 0.02) {
          x0 = Math.min(x0, mesh.pos[i]); x1 = Math.max(x1, mesh.pos[i]); z0 = Math.min(z0, mesh.pos[i + 2]); z1 = Math.max(z1, mesh.pos[i + 2]);
        }
        const mg = 0.25, h = 0.55;
        addBox(mesh, [x0 - mg, ty - h, z0 - mg], [x1 + mg, ty + 0.02, z1 + mg]);
      }
      // drop vertices that no surviving triangle uses
      const T = mesh.tris, map = new Int32Array(mesh.pos.length / 3).fill(-1), pos = [], nr = [], ot = new Uint32Array(T.length);
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      for (let i = 0; i < T.length; i++) {
        const v = T[i]; let m = map[v];
        if (m < 0) {
          m = map[v] = pos.length / 3;
          for (let k = 0; k < 3; k++) { const x = mesh.pos[v * 3 + k]; pos.push(x); nr.push(mesh.nrm[v * 3 + k]); if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
        }
        ot[i] = m;
      }
      return { meas, wear: wearMesh, pos: new Float32Array(pos), nrm: new Float32Array(nr), tris: ot, lo, hi, y0: lo[1], y1: hi[1], floorY: ty, veil, veins, veinH: veins ? veinLift : 0,
        navel: navelAt,
        nips: chest.length === 2 ? chest : null,
        chest: chest.length === 2 ? [(chest[0][0] + chest[1][0]) / 2, (chest[0][1] + chest[1][1]) / 2, (chest[0][2] + chest[1][2]) / 2] : null };
    }
    return { build };
  }

  // ---------------------------------------------------------------- STL (binary, mm, Z up)
  function toSTL(mesh, heightMm) {
    const { pos, tris } = mesh, nT = tris.length / 3, k = heightMm / (mesh.y1 - mesh.y0);
    const buf = new ArrayBuffer(84 + nT * 50), dv = new DataView(buf);
    dv.setUint32(80, nT, true);
    const P = (i) => [pos[i * 3] * k, -pos[i * 3 + 2] * k, (pos[i * 3 + 1] - mesh.y0) * k]; // y-up -> z-up
    for (let t = 0, o = 84; t < nT; t++, o += 50) {
      const a = P(tris[t * 3]), b = P(tris[t * 3 + 1]), c = P(tris[t * 3 + 2]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1;
      n = n.map((x) => x / l);
      [n, a, b, c].forEach((p, j) => { for (let q = 0; q < 3; q++) dv.setFloat32(o + j * 12 + q * 4, p[q], true); });
    }
    return buf;
  }

  // ---------------------------------------------------------------- share codec
  function encode(P) {
    const parts = [];
    for (const p of PARAMS) if (Math.abs(P[p.key] - p.def) > 1e-4) parts.push(p.key + '=' + (+P[p.key].toFixed(3)));
    return parts.join('&');
  }
  function decode(str) {
    const P = defaults();
    for (const kv of (str || '').split('&')) {
      const [k, v] = kv.split('='); const p = PARAMS.find((x) => x.key === k); const f = parseFloat(v);
      if (p && isFinite(f)) P[k] = Math.min(p.max, Math.max(p.min, f));
    }
    return P;
  }

  // Keep stacked sliders inside what a real body can be: the fat-adding sliders share one budget, which shrinks as
  // overall body fat rises, and the body-type blends may not add up to more than one whole type.
  const FATTY = ['waist', 'belly', 'hips', 'buttocks', 'thighFat', 'armFat', 'underbust'];
  function natural(P) {
    const Q = Object.assign({}, P);
    Q.belly = Math.min(Q.belly || 0, 0.55);
    let load = Math.max(0, -(Q.stomachTone || 0)) * 0.7; for (const k of FATTY) load += Math.max(0, Q[k] || 0);
    const budget = 1.7 - 1.8 * Math.max(0, Q.weight - 0.5);
    if (load > budget) { const k = budget / load; for (const key of FATTY) if (Q[key] > 0) Q[key] *= k; if (Q.stomachTone < 0) Q.stomachTone *= k; }
    let types = 0; for (const p of PARAMS) if (p.key[0] === 's' && p.kind === 'uni' && p.t && /^s[A-Z]/.test(p.key)) types += Q[p.key] || 0;
    if (types > 1) for (const p of PARAMS) if (p.kind === 'uni' && p.t && /^s[A-Z]/.test(p.key)) Q[p.key] /= types;
    const soft = 0.75 + 0.5 * Math.min(1, Math.max(0, (Q.weight - 0.2) / 0.6)); // slack flesh needs some flesh
    for (const key of ['bellySag', 'bellyRoll', 'loveHandle', 'backRoll']) Q[key] = Math.min(1, (Q[key] || 0)) * Math.min(1, soft);
    return Q;
  }
  // JIS bra sizing from the bust/underbust difference (A = 10 cm, 2.5 cm a step) and the band rounded to 5 cm
  // The male body stands 1.088 times as tall as the female one in the model's own units, so its reference height is 177 cm.
  const REF_HEIGHT_M = 177;
  function sizes(meas, heightCm, male) {
    const ref = male ? REF_HEIGHT_M : REF_HEIGHT, k = (heightCm || ref) / ref * 10, B = meas.bust * k, U = meas.under * k, W = meas.waist * k, H = meas.hip * k;
    const i = Math.round((B - U - 10) / 2.5), L = 'ABCDEFGHIJKLMNO';
    return { bust: B, under: U, waist: W, hip: H, diff: B - U, cup: i < -1 ? 'AAA' : i === -1 ? 'AA' : i < L.length ? L[i] : L[L.length - 1] + '+', band: Math.round(U / 5) * 5 };
  }
  const REF_HEIGHT = 163; // cm: nominal standing height of the base figure
  const api = { natural, sizes, REF_HEIGHT, REF_HEIGHT_M, MALE_KEYS, createCloth, headFrame, mergeMeshes, POSE_KEYS, GROUPS, PARAMS, FEMALE_KEYS, defaults, loadData, targetWeights, morph, buildSubdiv, clipPlane, createBuilder, toSTL, encode, decode };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Torso = api;
})(typeof self !== 'undefined' ? self : this);
