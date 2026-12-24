/* Venus Torso — viewer + UI (WebGL2, no dependencies). */
(function () {
  'use strict';
  const T = window.Torso;
  const $ = (s) => document.querySelector(s);

  // ------------------------------------------------------------ tiny matrix lib (column-major)
  const M = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
    ortho(r, n, f) { const o = new Float32Array(16); o[0] = 1 / r; o[5] = 1 / r; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); o[15] = 1; return o; },
    look(e, c, u) {
      const z = norm([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), x = norm(cross(u, z)), y = cross(z, x);
      return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]);
    },
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // ------------------------------------------------------------ shaders
  const VS = `#version 300 es
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm;
  uniform mat4 uVP, uLVP; out vec3 vPos, vNrm; out vec4 vL;
  void main(){ vPos=aPos; vNrm=aNrm; vL=uLVP*vec4(aPos,1.); gl_Position=uVP*vec4(aPos,1.); }`;
  const COMMON = `#version 300 es
  precision highp float; precision highp sampler2DShadow; precision highp sampler3D;
  uniform vec2 uRes; uniform float uDuo;
  const vec3 PAPER=vec3(.925,.933,.929), INK=vec3(.106,.071,.851);
  vec3 bg(vec2 fc){ return PAPER; }
  uniform sampler2DShadow uShadow; uniform vec3 uLight;
  float shadow(vec4 L, vec3 N){
    vec3 p=L.xyz/L.w*.5+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return 1.;
    float bias=.0012+.004*(1.-clamp(dot(N,uLight),0.,1.)); float s=0.; float t=1.6/2048.;
    for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++) s+=texture(uShadow, vec3(p.xy+vec2(i,j)*t, p.z-bias));
    return s/25.; }
  vec3 tone(vec3 c){ c*=.9; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.), vec3(1./2.2));
    if(uDuo<.5) return c;
    // one ink on paper: tone becomes ink density, with a fine screen in the mid-tones like a print
    float l=dot(c,vec3(.299,.587,.114)); vec2 q=mat2(.7071,-.7071,.7071,.7071)*gl_FragCoord.xy*1.05;
    l+=.05*sin(q.x)*sin(q.y)*(1.-abs(2.*l-1.));
    float t=smoothstep(.1,.97,l); return mix(INK, PAPER, t*t*(.4+.6*t)); }`;
  const FS = COMMON + `
  in vec3 vPos, vNrm; in vec4 vL; out vec4 o; uniform float uWear; uniform vec3 uCloth;
  uniform vec3 uEye, uFill, uRim, uC1, uC2, uSss; uniform int uPat; uniform float uVein, uScale, uMetal, uRough, uGloss;
  uniform int uVN; uniform vec4 uVA[128], uVB[128]; uniform float uVH, uSkin;
  // value noise read from a 64^3 lattice texture: the smoothed fraction makes the hardware filter do the same blend as eight hashed corners
  uniform sampler3D uNoise;
  float ns(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return texture(uNoise, (i+f+.5)*(1./64.)).r; }
  float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*ns(p); p=p*2.03+7.1; a*=.5; } return s; }
  // studio environment seen in reflections: dark floor, grey room, three soft boxes
  vec3 env(vec3 d, float r){ float e=mix(90.,3.,r);
    vec3 c=mix(vec3(.03,.028,.025), vec3(.3,.31,.34), smoothstep(-.5,.9,d.y));
    c+=vec3(1.,.95,.88)*mix(3.2,1.1,r)*pow(max(dot(d,uLight),0.),e);
    c+=vec3(.6,.72,.95)*mix(1.2,.5,r)*pow(max(dot(d,uFill),0.),e*.5);
    c+=vec3(.9,.95,1.)*mix(1.6,.6,r)*pow(max(dot(d,uRim),0.),e*.7); return c; }
  void main(){
    vec3 N=normalize(vNrm), V=normalize(uEye-vPos), Lk=uLight, p=vPos*uScale;
    float vc=0.;
    if(uVN>0){ // veins lie under the skin: mostly a blurred colour seen through it, with only a faint swelling
      float vh=0.;
      for(int i=0;i<uVN;i++){ vec3 a=uVA[i].xyz, ba=uVB[i].xyz-a, pa=vPos-a; float t=clamp(dot(pa,ba)/max(dot(ba,ba),1e-9),0.,1.);
        vec3 d=pa-ba*t; float d2=dot(d,d); if(d2>.02) continue; float s=mix(uVA[i].w,uVB[i].w,t), sg=.018+.012*s;
        vh=max(vh, s*exp(-d2/(sg*sg))); vc=max(vc, s*exp(-d2/(sg*sg*3.2))); }
      vec3 dpx=dFdx(vPos), dpy=dFdy(vPos), r1=cross(dpy,N), r2=cross(N,dpx); float det=dot(dpx,r1);
      if(abs(det)>1e-12) N=normalize(N-uVH*(dFdx(vh)*r1+dFdy(vh)*r2)/det);
      vc*=.75+.5*ns(vPos*9.); // depth under the skin varies along the course
    }

    vec3 alb=uC1; float metal=uMetal, rough=uRough, gloss=uGloss;
    if(uPat==0){ // veined marble
      float f=fbm(p*1.3), w=fbm(p*.55+f*2.2), w2=fbm(p*.9+11.+f*1.6);
      float v=smoothstep(.47,.5,w)*smoothstep(.53,.5,w)+.6*smoothstep(.485,.5,w2)*smoothstep(.515,.5,w2);
      alb=mix(uC1*(.92+.14*f), uC2, clamp(v*uVein,0.,1.));
    } else if(uPat==1){ // speckled granite
      float n=ns(p*70.), n2=ns(p*42.+3.), n3=ns(p*95.+9.);
      alb=mix(uC1,uC2,smoothstep(.5,.62,n)); alb=mix(alb, vec3(.07), smoothstep(.7,.78,n2)*.85); alb=mix(alb, vec3(.9), smoothstep(.8,.86,n3)*.5);
    } else if(uPat==2){ // wood: rings around a tilted axis plus fine grain
      vec3 q=p+vec3(.9,0.,.35*p.y); float r=length(q.xz)+.22*fbm(p*vec3(1.2,.25,1.2));
      float g=fract(r*4.2), ring=smoothstep(0.,.75,g)*(1.-smoothstep(.85,1.,g));
      float gr=ns(vec3(p.x*46.,p.y*2.2,p.z*46.));
      alb=mix(uC1,uC2,ring*.75)*(.86+.22*gr); rough+=.1*ring;
    } else if(uPat==3){ // patina: verdigris gathers in hollows and on up-facing surfaces
      float m=smoothstep(.42,.62, fbm(p*2.4)*.8+fbm(p*9.)*.25+.12*N.y);
      alb=mix(uC1, uC2*(.8+.4*fbm(p*14.)), m*uVein); metal*=1.-m*uVein; rough=mix(rough,.95,m*uVein); gloss*=1.-m*uVein;
    } else if(uPat==4){ alb=uC1*(.95+.1*fbm(p*7.)); } // plain
    else { // layered stone: soft horizontal bands and grain
      float bnd=fbm(vec3(p.x*.5, p.y*3.2+fbm(p*.9)*1.6, p.z*.5));
      alb=mix(uC1,uC2,smoothstep(.36,.64,bnd)*uVein)*(.93+.14*ns(p*60.));
    }
    if(vc>0.) alb*=mix(vec3(1.), mix(vec3(.9,.94,.98), vec3(.6,.8,.86), uSkin), clamp(vc*(.25+.55*uSkin),0.,1.)*(1.-uMetal)); // blue-green through skin, a faint shadow in stone, nothing in metal
    if(uWear>.5){ alb=uCloth*(.92+.16*ns(vPos*700.)); rough=.9; gloss*=.15; metal=0.; vc=0.; } // swimwear: matte cloth of one colour
    float sh=shadow(vL,N), nl=dot(N,Lk), nv=clamp(dot(N,V),0.,1.), fr=pow(1.-nv,5.);
    vec3 Rf=reflect(-V,N);
    // dielectric part
    vec3 c=alb*vec3(1.,.96,.9)*1.02*clamp(nl,0.,1.)*sh;
    c+=alb*uSss*clamp((nl+.55)/1.55,0.,1.)*(1.-clamp(nl,0.,1.)*sh);            // light bleeding through the terminator
    c+=alb*vec3(.62,.72,.9)*.2*clamp((dot(N,uFill)+.3)/1.3,0.,1.);
    c+=alb*mix(vec3(.16,.14,.12), vec3(.36,.37,.4), N.y*.5+.5)*.26;
    c+=vec3(.95,.97,1.)*pow(1.-nv,3.)*clamp(dot(N,uRim)+.2,0.,1.)*.4*(.3+.7*min(1.,gloss*2.));
    vec3 H=normalize(Lk+V); c+=vec3(1.,.97,.92)*pow(clamp(dot(N,H),0.,1.),mix(160.,18.,rough))*gloss*sh*clamp(nl*4.,0.,1.);
    c+=env(Rf,rough)*(.04+.5*fr)*gloss*mix(.55,1.,sh);
    // metallic part
    vec3 F=alb+(1.-alb)*fr;
    vec3 m=env(Rf,rough)*F*mix(.5,1.,sh)+alb*.05;
    vec3 fin=mix(c,m,metal); if(uDuo>.5) fin*=mix(.3,1.,smoothstep(.02,.5,nv)); // a drawn edge where the form turns away
    o=vec4(tone(fin),1.);
  }`;
  const FLOOR_FS = COMMON + `
  in vec3 vPos, vNrm; in vec4 vL; uniform vec3 uCenter; out vec4 o;
  void main(){ float r=length(vPos.xz-uCenter.xz); float sh=shadow(vL,vec3(0,1,0));
    float a=(1.-sh)*.5*clamp(uLight.y,0.,1.)+.3*exp(-r*r*.45); a*=1.-smoothstep(3.5,10.,r);       // cast shadow and contact shade on paper
    o=vec4(mix(PAPER, uDuo>.5?INK:vec3(.3,.3,.32), a*.5),1.); }`;
  const BG_VS = `#version 300 es
  void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.-1.,.9999,1.); }`;
  const BG_FS = COMMON + `out vec4 o; void main(){ o=vec4(bg(gl_FragCoord.xy),1.); }`;
  const DEPTH_VS = `#version 300 es
  layout(location=0) in vec3 aPos; uniform mat4 uLVP; void main(){ gl_Position=uLVP*vec4(aPos,1.); }`;
  const DEPTH_FS = `#version 300 es
  precision highp float; void main(){}`;

  // ------------------------------------------------------------ GL setup
  const canvas = $('#view');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) { $('#msg').textContent = 'このブラウザはWebGL2に対応していません。'; return; }
  function prog(vs, fs) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  const pMain = prog(VS, FS), pFloor = prog(VS, FLOOR_FS), pBg = prog(BG_VS, BG_FS), pDepth = prog(DEPTH_VS, DEPTH_FS);
  const SM = 2048;
  const noiseTex = gl.createTexture();
  { const N = 64, d = new Uint16Array(N * N * N); let r = 0x9e3779b9; // fixed seed: the stone looks the same on every visit
    for (let i = 0; i < d.length; i++) { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; d[i] = (r >>> 0) & 0xffff; }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, noiseTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const f16 = new Uint16Array(d.length), tmp = new Float32Array(1), ti = new Uint32Array(tmp.buffer);
    for (let i = 0; i < d.length; i++) { // values in 0..1 as half floats, so the blend between lattice points has no visible steps
      tmp[0] = d[i] / 65535; const x = ti[0], e = ((x >> 23) & 0xff) - 127 + 15, m = (x >> 13) & 0x3ff; f16[i] = e <= 0 ? 0 : (e << 10) | m; }
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R16F, N, N, N, 0, gl.RED, gl.HALF_FLOAT, f16);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0); }
  const shadowTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SM, SM, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const shadowFbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  function makeVao() {
    const vao = gl.createVertexArray(), pb = gl.createBuffer(), nb = gl.createBuffer(), ib = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bindVertexArray(null);
    return { vao, pb, nb, ib, count: 0,
      set(pos, nrm, idx) {
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, nrm, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.DYNAMIC_DRAW);
        gl.bindVertexArray(null); this.count = idx.length;
      } };
  }
  const body = makeVao(), floor = makeVao(), veil = makeVao(), wearVao = makeVao();
  let cloth = null, clothAwake = false, veilIdx = false, gpuCtx = null, veilDirty = false;

  // ------------------------------------------------------------ state
  // [name, pattern, base colour, second colour, vein amount, pattern scale, metal, roughness, gloss, light bleed]
  const MATS = [
    ['大理石', [
      ['カッラーラ(白)', 0, [.8, .785, .75], [.56, .57, .61], .3, 1, 0, .35, .55, [.16, .13, .105]],
      ['ネロ(黒に金脈)', 0, [.035, .035, .04], [.85, .66, .3], .8, 1.3, 0, .12, 1.3, [0, 0, 0]],
      ['ヴェルデ(緑)', 0, [.04, .15, .1], [.6, .74, .64], .5, 1.3, 0, .15, 1.1, [.01, .05, .03]],
      ['ロッソ(赤)', 0, [.3, .065, .05], [.82, .74, .68], .45, 1.3, 0, .18, 1, [.1, .02, .01]],
      ['ローズ(桃)', 0, [.84, .62, .58], [.96, .9, .88], .7, 1.2, 0, .3, .6, [.2, .09, .07]],
    ]],
    ['石', [
      ['アラバスター', 5, [.88, .8, .66], [.78, .6, .4], .45, .8, 0, .3, .5, [.42, .26, .12]],
      ['翡翠', 5, [.2, .52, .36], [.5, .78, .58], .7, 1.1, 0, .14, 1.1, [.1, .3, .16]],
      ['花崗岩', 1, [.58, .56, .55], [.72, .58, .52], 0, 1, 0, .5, .35, [0, 0, 0]],
      ['砂岩', 5, [.74, .6, .42], [.56, .4, .26], .8, 1.4, 0, .95, .03, [.05, .03, .01]],
      ['黒曜石', 4, [.012, .012, .016], [0, 0, 0], 0, 1, 0, .04, 2.2, [0, 0, 0]],
    ]],
    ['金属', [
      ['ブロンズ', 4, [.42, .26, .12], [0, 0, 0], 0, 1, 1, .32, 1, [0, 0, 0]],
      ['緑青ブロンズ', 3, [.3, .19, .09], [.28, .62, .52], 1, 1, 1, .4, 1, [0, 0, 0]],
      ['金', 4, [1, .72, .3], [0, 0, 0], 0, 1, 1, .2, 1, [0, 0, 0]],
      ['銀', 4, [.9, .9, .92], [0, 0, 0], 0, 1, 1, .16, 1, [0, 0, 0]],
      ['黒鉄', 4, [.2, .2, .22], [0, 0, 0], 0, 3, 1, .55, 1, [0, 0, 0]],
    ]],
    ['土・木', [
      ['テラコッタ', 4, [.74, .42, .29], [0, 0, 0], 0, 1.3, 0, .9, .05, [.2, .08, .04]],
      ['石膏', 4, [.86, .85, .82], [0, 0, 0], 0, 2, 0, 1, 0, [.08, .07, .06]],
      ['ウォルナット', 2, [.42, .25, .13], [.17, .09, .045], 0, 1, 0, .45, .4, [.04, .02, .01]],
      ['メープル', 2, [.82, .66, .44], [.62, .44, .25], 0, 1.2, 0, .5, .35, [.1, .06, .03]],
      ['印刷プレビュー', 4, [.62, .62, .62], [0, 0, 0], 0, 1, 0, 1, 0, [0, 0, 0]],
    ]],
    ['肌', [ // kept last so older share codes keep their material numbers
      ['肌(明るい)', 4, [.86, .66, .56], [0, 0, 0], 0, 1, 0, .52, .32, [.5, .16, .1], 1],
      ['肌(小麦)', 4, [.72, .5, .37], [0, 0, 0], 0, 1, 0, .5, .34, [.42, .13, .07], 1],
      ['肌(褐色)', 4, [.4, .25, .17], [0, 0, 0], 0, 1, 0, .46, .4, [.2, .06, .03], .7],
    ]],
  ];
  const MAT_LIST = [].concat(...MATS.map((g) => g[1]));
  const LITE = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600; // phones and tablets get a lighter mesh
  // plaster is the starting material; a share code always names its material, and an old code without one means Carrara (0)
  const MAT_DEFAULT = Math.max(0, MAT_LIST.findIndex((m) => m[0] === '石膏'));
  const state = { male: 0, gen: 1, wear: 0, wearCol: 0, P: T.defaults(), plinth: true, mat: MAT_DEFAULT, head: 1, fine: LITE ? 2 : 3, natural: true, duo: false, height: T.REF_HEIGHT, meas: null, focus: false, yaw: 0.45, pitch: 0.08, dist: 0, mesh: null, center: [0, 0, 0], radius: 5 };
  let MODEL = null;
  let builders = null, dirtyGeo = 0, dirtyDraw = true, settleTimer = 0;
  const rig = (v, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return norm([v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]); };

  // The fine mesh is built in a worker when one is available; the page shows the quick preview meanwhile.
  let worker = null, workerReady = false, buildSeq = 0, inFlight = 0, wantFinal = false, fineBuilder = null;
  const buildOpts = () => ({ plinth: state.plinth, head: state.head, free: !state.natural, wear: state.wear, male: state.male, gen: !!state.gen });
  const CLOTH = [[.012, .006, .69], [.018, .018, .024], [.86, .86, .84]]; // ink blue, black, white
  const fine = () => fineBuilder || (fineBuilder = T.createBuilder(MODEL, 2, state.fine));
  function startWorker(meta, buf) {
    try {
      worker = new Worker('worker.js');
      worker.onerror = () => { worker = null; workerReady = false; inFlight = 0; if (wantFinal) { wantFinal = false; dirtyGeo = 2; } };
      worker.onmessage = (e) => {
        if (e.data.type === 'ready') { workerReady = true; if (wantFinal) sendFinal(); return; }
        if (e.data.type !== 'mesh') return;
        const fresh = e.data.id === buildSeq; inFlight = 0;
        const m = e.data.m; if (m.veil) m.veil.frame = T.headFrame(m.veil.nk, m.veil.hd);
        if (wantFinal) sendFinal(); else if (fresh && !dirtyGeo) apply(m, 1);
      };
      worker.postMessage({ type: 'init', meta, buf, fine: state.fine });
    } catch (e) { worker = null; }
  }
  function sendFinal() {
    if (!workerReady || inFlight) { wantFinal = true; return; }
    wantFinal = false; inFlight = ++buildSeq;
    worker.postMessage({ type: 'build', id: inFlight, P: Object.assign({}, state.P), opts: buildOpts() });
  }
  let previewKey = '';
  function rebuild(level) {
    if (level === 1 && worker) { // preview now (unless it already shows these values), fine mesh when the worker returns it
      const key = JSON.stringify([state.P, buildOpts()]);
      if (key !== previewKey || !state.mesh) apply(builders[0].build(state.P, buildOpts()), 0);
      previewKey = key; sendFinal(); return;
    }
    if (level === 0) previewKey = JSON.stringify([state.P, buildOpts()]);
    apply((level ? fine() : builders[0]).build(state.P, buildOpts()), level);
  }
  function apply(m, level) {
    state.mesh = m;
    body.set(m.pos, m.nrm, m.tris);
    if (m.wear) wearVao.set(m.wear.pos, m.wear.nrm, m.wear.tris); else wearVao.count = 0;
    const c = [(m.lo[0] + m.hi[0]) / 2, (m.lo[1] + m.hi[1]) / 2, (m.lo[2] + m.hi[2]) / 2];
    state.center = c; state.radius = Math.hypot(m.hi[0] - m.lo[0], m.hi[1] - m.lo[1], m.hi[2] - m.lo[2]) / 2;
    const y = m.y0, R = 12;
    floor.set(new Float32Array([c[0] - R, y, c[2] - R, c[0] + R, y, c[2] - R, c[0] + R, y, c[2] + R, c[0] - R, y, c[2] + R]),
      new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), new Uint32Array([0, 2, 1, 0, 3, 2]));
    if (m.veil) {
      if (!cloth) cloth = T.createCloth(LITE ? 81 : undefined);
      cloth.setColliders(m.veil, level === 1); clothAwake = true;
      if (gpuCtx && !cloth.isGpu) cloth = window.GpuCloth.wrap(gpuCtx, cloth, () => { veilDirty = true; }); // solve it on the GPU from here on
    }
    $('#stat').textContent = `${((m.tris.length + (m.veil ? cloth.mesh().tris.length : 0)) / 3).toLocaleString()} ポリゴン`;
    if (level === 1) { // tape measurements are taken on the same body standing straight
      state.meas = builders[0].build(Object.assign({}, state.P, Object.fromEntries(T.POSE_KEYS.map((k) => [k, 0]))), { measure: true, free: !state.natural, male: state.male }).meas;
      showSizes();
    }
    $('#sizes').classList.toggle('stale', level !== 1);
    dirtyDraw = true;
  }
  function showSizes() {
    if (!state.meas) return;
    const z = T.sizes(state.meas, state.height, state.male), f = (v) => v.toFixed(1);
    $('#sz-b').textContent = f(z.bust); $('#sz-w').textContent = f(z.waist); $('#sz-h').textContent = f(z.hip);
    $('#sz-cup').textContent = state.male ? '' : z.cup + z.band;
    $('#sz-sub').textContent = `アンダー ${f(z.under)} cm ・ トップとの差 ${f(z.diff)} cm`;
  }

  // ---- people with similar published sizes. The list is a snapshot of profile figures from Japanese Wikipedia articles
  // (via DBpedia Japanese); nothing is sent anywhere, the comparison runs in the page.
  let PEOPLE = null;
  const CUPS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P'];
  const PROFILE_SHIFT = { waist: -7, hip: -8 }; // published waists and hips run smaller than a tape on this model: medians 58/86 against 65/94
  async function matchPeople() {
    if (!state.meas) return;
    const box = $('#people'), list = $('#people-list'), note = $('#people-note');
    box.hidden = false;
    if (!PEOPLE) { note.textContent = '読み込み中…'; try { PEOPLE = window.__PEOPLE__ || await fetch('people.json').then((r) => r.json()); } catch (e) { note.textContent = 'データを読み込めませんでした。'; return; } }
    const z = T.sizes(state.meas, state.height, state.male), cup = z.cup === 'AA' ? -1 : CUPS.indexOf(z.cup), W = z.waist + PROFILE_SHIFT.waist, H = z.hip + PROFILE_SHIFT.hip;
    const scored = [];
    for (const r of PEOPLE.rows) {
      let d = Math.pow((r[2] - z.bust) / 4, 2) + Math.pow((r[3] - W) / 3, 2) + Math.pow((r[4] - H) / 4, 2);
      d += r[5] >= 0 && cup >= -1 ? Math.pow((r[5] - cup) / 1.2, 2) : 0.6;
      d += r[1] ? Math.pow((r[1] - state.height) / 6, 2) : 0.5;
      scored.push([d, r]);
    }
    scored.sort((a, b) => a[0] - b[0]);
    list.textContent = '';
    for (const [d, r] of scored.slice(0, 12)) {
      const li = document.createElement('li'), a = document.createElement('a'), sp = document.createElement('span');
      a.textContent = r[0].replace(/_/g, ' ').replace(/\s*\(.*\)$/, ''); a.href = 'https://ja.wikipedia.org/wiki/' + encodeURIComponent(r[0]); a.target = '_blank'; a.rel = 'noopener noreferrer';
      sp.textContent = `${r[1] ? 'T' + r[1] + ' ' : ''}B${r[2]}${r[5] >= 0 ? '(' + CUPS[r[5]] + ')' : ''} W${r[3]} H${r[4]} ・ ${Math.round(100 * Math.exp(-d / 6))}%`;
      li.append(a, sp); list.append(li);
    }
    note.textContent = `この体: T${state.height} B${z.bust.toFixed(0)}(${z.cup}) W${z.waist.toFixed(0)} H${z.hip.toFixed(0)}。公称サイズは実測より細く出るため、W${PROFILE_SHIFT.waist}・H${PROFILE_SHIFT.hip}cm補正して比較。出典: ${PEOPLE.source}、${PEOPLE.fetched}取得、${PEOPLE.rows.length.toLocaleString()}件。数値は各記事の公称プロフィールで、正確さは未確認です。`;
  }

  // At rest the picture is drawn at the screen's own resolution (up to 2x). While something moves, the resolution
  // follows the measured drawing time: a fast GPU keeps full sharpness, a slow one drops only as far as it must.
  // Camera: view buttons, zoom and reset glide to their target; a released drag keeps turning for a moment.
  const cam = { anim: false, yaw: 0, pitch: 0, dist: 1, c: null, R: 1, vy: 0, vp: 0, t: 0 };
  function camGoal() { // what the camera looks at: the whole piece, or a close-up
    const m = state.mesh, fo = m.chest ? state.focus : 0;
    return [fo === 3 && m.navel ? m.navel : fo === 2 ? m.nips[0] : fo ? m.chest : state.center, fo === 3 ? 0.5 : fo === 2 ? 0.42 : fo ? 1.9 : state.radius];
  }
  function aim(o) { if (!cam.anim) { cam.yaw = state.yaw; cam.pitch = state.pitch; cam.dist = state.dist; } Object.assign(cam, o); cam.anim = true; cam.vy = cam.vp = 0; }
  function camStep(now) {
    const dt = Math.min(50, now - (cam.t || now)); cam.t = now; let moved = false;
    if (cam.anim && state.mesh) {
      const k = 1 - Math.exp(-dt / 105), goal = camGoal(); let dy = cam.yaw - state.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      state.yaw += dy * k; state.pitch += (cam.pitch - state.pitch) * k; state.dist += (cam.dist - state.dist) * k;
      let dc = 0; for (let i = 0; i < 3; i++) { dc += Math.abs(goal[0][i] - cam.c[i]); cam.c[i] += (goal[0][i] - cam.c[i]) * k; } cam.R += (goal[1] - cam.R) * k;
      if (Math.abs(dy) < 1e-3 && Math.abs(cam.pitch - state.pitch) < 1e-3 && Math.abs(cam.dist - state.dist) < 1e-3 && dc < 2e-3 * state.radius) {
        state.yaw = cam.yaw; state.pitch = cam.pitch; state.dist = cam.dist; cam.anim = false; }
      moved = true;
    } else if (!cam.drag && Math.abs(cam.vy) + Math.abs(cam.vp) > 2e-5) { // only after release: while held, the pointer alone turns the piece
      state.yaw += cam.vy * dt; state.pitch = Math.min(1.35, Math.max(-1.2, state.pitch + cam.vp * dt));
      const f = Math.exp(-dt / 170); cam.vy *= f; cam.vp *= f; moved = true;
    }
    return moved;
  }
  const PX_MAX = LITE ? 3.2e6 : 6e6; let moveScale = LITE ? 0.6 : 0.75, drawN = 0;
  function draw(moving, shot) { // shot: {w, h} renders once at that size, framed as on screen
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    const full = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(PX_MAX / Math.max(1, cw * ch)));
    const dpr = moving ? full * moveScale : full, w = shot ? shot.w : Math.max(2, Math.round(cw * dpr)), h = shot ? shot.h : Math.max(2, Math.round(ch * dpr));
    const timed = moving && (++drawN % 6 === 0), tDraw = timed ? performance.now() : 0;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const c = state.center, R = state.radius;
    const LIGHT = rig([-0.82, 0.52, 0.22], state.yaw), FILL = rig([0.8, 0.1, 0.45], state.yaw), RIM = rig([0.35, 0.45, -0.85], state.yaw);
    // shadow pass
    const le = [c[0] + LIGHT[0] * R * 3, c[1] + LIGHT[1] * R * 3, c[2] + LIGHT[2] * R * 3];
    const lvp = M.mul(M.ortho(R * 1.15, 0.1, R * 6), M.look(le, c, [0, 1, 0]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo); gl.viewport(0, 0, SM, SM);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(pDepth.p); gl.uniformMatrix4fv(pDepth.u.uLVP, false, lvp);
    gl.bindVertexArray(body.vao); gl.drawElements(gl.TRIANGLES, body.count, gl.UNSIGNED_INT, 0);
    if (state.head === 1 && veil.count) { gl.bindVertexArray(veil.vao); gl.drawElements(gl.TRIANGLES, veil.count, gl.UNSIGNED_INT, 0); }
    if (wearVao.count) { gl.bindVertexArray(wearVao.vao); gl.drawElements(gl.TRIANGLES, wearVao.count, gl.UNSIGNED_INT, 0); }
    // main pass
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const fov = 28 * Math.PI / 180, asp = w / h;
    // 'focus' frames the chest instead of the whole piece
    const goal = camGoal(); if (!cam.c || !cam.anim) { cam.c = goal[0].slice(); cam.R = goal[1]; }
    const cc = cam.c, Rc = cam.R;
    const fit = Rc * 1.12 / Math.sin(fov / 2) / Math.min(1, (shot ? cw / Math.max(1, ch) : asp) * 1.05);
    const d = fit * state.dist, cp = Math.cos(state.pitch);
    const eye = [cc[0] + Math.sin(state.yaw) * cp * d, cc[1] + Math.sin(state.pitch) * d, cc[2] + Math.cos(state.yaw) * cp * d];
    const vp = M.mul(M.persp(fov, asp, 0.3, 200), M.look(eye, cc, [0, 1, 0]));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.depthMask(false); gl.useProgram(pBg.p); gl.uniform2f(pBg.u.uRes, w, h); gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    // depth only first: hidden surfaces (the back of the body, skin under the veil) then skip the material shader
    gl.colorMask(false, false, false, false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 2);
    gl.useProgram(pDepth.p); gl.uniformMatrix4fv(pDepth.u.uLVP, false, vp);
    gl.bindVertexArray(body.vao); gl.drawElements(gl.TRIANGLES, body.count, gl.UNSIGNED_INT, 0);
    if (state.head === 1 && veil.count) { gl.bindVertexArray(veil.vao); gl.drawElements(gl.TRIANGLES, veil.count, gl.UNSIGNED_INT, 0); }
    if (wearVao.count) { gl.bindVertexArray(wearVao.vao); gl.drawElements(gl.TRIANGLES, wearVao.count, gl.UNSIGNED_INT, 0); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL);
    for (const [pr, vao] of [[pFloor, floor], [pMain, body]]) {
      gl.useProgram(pr.p);
      gl.uniformMatrix4fv(pr.u.uVP, false, vp); gl.uniformMatrix4fv(pr.u.uLVP, false, lvp);
      gl.uniform2f(pr.u.uRes, w, h); gl.uniform3fv(pr.u.uLight, LIGHT); gl.uniform1i(pr.u.uShadow, 0); if (pr.u.uDuo) gl.uniform1f(pr.u.uDuo, state.duo ? 1 : 0);
      if (pr.u.uEye) gl.uniform3fv(pr.u.uEye, eye);
      if (pr.u.uNoise) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, noiseTex); gl.uniform1i(pr.u.uNoise, 1); gl.activeTexture(gl.TEXTURE0); }
      if (pr.u.uFill) gl.uniform3fv(pr.u.uFill, FILL);
      if (pr.u.uRim) gl.uniform3fv(pr.u.uRim, RIM);
      if (pr.u.uPat) {
        const m = MAT_LIST[state.mat] || MAT_LIST[0];
        gl.uniform1i(pr.u.uPat, m[1]); gl.uniform3fv(pr.u.uC1, m[2]); gl.uniform3fv(pr.u.uC2, m[3]); gl.uniform1f(pr.u.uVein, m[4]); gl.uniform1f(pr.u.uScale, m[5]);
        gl.uniform1f(pr.u.uMetal, m[6]); gl.uniform1f(pr.u.uRough, m[7]); gl.uniform1f(pr.u.uGloss, m[8]); gl.uniform3fv(pr.u.uSss, m[9]); if (pr.u.uSkin) gl.uniform1f(pr.u.uSkin, m[10] || 0);
      }
      if (pr.u.uCenter) gl.uniform3fv(pr.u.uCenter, c);
      if (vao === floor && eye[1] < state.mesh.y0) continue;
      if (pr.u.uWear) { gl.uniform1f(pr.u.uWear, 0); gl.uniform3fv(pr.u.uCloth, CLOTH[state.wearCol] || CLOTH[0]); }
      if (pr.u.uVN) { const vs = vao === body && state.mesh.veins; gl.uniform1i(pr.u.uVN, vs ? vs.length / 8 : 0);
        if (vs) { const A = new Float32Array(vs.length / 2), B = new Float32Array(vs.length / 2); for (let i = 0; i < vs.length; i += 8) { A.set(vs.subarray(i, i + 4), i / 2); B.set(vs.subarray(i + 4, i + 8), i / 2); }
          gl.uniform4fv(pr.u['uVA[0]'], A); gl.uniform4fv(pr.u['uVB[0]'], B); gl.uniform1f(pr.u.uVH, state.mesh.veinH); } }
      gl.bindVertexArray(vao.vao); gl.drawElements(gl.TRIANGLES, vao.count, gl.UNSIGNED_INT, 0);
      if (pr.u.uVN) gl.uniform1i(pr.u.uVN, 0);
      if (vao === body && state.head === 1 && veil.count) { gl.bindVertexArray(veil.vao); gl.drawElements(gl.TRIANGLES, veil.count, gl.UNSIGNED_INT, 0); }
      if (vao === body && wearVao.count) { gl.uniform1f(pr.u.uWear, 1); gl.bindVertexArray(wearVao.vao); gl.drawElements(gl.TRIANGLES, wearVao.count, gl.UNSIGNED_INT, 0); }
    }
    if (timed) { // reading one pixel waits for the GPU, which gives the real cost of this frame; aim for about 11 ms
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1); const t = Math.max(1, performance.now() - tDraw);
      moveScale = Math.min(1, Math.max(0.3, moveScale * Math.min(1.25, Math.max(0.7, Math.sqrt(11 / t)))));
    }
  }
  const px1 = new Uint8Array(4);

  function updateVeil() {
    const cm = cloth.mesh();
    gl.bindVertexArray(veil.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, veil.pb); gl.bufferData(gl.ARRAY_BUFFER, cm.pos, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, veil.nb); gl.bufferData(gl.ARRAY_BUFFER, cm.nrm, gl.DYNAMIC_DRAW);
    if (!veilIdx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, veil.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cm.tris, gl.STATIC_DRAW); veil.count = cm.tris.length; veilIdx = true; }
    gl.bindVertexArray(null);
  }
  function settle() { if (state.head === 1 && cloth) { if (cloth.settleSync) cloth.settleSync(); else { let i = 0; while (!cloth.done && i++ < 700) cloth.step(); } clothAwake = false; veilDirty = false; updateVeil(); dirtyDraw = true; } }
  function frame() {
    if (dirtyGeo) { const lv = dirtyGeo; dirtyGeo = 0; rebuild(lv === 2 ? 1 : 0); }
    if (state.head === 1 && cloth && clothAwake) { // let the cloth fall a little further each frame
      // aim for the same fall speed on any machine: steps follow the clock, within a per-frame time budget
      const t0 = performance.now(), dt = Math.min(200, t0 - (frame.last || t0 - 16)), want = Math.max(2, Math.round(dt * 0.2)), budget = Math.min(45, 8 + dt * 0.35); let k = 0;
      do { cloth.step(); k++; } while (k < want && performance.now() - t0 < budget && !cloth.done);
      if (cloth.done) clothAwake = false;
      if (cloth.flush && !cloth.dead) cloth.flush(); else veilDirty = true; // from the GPU, positions arrive a moment later
    }
    if (veilDirty && cloth && state.head === 1) { veilDirty = false; updateVeil(); dirtyDraw = true; }
    frame.last = performance.now();
    if (camStep(performance.now())) dirtyDraw = true;
    const computing = !!inFlight || wantFinal; if (computing !== frame.computing) { frame.computing = computing; document.body.classList.toggle('computing', computing); }
    // a run of redraws means something is moving: draw those at the lower resolution, then once sharply when it stops.
    // The pause is counted in idle frames, which cost nothing, so a machine that draws slowly still counts as a run.
    if (dirtyDraw) { frame.streak = (frame.streak || 0) + 1; frame.idle = 0; }
    else if (frame.streak && ++frame.idle > 14) { frame.streak = 0; if (frame.low) dirtyDraw = true; }
    if (dirtyDraw) { dirtyDraw = false; frame.low = frame.streak > 1; draw(frame.low); }
    requestAnimationFrame(frame);
  }
  // fast (1 subdivision) while dragging, full quality shortly after
  function touchGeo() {
    dirtyGeo = Math.max(dirtyGeo, 1);
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => { dirtyGeo = 2; syncHash(); }, 140);
  }
  const code = () => [T.encode(state.P), 'mat=' + state.mat, state.head !== 1 ? 'head=' + state.head : '', state.male ? 'male=1' : '', state.male && !state.gen ? 'gen=0' : '', state.wear ? 'wear=' + state.wear : '', state.wear && state.wearCol ? 'wc=' + state.wearCol : '', state.height !== T.REF_HEIGHT ? 'ht=' + state.height : '', state.natural ? '' : 'nat=0'].filter(Boolean).join('&');
  function applyCode(str) {
    const m = /(?:^|&)mat=(\d+)/.exec(str || ''), i = m ? +m[1] : 0;
    state.mat = MAT_DEFAULT; $('#mat').value = state.mat; // plaster only: a material named in an older code is ignored
    const tm = /(?:^|&)ht=(\d+)/.exec(str || ''); state.height = tm ? Math.min(200, Math.max(130, +tm[1])) : T.REF_HEIGHT; $('#stature').value = state.height;
    state.natural = !/(?:^|&)nat=0/.test(str || ''); $('#natural').checked = state.natural;
    const hm = /(?:^|&)head=([0-3])/.exec(str || ''); state.head = hm ? +hm[1] : 1; $('#head').value = state.head;
    const wm = /(?:^|&)wear=([0-2])/.exec(str || ''), wc = /(?:^|&)wc=([0-2])/.exec(str || ''); state.wear = wm ? +wm[1] : 0; state.wearCol = wc ? +wc[1] : 0; $('#wear').value = state.wear; $('#wearcol').value = state.wearCol;
    state.gen = /(?:^|&)gen=0/.test(str || '') ? 0 : 1; $('#gen').value = state.gen;
    useSex(/(?:^|&)male=1/.test(str || '') ? 1 : 0);
    setParams(T.decode(str));
  }
  // Every settled change is a step in the history; undo and redo walk it.
  const hist = []; let hi = -1;
  function record(c) {
    if (c === hist[hi]) return;
    hist.length = hi + 1; hist.push(c); if (hist.length > 120) hist.shift(); hi = hist.length - 1; histUI();
  }
  function histUI() { const u = $('#undo'), r = $('#redo'); if (u) { u.disabled = hi <= 0; r.disabled = hi >= hist.length - 1; } }
  function step(d) {
    const i = hi + d; if (i < 0 || i >= hist.length) return;
    hi = i; applyCode(hist[i]); clearChips(); histUI(); flash(d < 0 ? '元に戻しました' : 'やり直しました');
  }
  function clearChips(only) { for (const id of only || ['#presets', '#poses', '#busts']) for (const b of document.querySelectorAll(id + ' button.on')) b.classList.remove('on'); }
  function syncPick() { // show the current material, head and quality on their controls
    for (const seg of document.querySelectorAll('.seg[data-for]')) { const v = $('#' + seg.dataset.for).value; for (const b of seg.children) b.classList.toggle('on', b.dataset.v === v); }
    [...document.querySelectorAll('#swatches .sw')].forEach((b, i) => b.classList.toggle('on', i === state.mat));
    $('#wearcol-row').hidden = !state.wear;
    const mn = $('#mat-name'); if (mn) mn.textContent = (MAT_LIST[state.mat] || MAT_LIST[0])[0];
  }
  function syncHash() {
    const s = code(); record(s); syncPick();
    try { history.replaceState(null, '', location.pathname + location.search + (s ? '#' + s : '')); } catch (e) { /* sandboxed frame */ }
  }

  // ------------------------------------------------------------ UI
  const inputs = {};
  function buildUI() {
    const host = $('#groups');
    T.GROUPS.forEach((g, gi) => {
      const det = document.createElement('details'); det.open = gi === 0;
      const sum = document.createElement('summary'); sum.textContent = g.title; det.appendChild(sum);
      const cnt = document.createElement('span'); cnt.className = 'cnt'; cnt.title = 'このグループを初期値に戻す'; sum.appendChild(cnt); const resets = [];
      cnt.addEventListener('click', (e) => { e.preventDefault(); for (const r of resets) r(true); touchGeo(); });
      const count = () => { const n = g.items.filter((p) => Math.abs(state.P[p.key] - p.def) > 1e-4).length; cnt.textContent = n ? n : ''; };
      for (const p of g.items) {
        const row = document.createElement('label'); row.className = 'row';
        const name = document.createElement('span'); name.className = 'name'; name.textContent = p.label;
        const val = document.createElement('button'); val.className = 'val'; val.type = 'button'; val.title = '初期値に戻す';
        const inp = document.createElement('input'); inp.type = 'range'; inp.min = p.min; inp.max = p.max; inp.step = 0.01;
        if (p.lo) inp.title = `${p.lo} ← → ${p.hi}`;
        const frac = (v) => (v - p.min) / (p.max - p.min);
        const show = () => { const v = state.P[p.key]; val.textContent = p.kind === 'bi' ? (v > 0 ? '+' : '') + Math.round(v * 100) : Math.round(frac(v) * 100);
          row.classList.toggle('mod', Math.abs(v - p.def) > 1e-4); count();
          const a = frac(p.def), b = frac(v); inp.style.setProperty('--a', Math.min(a, b)); inp.style.setProperty('--b', Math.max(a, b)); };
        const chips = T.POSE_KEYS.includes(p.key) ? ['#poses'] : BUST_KEYS.includes(p.key) ? ['#busts', '#presets'] : ['#presets'];
        const reset = (quiet) => { state.P[p.key] = p.def; inp.value = p.def; show(); clearChips(chips); if (quiet !== true) touchGeo(); }; resets.push(reset);
        inp.addEventListener('input', () => { state.P[p.key] = parseFloat(inp.value); show(); clearChips(chips); touchGeo(); });
        inp.addEventListener('dblclick', () => reset());
        val.addEventListener('click', (e) => { e.preventDefault(); reset(); });
        if (T.FEMALE_KEYS.includes(p.key)) row.classList.add('fonly'); if (T.MALE_KEYS.includes(p.key)) row.classList.add('monly');
        row.append(name, inp, val); row.dataset.find = (p.label + ' ' + g.title + ' ' + (p.lo || '') + ' ' + (p.hi || '')).toLowerCase(); det.appendChild(row);
        inputs[p.key] = { inp, show };
      }
      if (g.items.every((p) => T.FEMALE_KEYS.includes(p.key))) det.classList.add('fonly'); if (g.items.every((p) => T.MALE_KEYS.includes(p.key))) det.classList.add('monly');
      host.appendChild(det);
    });
    // filter the sliders by name, as property panels in 3D tools do
    const find = $('#find'), was = new Map();
    find.addEventListener('input', () => {
      const q = find.value.trim().toLowerCase(), dets = [...host.querySelectorAll('details')]; let any = false;
      if (q && !was.size) for (const d of dets) was.set(d, d.open);
      for (const d of dets) { let hit = 0; for (const r of d.querySelectorAll('.row')) { const ok = !q || r.dataset.find.includes(q); r.hidden = !ok; if (ok) hit++; }
        d.hidden = !hit; if (q) d.open = true; else if (was.has(d)) d.open = was.get(d); any = any || hit > 0; }
      if (!q) was.clear(); host.classList.toggle('finding', !!q); host.classList.toggle('none', !any);
    });
  }
  function syncUI() { for (const p of T.PARAMS) { inputs[p.key].inp.value = state.P[p.key]; inputs[p.key].show(); } }
  function setParams(P) { state.P = P; syncUI(); dirtyGeo = 2; syncHash(); }

  const PRESETS = {
    'ヴィーナス': { muscle: 0.38, weight: 0.56, proportion: 0.85, cup: 0.3, firmness: 0.8, breastDist: 0.25, shoulder: -0.1, waist: 0.3, hipW: 0.3, stomachTone: -0.25, belly: 0.12, buttocks: 0.15, thighFat: 0.2 },
    'アスリート': { muscle: 0.85, weight: 0.24, proportion: 0.8, cup: 0.22, firmness: 0.9, delts: 0.5, lats: 0.45, stomachTone: 0.8, pelvisTone: 0.5, thighMuscle: 0.5, shoulder: 0.2, abs: 0.45, vline: 0.4, serratus: 0.3, backMuscle: 0.4, collar: 0.4 },
    '豊満': { muscle: 0.3, weight: 0.8, cup: 0.8, firmness: 0.45, sFull: 0.6, hips: 0.4, buttocks: 0.5, belly: 0.2, thighFat: 0.4 },
    'スリム': { muscle: 0.4, weight: 0.14, cup: 0.3, firmness: 0.75, sColumn: 0.5, stomachTone: 0.3, collar: 0.6, ribs: 0.35, hipBone: 0.5, scapula: 0.5 },
    'ビルダー': { muscle: 1, weight: 0.08, proportion: 0.7, cup: 0.1, firmness: 1, delts: 1, lats: 1, pecs: 0.7, vshape: 0.6, stomachTone: 1, pelvisTone: 1, armMuscle: 1, thighMuscle: 1, shoulder: 0.5, abs: 0.9, vline: 0.7, serratus: 0.6, backMuscle: 0.8, collar: 0.5 },
    'ぽっちゃり': { muscle: 0.3, weight: 0.72, cup: 0.6, firmness: 0.35, stomachTone: -0.5, belly: 0.15, bellySag: 0.35, bellyRoll: 0.45, loveHandle: 0.5, backRoll: 0.3, thighFat: 0.3, buttocks: 0.2, armFat: 0.3 },
    'ゆるめ': { muscle: 0.2, weight: 0.55, firmness: 0.3, breastSag: 0.3, stomachTone: -0.6, bellySag: 0.35, bellyRoll: 0.3, loveHandle: 0.4, buttSag: 0.5 },
    '中年': { age: 0.35, muscle: 0.3, weight: 0.62, firmness: 0.2, breastSag: 0.5, stomachTone: -0.5, bellySag: 0.55, bellyRoll: 0.45, loveHandle: 0.45, backRoll: 0.45, buttSag: 0.6 },
    '標準': {},
  };
  // the male body: a small flat nipple by default, and its own figures
  // Measured on men: areola about 26 mm across and wider than tall (27:20), nipple about 7 mm.
  const M_NIP = { areolaSize: 0.12, areolaOval: 0.35, areolaPuff: 0.03, areolaBumps: 0.15, nippleSize: 0.08, nippleHeight: 0.12 };
  const PRESETS_M = {
    'ダビデ': { muscle: 0.68, weight: 0.3, proportion: 0.9, shoulder: 0.15, vshape: 0.25, mTrapezoid: 0.3, pecLine: 0.5, pecs: 0.25, stomachTone: 0.5, abs: 0.45, vline: 0.5, serratus: 0.3, collar: 0.35, backMuscle: 0.3 },
    'ヘラクレス': { muscle: 1, weight: 0.38, proportion: 0.8, neck: 0.5, pecLine: 0.7, mRect: 0.2, shoulder: 0.5, torsoD: 0.3, vshape: 0.4, pecs: 0.8, delts: 0.8, lats: 0.7, armMuscle: 0.8, thighMuscle: 0.8, stomachTone: 0.6, abs: 0.7, vline: 0.5, serratus: 0.5, backMuscle: 0.7 },
    'アスリート': { muscle: 0.8, weight: 0.2, proportion: 0.85, mInvTri: 0.3, pecLine: 0.6, shoulder: 0.25, vshape: 0.35, delts: 0.4, lats: 0.4, stomachTone: 0.8, pelvisTone: 0.4, abs: 0.7, vline: 0.6, serratus: 0.45, backMuscle: 0.45, collar: 0.4 },
    'ビルダー': { muscle: 1, weight: 0.1, proportion: 0.7, neck: 0.6, mInvTri: 0.5, pecLine: 1, shoulder: 0.6, vshape: 0.7, pecs: 1, delts: 1, lats: 1, armMuscle: 1, thighMuscle: 1, stomachTone: 1, pelvisTone: 1, abs: 1, vline: 0.8, serratus: 0.7, backMuscle: 0.9, collar: 0.4, veins: 0.4 },
    'スリム': { muscle: 0.4, weight: 0.14, mColumn: 0.5, neck: -0.2, stomachTone: 0.3, collar: 0.6, ribs: 0.4, hipBone: 0.45, scapula: 0.5, abs: 0.2 },
    'がっしり': { muscle: 0.7, weight: 0.62, neck: 0.5, mRect: 0.4, shoulder: 0.4, torsoW: 0.3, torsoD: 0.3, pecs: 0.3, belly: 0.1, waist: 0.3 },
    'ぽっちゃり': { muscle: 0.3, weight: 0.75, mApple: 0.4, stomachTone: -0.5, belly: 0.25, bellySag: 0.3, bellyRoll: 0.35, loveHandle: 0.5, backRoll: 0.3, armFat: 0.3, thighFat: 0.2 },
    '中年': { age: 0.35, muscle: 0.35, weight: 0.64, stomachTone: -0.6, belly: 0.3, bellySag: 0.4, loveHandle: 0.5, backRoll: 0.35, buttSag: 0.4 },
    '標準': {},
  };
  for (const k in PRESETS_M) PRESETS_M[k] = Object.assign({}, M_NIP, PRESETS_M[k]);
  const presets = () => state.male ? PRESETS_M : PRESETS;
  function useSex(v) { // which body the sliders shape; the caller sets the sliders
    state.male = v ? 1 : 0; document.body.classList.toggle('male', !!state.male); const sx = $('#sex'); if (sx) sx.value = state.male;
    const ph = $('#presets'); if (ph && ph.dataset.sex !== String(state.male)) { ph.dataset.sex = String(state.male); ph.textContent = '';
      for (const [name, over] of Object.entries(presets())) { const b = document.createElement('button'); b.textContent = name;
        b.onclick = () => { setParams(Object.assign(T.defaults(), keep(), over)); clearChips(['#presets', '#busts']); b.classList.add('on'); }; ph.appendChild(b); } }
    previewKey = ''; syncPick();
  }
  const POSES = {
    '直立': {},
    'コントラポスト': { contra: 0.9, twist: -0.35, legR: 0.3, armL: -1, armR: -1 },
    '螺旋': { contra: -0.7, twist: 0.9, side: 0.2, bend: -0.25, legL: 0.6, armL: -0.8, armR: 0.7 },
    '反り': { contra: 0.3, bend: -0.8, armL: 0.6, armR: 0.6 },
    'かがみ': { bend: 0.8, twist: 0.4, legL: 0.5, legR: 0.5, armL: -0.6, armR: -0.6 },
  };
  // chest presets change only the sliders of the chest group
  const BUSTS = {
    '標準': {},
    '半球': { cup: 0.6, firmness: 0.8, breastCone: -0.7, breastUpper: 0.5 },
    '円錐': { cup: 0.4, firmness: 0.8, breastCone: 0.9, breastPoint: 0.5, breastSag: -0.2 },
    '釣鐘': { cup: 0.75, firmness: 0.3, breastUpper: -0.7, breastLower: 0.8, breastSag: 0.35 },
    'しずく': { cup: 0.55, firmness: 0.5, breastUpper: -0.5, breastLower: 0.5 },
    '筒状': { cup: 0.4, firmness: 0.6, breastBase: -1, breastProj: 0.5, breastDist: 0.5, areolaSize: 0.8, areolaPuff: 0.9 },
    '離れ': { cup: 0.5, breastDist: 0.9, breastSplay: 0.8 },
    '下垂': { cup: 0.7, firmness: 0.1, breastSag: 0.9, breastUpper: -0.9, breastLower: 0.7, areolaSize: 0.6 },
    '平坦': { cup: 0.05, firmness: 0.9, breastProj: -0.6 },
    '左右差': { cup: 0.55, breastAsym: 0.8, breastAsymH: -0.5 },
    '陥没': { nippleInvL: 1, nippleInvR: 1 },
    '片側陥没': { nippleInvL: 1 },
    'ふっくら乳輪': { cup: 0.35, areolaSize: 0.7, areolaPuff: 1, nippleHeight: 0.15 },
  };
  const BUST_KEYS = T.GROUPS.find((g) => g.title === '胸').items.map((p) => p.key);
  // body presets and "random" leave the pose and the cut positions alone
  const keep = () => Object.fromEntries(['cutNeck', 'cutArm', 'cutThigh'].concat(T.POSE_KEYS).map((k) => [k, state.P[k]]));
  function wire() {
    const ph = $('#presets'), pick = (b, groups) => { clearChips(groups); b.classList.add('on'); };
    useSex(state.male);
    $('#sex').onchange = (e) => { const v = +e.target.value; if (v === state.male) return; useSex(v); if (state.height === (v ? T.REF_HEIGHT : T.REF_HEIGHT_M)) { state.height = v ? T.REF_HEIGHT_M : T.REF_HEIGHT; $('#stature').value = state.height; } // a new body starts from that body's first figure, in the same pose
      const first = Object.keys(presets())[0]; setParams(Object.assign(T.defaults(), keep(), presets()[first])); clearChips(['#presets', '#busts']); for (const b of ph.children) if (b.textContent === first) b.classList.add('on'); };
    for (const [name, over] of Object.entries(POSES)) {
      const b = document.createElement('button'); b.textContent = name;
      b.onclick = () => { setParams(Object.assign({}, state.P, Object.fromEntries(T.POSE_KEYS.map((k) => [k, 0])), over)); pick(b, ['#poses']); };
      $('#poses').appendChild(b);
    }
    for (const [name, over] of Object.entries(BUSTS)) {
      const b = document.createElement('button'), D = T.defaults(); b.textContent = name;
      b.onclick = () => { setParams(Object.assign({}, state.P, Object.fromEntries(BUST_KEYS.map((k) => [k, D[k]])), over)); pick(b, ['#busts']); };
      $('#busts').appendChild(b);
    }
    $('#random').onclick = () => {
      const P = T.defaults(), r = (a, b) => a + Math.random() * (b - a);
      for (const p of T.PARAMS) {
        if (p.kind === 'cut' || p.key === 'age' || T.POSE_KEYS.includes(p.key)) continue;
        if (T.MALE_KEYS.includes(p.key) !== !!state.male && (T.MALE_KEYS.includes(p.key) || T.FEMALE_KEYS.includes(p.key))) continue; // the other body's sliders stay at rest
        if (p.key.startsWith('s') || /^m[A-Z]/.test(p.key)) { if (p.kind === 'uni' && p.t) { P[p.key] = Math.random() < 0.25 ? r(0.2, 0.8) : 0; continue; } }
        P[p.key] = p.kind === 'bi' ? (Math.random() < 0.5 ? 0 : r(-0.7, 0.7)) : p.def === 0 ? (Math.random() < 0.2 ? r(0.2, 0.7) : 0) : r(0.1, 0.9);
      }
      setParams(Object.assign(P, keep())); clearChips(['#presets', '#busts']);
    };
    $('#head').value = state.head;
    $('#natural').checked = state.natural; $('#natural').onchange = () => { state.natural = $('#natural').checked; dirtyGeo = 2; syncHash(); };
    $('#quality').value = state.fine;
    $('#quality').onchange = () => { // rebuilding the fine mesh tables takes a moment
      state.fine = +$('#quality').value; flash('精細度を切り替えています…');
      fineBuilder = null; previewKey = '';
      if (worker) { worker.postMessage({ type: 'fine', fine: state.fine }); dirtyGeo = 2; } else setTimeout(() => { dirtyGeo = 2; }, 30);
    };
    $('#duo').onchange = () => { state.duo = $('#duo').checked; dirtyDraw = true; };
    $('#match').onclick = () => { $('#match-close').hidden = false; matchPeople(); };
    $('#match-close').onclick = () => { $('#people').hidden = true; $('#match-close').hidden = true; };
    document.body.dataset.tab = 'top';
    for (const b of document.querySelectorAll('#tabs button')) b.onclick = () => { document.body.dataset.tab = b.dataset.tab; for (const o of document.querySelectorAll('#tabs button')) o.classList.toggle('on', o === b); };
    $('#sizes').addEventListener('click', (e) => { if (e.target.tagName !== 'INPUT') $('#sizes').classList.toggle('open'); });
    $('#stature').value = state.height;
    $('#stature').onchange = () => { const v = Math.round(+$('#stature').value); state.height = v >= 130 && v <= 200 ? v : T.REF_HEIGHT; $('#stature').value = state.height; showSizes(); syncHash(); };
    $('#head').onchange = (e) => { state.head = +e.target.value; dirtyGeo = 2; syncHash(); };
    $('#wear').onchange = (e) => { state.wear = +e.target.value; previewKey = ''; dirtyGeo = 2; syncHash(); };
    $('#wear').value = state.wear; $('#wearcol').value = state.wearCol;
    $('#gen').value = state.gen; $('#gen').onchange = (e) => { state.gen = +e.target.value; previewKey = ''; dirtyGeo = 2; syncHash(); };
    $('#wearcol').onchange = (e) => { state.wearCol = +e.target.value; dirtyDraw = true; syncHash(); };
    $('#plinth').onchange = (e) => { state.plinth = e.target.checked; dirtyGeo = 2; };
    const sel = $('#mat'); let mi = 0;
    for (const [group, list] of MATS) {
      const og = document.createElement('optgroup'); og.label = group;
      for (const m of list) { const op = document.createElement('option'); op.value = mi++; op.textContent = m[0]; og.appendChild(op); }
      sel.appendChild(og);
    }
    sel.value = state.mat;
    // material swatches: a square of the stone's own colour for each
    const css = (c, k) => 'rgb(' + c.map((v) => Math.round(255 * Math.pow(Math.min(1, Math.max(0, v * (k || 1))), 1 / 2.2))).join(',') + ')';
    MAT_LIST.forEach((m, i) => {
      const b = document.createElement('button'); b.className = 'sw'; b.type = 'button'; b.title = m[0]; b.setAttribute('aria-label', m[0]);
      const veined = m[4] > 0 && m[3].some((v) => v > 0);
      b.style.setProperty('--sw', m[6] > 0.5 ? `linear-gradient(135deg, ${css(m[2], 1.7)}, ${css(m[2])} 45%, ${css(m[2], 0.45)})`
        : veined ? `linear-gradient(135deg, ${css(m[2])} 52%, ${css(m[3])} 52% 66%, ${css(m[2])} 66%)` : css(m[2]));
      b.onclick = () => { sel.value = i; sel.dispatchEvent(new Event('change')); };
      $('#swatches').appendChild(b);
    });
    // short lists become segmented controls; the hidden select stays the source of truth
    for (const src of document.querySelectorAll('select.src:not(#mat)')) {
      const seg = document.createElement('div'); seg.className = 'seg'; seg.dataset.for = src.id;
      for (const o of src.options) { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = o.value; b.textContent = o.textContent.split('(')[0]; b.title = o.textContent;
        b.onclick = () => { src.value = o.value; src.dispatchEvent(new Event('change')); syncPick(); }; seg.appendChild(b); }
      src.after(seg);
    }
    $('#share-top').onclick = () => $('#share').click();
    $('#go-export').onclick = () => document.querySelector('#tabs button[data-tab=bottom]').click();
    $('#home').onclick = () => canvas.dispatchEvent(new Event('dblclick'));
    $('#shot').onclick = () => picture(); startSite();
    $('#post').onclick = postWork; $('#post-title').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) postWork(); });
    for (const b of document.querySelectorAll('#g-sort button')) b.onclick = () => { gSort = b.dataset.s; for (const o of document.querySelectorAll('#g-sort button')) o.classList.toggle('on', o === b); renderGallery(); };
    if (hosted) Promise.all([window.claude.use('db'), window.claude.use('user')]).then(async ([d, u]) => {
      if (!d) return; db = d; who = u; if (u) { myId = await u.id(); amOwner = await u.isOwner(); } startGallery();
    }, () => {});
    $('#pic-copy').onclick = copyPic; $('#pic-close').onclick = closePic;
    $('#pic-save').onclick = async () => { if (picBlob) { await saveFile(picBlob, 'michelangelo.png', '画像を保存しました'); } };
    $('#pic').addEventListener('click', (e) => { if (e.target.id === 'pic') closePic(); });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#pic').hidden) closePic(); if (e.key === 'Escape' && !$('#pub').hidden) closePublish(); });
    syncPick();
    sel.onchange = (e) => { state.mat = +e.target.value; dirtyDraw = true; syncHash(); };
    $('#share').onclick = async () => {
      const c = code() || 'default';
      try { await navigator.clipboard.writeText(c); flash('共有コードをコピーしました'); }
      catch (e) { const f = $('#code'); f.value = c; f.focus(); f.select(); flash('コードを選択しました。コピーしてください'); }
    };
    const loadCode = () => {
      const raw = $('#code').value.trim(); if (!raw) return;
      applyCode(raw.includes('#') ? raw.slice(raw.indexOf('#') + 1) : raw);
      $('#code').value = ''; clearChips(); flash('共有コードを読み込みました');
    };
    $('#load').onclick = loadCode;
    $('#code').addEventListener('keydown', (e) => { if (e.key === 'Enter') loadCode(); });
    $('#stl').onclick = async () => {
      const cm = Math.min(60, Math.max(3, parseFloat($('#height').value) || 15));
      let mesh = fine().build(state.P, buildOpts());
      const sw = mesh.wear;
      if (mesh.veil) { cloth.setColliders(mesh.veil, true); settle(); mesh = T.mergeMeshes(mesh, cloth.mesh()); }
      if (sw) mesh = T.mergeMeshes(mesh, sw); // the swimwear is a closed solid of its own, so it prints with the body
      const blob = new Blob([T.toSTL(mesh, cm * 10)], { type: 'model/stl' });
      if (hosted) { // published page: files are saved through the platform
        if (!downloads) { flash('この表示ではファイルを保存できません'); return; }
        try { await downloads.save({ filename: 'venus-torso.stl', data: blob }); flash(`STLを保存しました(高さ ${cm} cm)`); }
        catch (e) { flash(e && e.code === 'declined' ? '保存をキャンセルしました' : 'STLを保存できませんでした'); }
        return;
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'venus-torso.stl'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      flash(`STLを書き出しました(高さ ${cm} cm)`);
    };
    // orbit controls
    let drag = null; const pts = new Map(); let pinch = 0, lastT = 0;
    const viewBtns = [...document.querySelectorAll('[data-view]')], markView = (b) => { for (const o of viewBtns) o.classList.toggle('on', o === b); };
    const seen = () => { document.body.classList.add('touched'); };
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY]; pinch = 0; cam.anim = false; cam.vy = cam.vp = 0; cam.drag = true; lastT = performance.now(); canvas.classList.add('grab'); });
    canvas.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) state.dist = Math.min(2.2, Math.max(0.35, state.dist * pinch / d));
        pinch = d; cam.vy = cam.vp = 0;
      } else if (drag) {
        const dy = -(e.clientX - drag[0]) * 0.008, dp = (e.clientY - drag[1]) * 0.006, now = performance.now(), dt = Math.max(4, now - lastT); lastT = now;
        state.yaw += dy; state.pitch = Math.min(1.35, Math.max(-1.2, state.pitch + dp));
        const cap = (v) => Math.max(-0.0025, Math.min(0.0025, v));
        cam.vy = cap(cam.vy * 0.5 + dy / dt * 0.5); cam.vp = cap(cam.vp * 0.5 + dp / dt * 0.5); // remembered for the glide after release
        drag = [e.clientX, e.clientY]; markView(null); seen();
      }
      dirtyDraw = true;
    });
    const up = (e) => { pts.delete(e.pointerId); if (performance.now() - lastT > 70 || pinch) cam.vy = cam.vp = 0; drag = null; pinch = 0; cam.drag = pts.size > 0; canvas.classList.remove('grab'); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', (e) => { up(e); cam.vy = cam.vp = 0; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); aim({ dist: Math.min(2.2, Math.max(0.35, (cam.anim ? cam.dist : state.dist) * Math.exp(e.deltaY * 0.0014))) }); seen(); }, { passive: false });
    canvas.addEventListener('dblclick', () => { state.focus = 0; aim({ yaw: 0.45, pitch: 0.08, dist: 1 }); markView(null); });
    for (const b of viewBtns) b.onclick = () => { const [y, p, f] = b.dataset.view.split(',').map(Number); state.focus = f || 0; aim({ yaw: y, pitch: p, dist: 1 }); markView(b); };
    // chat
    const box = $('#ask-in'), grow = () => { box.style.height = 'auto'; box.style.height = Math.min(132, box.scrollHeight) + 'px'; };
    $('#ask').addEventListener('submit', (e) => { e.preventDefault(); if (askBusy) { askBusy.abort(); return; } const t = box.value.trim(); if (t) { box.value = ''; grow(); runAsk(t); } });
    box.addEventListener('input', grow);
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); $('#ask').requestSubmit(); } });
    for (const b of document.querySelectorAll('#chat-empty button')) b.onclick = () => runAsk(b.textContent);
    $('#chat-clear').onclick = () => { if (askBusy) askBusy.abort(); talk.length = 0; for (const m of [...document.querySelectorAll('#chat-log .msg')]) m.remove(); $('#chat-empty').hidden = false; };
    const toggleChat = () => { document.body.classList.toggle('nochat'); dirtyDraw = true; };
    $('#chat-toggle').onclick = toggleChat;
    // undo / redo
    $('#undo').onclick = () => step(-1); $('#redo').onclick = () => step(1);
    window.addEventListener('keydown', (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') { e.preventDefault(); toggleChat(); return; }
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey) { // number keys switch the view; / goes to the chat
        if (e.key >= '1' && e.key <= '7') { viewBtns[+e.key - 1].click(); return; }
        if (e.key === '0') { $('#home').click(); return; }
        if (e.key === '/' && document.body.classList.contains('llm')) { e.preventDefault(); document.body.classList.remove('nochat'); const tb = document.querySelector('#tabs button[data-tab=chat]'); if (tb.offsetParent) tb.click(); box.focus(); return; }
      }
      if (!(e.metaKey || e.ctrlKey) || typing) return;
      const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); step(e.shiftKey ? 1 : -1); } else if (k === 'y') { e.preventDefault(); step(1); }
    });
    window.addEventListener('resize', () => { dirtyDraw = true; });
    window.addEventListener('hashchange', () => applyCode(location.hash.slice(1)));
  }
  const hosted = !!(window.claude && window.claude.use); let downloads = null;
  if (hosted) window.claude.use('downloads').then((d) => { downloads = d; }, () => {});
  // ------------------------------------------------------------ commands in words
  // The viewer types what they want ("胸を大きく、腰を細く"); Claude answers with the slider values to set.
  // The model only ever returns numbers and names from the lists below; the page applies them like any other edit, so undo works.
  let ask = null, askBusy = null; const talk = [];
  if (hosted) window.claude.use('sample').then((f) => { ask = f; if (f) document.body.classList.add('llm'); }, () => {});
  const shown = (p, v) => p.kind === 'bi' ? Math.round(v * 100) : Math.round((v - p.min) / (p.max - p.min) * 100);
  const unshown = (p, n) => Math.min(p.max, Math.max(p.min, p.kind === 'bi' ? n / 100 : p.min + n / 100 * (p.max - p.min)));
  const WEARS = ['なし', 'マイクロビキニ', 'ビキニ'], WEAR_COLS = ['青', '黒', '白'];
  const HEADS = { 'ヴェール': 1, '卵形': 2, '球': 3, 'なし': 0 };
  function askPrompt(text) {
    const table = T.GROUPS.map((g) => `## ${g.title}\n` + g.items.map((p) => `${p.key} | ${p.label} | ${p.kind === 'bi' ? '-100..100' : '0..100'} | ${shown(p, state.P[p.key])}${p.lo ? ` | ${p.lo} ← → ${p.hi}` : ''}`).join('\n')).join('\n');
    const z = state.meas ? T.sizes(state.meas, state.height, state.male) : null;
    return `あなたは3Dトルソ造形ツール「Michelangelo」の操作係です。古典彫刻風の成人女性のトルソ(顔・手足なし)を、スライダーで造形します。ユーザーの言葉の指示を、下の設定の変更に置き換えてください。

出力はJSONオブジェクト1つだけです。前後に文章やコードブロックを付けないでください。
{"params":{"<key>":<数値>},"preset":<体型名かnull>,"pose":<ポーズ名かnull>,"sex":<"女性"|"男性"|null>,"bust":<胸のタイプ名かnull>,"head":<"ヴェール"|"卵形"|"球"|"なし"|null>,"swimwear":<"なし"|"マイクロビキニ"|"ビキニ"|null>,"swimwearColor":<"青"|"黒"|"白"|null>,"plinth":<true|false|null>,"view":<視点名かnull>,"reply":"<何をしたかを日本語で1文>"}

ルール:
- params には変える項目だけを入れる。値は表の範囲の数値で、表の「今の値」と同じ目盛り。
- 「少し」は10前後、指定なしは20前後、「かなり」「もっと」は35前後の変化にする。「元に戻す」「標準に」は初期値を入れる。
- preset・pose・bust は先に適用され、その後 params が上書きする。使わないものは null。変えない設定も null。
- 体の印象の指示(例:「華奢に」「グラマーに」「彫刻っぽく」)は、関係する複数の項目を組み合わせて実現する。
- 造形と関係のない指示や、実在の人物の体を再現する指示には、何も変えず(params は空)、reply で短く理由を伝える。

選べる名前:
体型: ${Object.keys(presets()).join('、')}
ポーズ: ${Object.keys(POSES).join('、')}
胸のタイプ: ${Object.keys(BUSTS).join('、')}
素材は石膏のみで、変えられません。
視点: ${[...document.querySelectorAll('[data-view]')].map((b) => b.textContent).join('、')}

今の状態: 体=${state.male ? '男性' : '女性'}(体を切り替えると体型は選べる名前が変わる。男性では胸の大きさ・形と「胸のタイプ」は使えない)、水着=${WEARS[state.wear]}(${WEAR_COLS[state.wearCol]})、頭=${Object.keys(HEADS).find((k) => HEADS[k] === state.head)}、台座=${state.plinth ? 'あり' : 'なし'}${z ? `、B${z.bust.toFixed(0)} W${z.waist.toFixed(0)} H${z.hip.toFixed(0)} ${z.cup}カップ(身長${state.height}cm)` : ''}

設定の表(key | 名前 | 範囲 | 今の値 | 小さい側 ← → 大きい側):
${table}
${talk.length ? '\nこれまでの指示と結果:\n' + talk.slice(-6).map((t, i) => `${i + 1}. 「${t[0]}」→ ${t[1]}`).join('\n') + '\n' : ''}
今回の指示: ${text}`;
  }
  function applyCommand(o) { // o: the parsed answer. Unknown names and keys are ignored; values are clamped.
    let P = Object.assign({}, state.P), n = 0; const D = T.defaults(), marks = [];
    const byText = (id, name) => [...document.querySelectorAll(id + ' button')].find((b) => b.textContent === name);
    if ((o.sex === '男性' || o.sex === '女性') && (o.sex === '男性' ? 1 : 0) !== state.male) { useSex(o.sex === '男性' ? 1 : 0); const first = Object.keys(presets())[0]; P = Object.assign(T.defaults(), keep(), presets()[first]); n++; }
    if (presets()[o.preset]) { P = Object.assign(T.defaults(), keep(), presets()[o.preset]); marks.push(['#presets', o.preset]); n++; }
    if (POSES[o.pose]) { Object.assign(P, Object.fromEntries(T.POSE_KEYS.map((k) => [k, 0])), POSES[o.pose]); marks.push(['#poses', o.pose]); n++; }
    if (BUSTS[o.bust]) { Object.assign(P, Object.fromEntries(BUST_KEYS.map((k) => [k, D[k]])), BUSTS[o.bust]); marks.push(['#busts', o.bust]); n++; }
    const touched = new Set();
    for (const [k, v] of Object.entries(o.params && typeof o.params === 'object' ? o.params : {})) {
      const p = T.PARAMS.find((q) => q.key === k); if (!p || typeof v !== 'number' || !isFinite(v)) continue;
      P[k] = unshown(p, v); n++; touched.add(T.POSE_KEYS.includes(k) ? '#poses' : BUST_KEYS.includes(k) ? '#busts' : '#presets');
    }
    if (o.head in HEADS && HEADS[o.head] !== state.head) { state.head = HEADS[o.head]; $('#head').value = state.head; n++; }
    const wi = WEARS.indexOf(o.swimwear); if (wi >= 0 && wi !== state.wear) { state.wear = wi; $('#wear').value = wi; previewKey = ''; n++; }
    const ci = WEAR_COLS.indexOf(o.swimwearColor); if (ci >= 0 && ci !== state.wearCol) { state.wearCol = ci; $('#wearcol').value = ci; n++; }
    if (typeof o.plinth === 'boolean' && o.plinth !== state.plinth) { state.plinth = o.plinth; $('#plinth').checked = o.plinth; n++; }
    if (n) { clearChips(); setParams(P); for (const [id, name] of marks) if (!touched.has(id) || id === '#presets' && !touched.has('#presets')) { const b = byText(id, name); if (b) b.classList.add('on'); } }
    const vb = [...document.querySelectorAll('[data-view]')].find((b) => b.textContent === o.view); if (vb) { vb.click(); n++; }
    return n;
  }
  function addMsg(who, text) {
    const log = $('#chat-log'), m = document.createElement('div'); m.className = 'msg ' + who; $('#chat-empty').hidden = true;
    if (who === 'me') m.textContent = text; else { const d = document.createElement('div'); d.className = 'say'; d.textContent = text; m.appendChild(d); }
    log.appendChild(m); log.scrollTop = log.scrollHeight; return m;
  }
  const snap = () => ({ P: Object.assign({}, state.P), mat: state.mat, head: state.head, plinth: state.plinth, wear: state.wear, wearCol: state.wearCol, male: state.male, gen: state.gen });
  function changes(a, b) { // short labels for what an answer changed
    const out = [];
    if (a.mat !== b.mat) out.push('素材 ' + MAT_LIST[b.mat][0]);
    if (a.head !== b.head) out.push('頭 ' + Object.keys(HEADS).find((k) => HEADS[k] === b.head));
    if (a.male !== b.male) out.push(b.male ? '男性の体' : '女性の体'); if (a.wear !== b.wear) out.push('水着 ' + WEARS[b.wear]); if (a.wearCol !== b.wearCol) out.push('水着の色 ' + WEAR_COLS[b.wearCol]);
    if (a.plinth !== b.plinth) out.push('台座 ' + (b.plinth ? 'あり' : 'なし'));
    for (const p of T.PARAMS) { const x = shown(p, a.P[p.key]), y = shown(p, b.P[p.key]); if (x !== y) out.push(`${p.label} ${x} → ${y}`); }
    return out;
  }
  async function runAsk(text) {
    if (!ask || askBusy || !text) return;
    const form = $('#ask'); askBusy = new AbortController(); form.classList.add('busy');
    addMsg('me', text); const m = addMsg('bot wait', '考えています…'), say = m.firstChild, log = $('#chat-log');
    try {
      const r = await ask(askPrompt(text), { cache: false, signal: askBusy.signal });
      const t = r && r.text || '', a = t.indexOf('{'), b = t.lastIndexOf('}'); let o = null;
      try { o = JSON.parse(t.slice(a, b + 1)); } catch (e) { /* not JSON */ }
      if (!o || typeof o !== 'object') say.textContent = 'うまく読み取れませんでした。言い方を変えてみてください。';
      else {
        const was = snap(), back = code(), n = applyCommand(o), txt = typeof o.reply === 'string' && o.reply ? o.reply.slice(0, 160) : (n ? '変更しました。' : '変更はありません。');
        say.textContent = txt; talk.push([text.slice(0, 200), txt]);
        const ch = changes(was, snap());
        if (ch.length) {
          const tg = document.createElement('div'); tg.className = 'tags';
          for (const c of ch.slice(0, 8)) { const sp = document.createElement('span'); sp.textContent = c; tg.appendChild(sp); }
          if (ch.length > 8) { const sp = document.createElement('span'); sp.textContent = `ほか ${ch.length - 8}`; sp.title = ch.slice(8).join('\n'); tg.appendChild(sp); }
          const bk = document.createElement('button'); bk.type = 'button'; bk.className = 'back'; bk.innerHTML = '<svg class="i"><use href="#i-undo"/></svg>この変更の前に戻す';
          bk.onclick = () => { applyCode(back); clearChips(); flash('変更の前に戻しました'); };
          m.append(tg, bk);
        }
      }
    } catch (e) {
      if (e && e.code === 'not_granted') say.textContent = 'Claudeへの問い合わせが許可されていません。';
      else if (e && e.name === 'AbortError') say.textContent = '中止しました。';
      else say.textContent = e && e.code === 'rate_limited' ? '少し時間をおいてから試してください。' : '応答を受け取れませんでした。';
    }
    m.classList.remove('wait'); askBusy = null; form.classList.remove('busy'); log.scrollTop = log.scrollHeight;
  }
  // ------------------------------------------------------------ gallery
  // Pieces everyone has posted. One document per person (works/<their id>) holding up to 12 pieces, so each person
  // can only change their own and the owner can remove anything; likes are kept the same way (likes/<their id>).
  // Everything read back was written by other people: text goes in with textContent, codes and pictures are checked.
  let db = null, who = null, myId = null, amOwner = false, gSort = 'new', gLive = false; const gDocs = new Map(), gLikes = new Map(), MAX_WORKS = 12;
  const okThumb = (t) => typeof t === 'string' && t.length < 60000 && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(t);
  const okCode = (c) => typeof c === 'string' && c.length < 3000;
  function thumb() { // the piece as it stands on screen, small
    draw(false, { w: 720, h: 900 });
    const cv = document.createElement('canvas'); cv.width = 360; cv.height = 450; const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(canvas, 0, 0, 360, 450); dirtyDraw = true;
    const w = cv.toDataURL('image/webp', 0.72); return w.startsWith('data:image/webp') ? w : cv.toDataURL('image/jpeg', 0.72);
  }
  function allWorks() {
    const count = new Map(); for (const d of gLikes.values()) for (const k of Object.keys(d)) if (d[k] === true) count.set(k, (count.get(k) || 0) + 1);
    const out = [];
    for (const [uid, items] of gDocs) for (const it of items) {
      if (!it || !okCode(it.code) || !okThumb(it.thumb) || typeof it.id !== 'string') continue;
      const key = uid + ':' + it.id; out.push({ uid, key, id: it.id, title: typeof it.title === 'string' ? it.title.slice(0, 30) : '', code: it.code, thumb: it.thumb, t: +it.t || 0, likes: count.get(key) || 0 });
    }
    return out.sort((a, b) => gSort === 'top' ? b.likes - a.likes || b.t - a.t : b.t - a.t);
  }
  let gDrawn = 0;
  async function renderGallery() {
    const my = ++gDrawn, list = allWorks(), grid = $('#g-grid'), mine = myId && gLikes.get(myId) || {};
    const ps = who ? await who.profiles([...new Set(list.map((w) => w.uid))]) : {}; if (my !== gDrawn) return;
    grid.textContent = '';
    for (const w of list) {
      const card = document.createElement('div'); card.className = 'card';
      const th = document.createElement('button'); th.type = 'button'; th.className = 'th'; th.title = 'この作品を開く';
      const img = document.createElement('img'); img.alt = ''; img.loading = 'lazy'; img.src = w.thumb; th.appendChild(img);
      th.onclick = () => { applyCode(w.code); clearChips(); flash(`「${w.title || '無題'}」を開きました`); };
      const t = document.createElement('div'); t.className = 't'; t.textContent = w.title || '無題';
      const meta = document.createElement('div'); meta.className = 'meta';
      const by = document.createElement('span'); by.className = 'by'; by.textContent = w.uid === myId ? 'あなた' : (ps[w.uid] && ps[w.uid].name) || '名前なし';
      const acts = document.createElement('span'); acts.className = 'acts';
      if (w.uid === myId || amOwner) { const del = document.createElement('button'); del.type = 'button'; del.className = 'mini'; del.textContent = '削除'; del.onclick = () => removeWork(w); acts.appendChild(del); }
      const like = document.createElement('button'); like.type = 'button'; like.className = 'mini' + (mine[w.key] === true ? ' on' : ''); like.setAttribute('aria-label', 'いいね');
      like.innerHTML = '<svg class="i"><use href="#i-heart"/></svg>'; like.append(String(w.likes)); like.onclick = () => toggleLike(w);
      acts.appendChild(like); meta.append(by, acts); card.append(th, t, meta); grid.appendChild(card);
    }
    $('#g-note').textContent = list.length ? '' : gLive ? 'まだ作品がありません。最初の1つを投稿してみてください。' : $('#g-note').textContent;
  }
  const gErr = (e) => flash(e && e.code === 'invalid_argument' ? 'この表示では書き込めません(閲覧のみ)' : e && e.code === 'quota_exceeded' ? '保存領域がいっぱいです' : '保存できませんでした');
  let gBusy = false;
  async function postWork() {
    if (!db || !myId) { flash('この表示では投稿できません'); return; }
    if (gBusy) return; gBusy = true;
    try {
      const mineNow = (gDocs.get(myId) || []).slice();
      if (!gLive) { flash('読み込みが終わってから投稿してください'); return; }
      if (mineNow.length >= MAX_WORKS) { flash(`投稿は1人${MAX_WORKS}作品までです。どれかを削除してください`); return; }
      const title = $('#post-title').value.trim().slice(0, 30);
      mineNow.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title, code: code(), thumb: thumb(), t: Date.now() });
      await db.doc('works/' + myId).set({ items: mineNow }); $('#post-title').value = ''; flash('投稿しました');
    } catch (e) { gErr(e); } finally { gBusy = false; }
  }
  async function removeWork(w) {
    if (!db || gBusy) return; gBusy = true;
    try { const rest = (gDocs.get(w.uid) || []).filter((it) => it && it.id !== w.id); if (rest.length) await db.doc('works/' + w.uid).set({ items: rest }); else await db.doc('works/' + w.uid).delete(); flash('削除しました'); }
    catch (e) { gErr(e); } finally { gBusy = false; }
  }
  async function toggleLike(w) {
    if (!db || !myId) { flash('この表示ではいいねできません'); return; }
    if (gBusy || !gLive) return; gBusy = true;
    try { const m = Object.assign({}, gLikes.get(myId) || {}); if (m[w.key]) delete m[w.key]; else m[w.key] = true; await db.doc('likes/' + myId).set(m); }
    catch (e) { gErr(e); } finally { gBusy = false; }
  }
  function startGallery() {
    document.body.classList.add('hasdb');
    const slow = setTimeout(() => { if (!gLive) $('#g-note').textContent = 'まだ作品を読み込めていません。しばらくお待ちください。'; }, 10000);
    const dead = () => { clearTimeout(slow); $('#g-note').textContent = '作品を読み込めませんでした。'; };
    db.collection('works').onSnapshot((snap) => {
      gDocs.clear(); for (const d of snap.docs) { const v = d.data(); if (v && Array.isArray(v.items)) gDocs.set(d.id, v.items.slice(0, MAX_WORKS)); }
      if (!snap.metadata.fromCache) { gLive = true; clearTimeout(slow); } renderGallery();
    }, dead);
    db.collection('likes').onSnapshot((snap) => { gLikes.clear(); for (const d of snap.docs) gLikes.set(d.id, d.data() || {}); renderGallery(); }, () => {});
  }

  // ------------------------------------------------------------ publishing (the site outside Claude)
  // On the hosted site, a piece can be posted to the public gallery: its share code and a portrait at the current angle.
  let site = null, pubImage = null, pubBusy = false;
  async function startSite() {
    if (hosted || !/^https?:$/.test(location.protocol)) return;
    try { const r = await fetch('/api/me', { credentials: 'same-origin' }); if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return; site = await r.json(); } catch (e) { return; }
    document.body.classList.add('site'); $('#site-home').hidden = false; $('#publish').hidden = false; $('#go-export').classList.remove('primary');
    $('#publish').onclick = openPublish; $('#pub-close').onclick = closePublish; $('#pub-go').onclick = publish;
    $('#pub').addEventListener('click', (e) => { if (e.target === $('#pub')) closePublish(); });
    $('#pub-title').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) publish(); e.stopPropagation(); });
  }
  function closePublish() { $('#pub').hidden = true; pubImage = null; }
  function openPublish() {
    if (!site.user) { // sign in first, and come back to this same body
      if (!site.login && !site.mock && !site.dev) { flash('ログインは準備中です'); return; }
      location.href = (site.login ? '/auth/x/login?back=' : site.mock ? '/auth/mock?back=' : '/auth/dev?back=') + encodeURIComponent('/make#' + code()); return;
    }
    draw(false, { w: 1440, h: 1800 });
    const cv = document.createElement('canvas'); cv.width = 800; cv.height = 1000; const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, 800, 1000); dirtyDraw = true;
    const w = cv.toDataURL('image/webp', 0.84); pubImage = w.startsWith('data:image/webp') ? w : cv.toDataURL('image/jpeg', 0.84);
    $('#pub-img').src = pubImage; $('#pub').hidden = false; $('#pub-title').focus();
  }
  async function publish() {
    if (pubBusy || !pubImage) return; pubBusy = true; $('#pub-go').disabled = true;
    try {
      const r = await fetch('/api/works', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: $('#pub-title').value.trim().slice(0, 40), code: code(), image: pubImage }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { flash(d.error === 'login' ? 'ログインが切れました。もう一度ログインしてください' : d.error === 'slow_down' ? '今日の投稿数の上限です' : d.error === 'too_many_works' ? '投稿数の上限です。どれかを削除してください' : '公開できませんでした'); return; }
      location.href = '/w/' + d.id;
    } catch (e) { flash('通信できませんでした'); } finally { pubBusy = false; $('#pub-go').disabled = false; }
  }

  // ------------------------------------------------------------ share picture
  // A 4:5 portrait of the piece at the angle and size it has on screen, with the wordmark and the measurements.
  async function saveFile(blob, filename, done) {
    if (hosted) { // published page: files are saved through the platform
      if (!downloads) { flash('この表示ではファイルを保存できません'); return; }
      try { await downloads.save({ filename, data: blob }); flash(done); }
      catch (e) { flash(e && e.code === 'declined' ? '保存をキャンセルしました' : '保存できませんでした'); }
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000); flash(done);
  }
  async function picture() {
    const W = 1440, H = 1800, INK = '#1a11d9', DIM = 'rgba(26,17,217,.6)', m = 84;
    try { await Promise.all([document.fonts.load('400 60px "Barlow Condensed"'), document.fonts.load('500 20px "Barlow Condensed"')]); } catch (e) { /* system font */ }
    draw(false, { w: W, h: H });
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
    g.drawImage(canvas, 0, 0); dirtyDraw = true;
    // wordmark, top left
    const lh = 50, k = lh / 47; g.save(); g.translate(m, m - 4); g.scale(k, k); g.fillStyle = INK; g.fill(new Path2D($('#logo-path').getAttribute('d'))); g.restore();
    // measurements along the bottom, over a hairline
    const disp = '"Barlow Condensed", "Arial Narrow", sans-serif', by = H - m;
    g.fillStyle = 'rgba(26,17,217,.22)'; g.fillRect(m, by - 122, W - 2 * m, 2);
    let x = m; g.textBaseline = 'alphabetic';
    for (const [lab, id] of [['B', '#sz-b'], ['W', '#sz-w'], ['H', '#sz-h'], ['BRA', '#sz-cup']].slice(0, state.male ? 3 : 4)) {
      const v = $(id).textContent; g.font = '500 20px ' + disp; g.fillStyle = DIM; try { g.letterSpacing = '2px'; } catch (e) { /* older browsers */ } g.fillText(lab, x, by - 72);
      g.font = '400 66px ' + disp; g.fillStyle = INK; try { g.letterSpacing = '0px'; } catch (e) { /* older browsers */ } g.fillText(v, x, by); x += Math.max(g.measureText(v).width, 60) + 48;
    }
    const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
    if (!blob) { flash('画像を作れませんでした'); return cv; }
    // show it first; it goes to the clipboard only once the viewer confirms
    const dlg = $('#pic'), img = $('#pic-img'); if (img.src) URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(blob); picBlob = blob; dlg.hidden = false; $('#pic-copy').focus();
    return cv;
  }
  let picBlob = null;
  function closePic() { $('#pic').hidden = true; picBlob = null; }
  async function copyPic() {
    if (!picBlob) return;
    try {
      if (!navigator.clipboard || !window.ClipboardItem) throw 0;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': picBlob })]);
      closePic(); flash('画像をクリップボードにコピーしました');
    } catch (e) { flash('この表示ではコピーできません。「保存」を使ってください'); }
  }
  let flashTimer = 0;
  function flash(t) { const m = $('#msg'); m.textContent = t; m.classList.add('on'); clearTimeout(flashTimer); flashTimer = setTimeout(() => m.classList.remove('on'), 2200); }

  // ------------------------------------------------------------ boot
  async function loadModel() {
    const b64 = (str) => { const bin = atob(str.trim()), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8.buffer; };
    if (window.__TORSO_DATA__) return T.loadData(window.__TORSO_DATA__.meta, b64(window.__TORSO_DATA__.bin));
    const meta = fetch('data.json').then((r) => r.json());
    // the published page can only serve text files, so the binary also ships base64-encoded
    const buf = fetch('data.bin').then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => fetch('data.b64.txt').then((r) => r.text()).then(b64));
    const mt = await meta, bf = await buf; RAW = [mt, bf];
    return T.loadData(mt, bf);
  }
  let RAW = null;
  loadModel().then((model) => {
    const fm = /[#&]fine=([234])/.exec(location.hash); if (fm) state.fine = +fm[1];
    builders = [T.createBuilder(model, 1)]; MODEL = model;
    // the single-file build has no worker file beside it: it builds on the page as before
    if (window.GpuCloth && !/[#&]gpu=0/.test(location.hash)) window.GpuCloth.init().then((c) => { gpuCtx = c; if (c && cloth && !cloth.isGpu && state.mesh && state.mesh.veil) { cloth = window.GpuCloth.wrap(c, cloth, () => { veilDirty = true; }); clothAwake = true; } }).catch((e) => console.warn('WebGPU cloth unavailable:', e.message));
    if (RAW && window.Worker && !/[#&]worker=0/.test(location.hash)) startWorker(RAW[0], RAW[1]); RAW = null;
    state.dist = 1;
    const boot = location.hash.length > 1 ? location.hash.slice(1) : '';
    if (boot) state.P = T.decode(boot);
    else Object.assign(state.P, PRESETS['ヴィーナス'], POSES['コントラポスト']);
    buildUI(); syncUI(); wire();
    if (boot) applyCode(boot);
    else for (const [id, name] of [['#presets', 'ヴィーナス'], ['#poses', 'コントラポスト']]) for (const b of document.querySelectorAll(id + ' button')) if (b.textContent === name) b.classList.add('on');
    record(code());
    rebuild(1);
    document.body.classList.add('ready');
    window.__torso = { picture, state, redraw: () => { dirtyDraw = true; }, setParams, settle, busy: () => !!dirtyGeo || clothAwake || !!inFlight || wantFinal || !!(cloth && cloth.busy), cloth: () => cloth, pending: () => !!dirtyGeo || !!inFlight || wantFinal, askPrompt, applyCommand };
    try { // keep the current body across a republish of the page
      const hot = window.claude && window.claude.hot;
      if (hot && hot.snapshot) hot.snapshot(() => ({ code: code() }));
      if (hot && hot.ready) hot.ready((d) => { if (d && typeof d.code === 'string') applyCode(d.code); });
    } catch (e) { /* optional */ }
    requestAnimationFrame(frame);
  }).catch((e) => { document.body.classList.add('failed'); $('#msg').textContent = '読み込みに失敗しました: ' + e.message; $('#msg').classList.add('on'); console.error(e); });
})();
