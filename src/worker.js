/* Fine mesh builds off the main thread, so the page stays responsive while a body is recomputed. */
importScripts('core.js');
let model = null, builder = null;
onmessage = (e) => {
  const d = e.data;
  if (d.type === 'init') { model = Torso.loadData(d.meta, d.buf); builder = Torso.createBuilder(model, 2, d.fine); postMessage({ type: 'ready' }); }
  else if (d.type === 'fine') builder = Torso.createBuilder(model, 2, d.fine);
  else if (d.type === 'build') {
    const m = builder.build(d.P, d.opts);
    if (m.veil) m.veil = { nk: m.veil.nk, hd: m.veil.hd, hf: m.veil.hf }; // the head frame holds a function: the page rebuilds it from the two joints
    postMessage({ type: 'mesh', id: d.id, m });
  }
};
