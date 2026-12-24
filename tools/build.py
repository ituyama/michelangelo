"""Crop the MakeHuman base mesh to a torso region and pack the morph targets
needed by the editor into src/data.bin + src/data.json.

usage: python3 tools/build.py <makehuman/data dir>
"""
import sys, os, json, glob, itertools, struct
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from mh import load_obj, load_target

D = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'src')
V, F, G = load_obj(D + '/3dobjs/base.obj')
NV = len(V)
T = lambda p: load_target(f'{D}/targets/{p}.target', NV)

# ---- target list (adult only: 'young' = 25y and 'old'; never child/baby) ----
names = []
lv = ['min', 'average', 'max']
for age in ['young', 'old']:
    for m, w in itertools.product(lv, lv):
        names.append(f'macrodetails/universal-female-{age}-{m}muscle-{w}weight')
        for p in ['ideal', 'uncommon']:
            names.append(f'macrodetails/proportions/female-{age}-{m}muscle-{w}weight-{p}proportions')
        for c, f in itertools.product(lv, lv):
            names.append(f'breast/female-{age}-{m}muscle-{w}weight-{c}cup-{f}firmness')
    for e in ['caucasian', 'asian', 'african']:
        names.append(f'macrodetails/{e}-female-{age}')
    # the male body: same mesh, its own overall shapes (it has no separate breast shapes)
    for m, w in itertools.product(lv, lv):
        names.append(f'macrodetails/universal-male-{age}-{m}muscle-{w}weight')
        for p in ['ideal', 'uncommon']:
            names.append(f'macrodetails/proportions/male-{age}-{m}muscle-{w}weight-{p}proportions')
    for e in ['caucasian', 'asian', 'african']:
        names.append(f'macrodetails/{e}-male-{age}')
detail = {
    'torso': ['torso-scale-horiz-decr', 'torso-scale-horiz-incr', 'torso-scale-depth-decr', 'torso-scale-depth-incr',
              'torso-scale-vert-decr', 'torso-scale-vert-incr', 'torso-vshape-decr', 'torso-vshape-incr',
              'torso-muscle-dorsi-decr', 'torso-muscle-dorsi-incr', 'torso-muscle-pectoral-decr', 'torso-muscle-pectoral-incr'],
    'hip': ['hip-scale-horiz-decr', 'hip-scale-horiz-incr', 'hip-scale-depth-decr', 'hip-scale-depth-incr',
            'hip-scale-vert-decr', 'hip-scale-vert-incr', 'hip-waist-down', 'hip-waist-up'],
    'stomach': ['stomach-tone-decr', 'stomach-tone-incr', 'stomach-navel-in', 'stomach-navel-out',
                'stomach-pregnant-decr', 'stomach-pregnant-incr'],
    'pelvis': ['pelvis-tone-decr', 'pelvis-tone-incr'],
    'buttocks': ['buttocks-volume-decr', 'buttocks-volume-incr'],
    'breast': ['breast-dist-decr', 'breast-dist-incr', 'breast-point-decr', 'breast-point-incr',
               'breast-trans-down', 'breast-trans-up', 'breast-volume-vert-down', 'breast-volume-vert-up',
               'nipple-point-decr', 'nipple-point-incr', 'nipple-size-decr', 'nipple-size-incr'],
    'measure': [f'measure-{k}-{s}' for k in ['shoulder-dist', 'waist-circ', 'bust-circ', 'underbust-circ', 'hips-circ',
                                             'napetowaist-dist', 'waisttohip-dist', 'neck-circ', 'upperarm-circ', 'thigh-circ']
                for s in ['decr', 'incr']],
    'armslegs': [f'{s}-{k}-{d}' for s in 'lr' for k in ['upperarm-shoulder-muscle', 'upperarm-muscle', 'upperarm-fat',
                                                         'upperleg-muscle', 'upperleg-fat'] for d in ['decr', 'incr']],
    'bodyshapes': [f'bodyshapes-elvs-fem-{k}' for k in ['neat-hourglass', 'full-hourglass', 'triangle', 'invert-triangle',
                                                         'rectangle', 'apple', 'lean-column', 'diamond']] + [f'bodyshapes-elvs-man-{k}' for k in ['trapezoid', 'invert-triangle', 'rectangle', 'triangle', 'apple', 'lean-column']],
}
for d, lst in detail.items():
    names += [f'{d}/{n}' for n in lst]
names += [f'genitals/penis-{k}-{d}' for k in ['length', 'circ', 'testicles'] for d in ['decr', 'incr']]

# ---- default adult female shape, used only to decide what to crop ----
fem = V + T('macrodetails/universal-female-young-averagemuscle-averageweight')
for e in ('caucasian', 'asian', 'african'):
    fem += T(f'macrodetails/{e}-female-young') / 3
jv = {}
for f, g in zip(F, G):
    if g.startswith('joint-'):
        jv.setdefault(g[6:], set()).update(f)
jv = {k: sorted(v) for k, v in jv.items()}
J = lambda n: fem[jv[n]].mean(0)
body = [f for f, g in zip(F, G) if g == 'body']

def arm_coords(p, side):
    a, b = J(f'{side}-shoulder'), J(f'{side}-elbow')
    L = np.linalg.norm(b - a); d = (b - a) / L
    r = p - a; al = r @ d
    return al / L, np.sqrt(np.maximum((r * r).sum(1) - al * al, 0))

flag = np.zeros(NV, dtype=np.uint8)          # 1 = left arm, 2 = right arm
keep = np.ones(NV, dtype=bool)
for bit, side in ((1, 'l'), (2, 'r')):
    al, perp = arm_coords(fem, side)
    sgn = 1 if side == 'l' else -1
    isarm = ((al > 0.15) & (perp < 0.75)) | ((al > 0.6) & (fem[:, 0] * sgn > 2.2))
    flag[isarm] |= bit
    keep &= ~(isarm & (al > 0.9))
knee, hipj = J('l-knee'), J('l-upper-leg')
keep &= fem[:, 1] > hipj[1] + 0.75 * (knee[1] - hipj[1])
neck, head = J('neck'), J('head')
nd = (head - neck) / np.linalg.norm(head - neck)
keep &= (fem - head) @ nd < 0.35

quads = [f for f in body if all(keep[i] for i in f)]
used = sorted(set(i for f in quads for i in f))
joint_names = ['neck', 'head', 'l-shoulder', 'l-elbow', 'r-shoulder', 'r-elbow', 'l-upper-leg', 'l-knee',
               'r-upper-leg', 'r-knee', 'pelvis', 'spine-1', 'spine-2', 'spine-3']
jused = [i for n in joint_names for i in jv[n]]
# the male genital piece: a separate open patch whose rim lies on the pubic skin. Appended last, so body indices stay as they were.
gquads = [f for f, g in zip(F, G) if g == 'helper-genital']
gused = sorted(set(i for f in gquads for i in f))
order = used + jused + gused
remap = {o: i for i, o in enumerate(order)}
nb = len(used)
print('torso verts', nb, 'quads', len(quads), 'joint verts', len(jused))

blob = bytearray()
def put(arr):
    while len(blob) % 4: blob.append(0)
    off = len(blob); blob.extend(arr.tobytes()); return off

meta = {'nBody': nb, 'nVerts': len(order), 'nQuads': len(quads)}
meta['base'] = put(V[order].astype('<f4'))
meta['quads'] = put(np.array([[remap[i] for i in f] for f in quads], dtype='<u2'))
meta['flag'] = put(flag[used])
meta['gen'] = {'first': nb + len(jused), 'n': len(gused), 'nQuads': len(gquads), 'quads': put(np.array([[remap[i] - nb - len(jused) for i in f] for f in gquads], dtype='<u2'))}
meta['joints'] = {n: [remap[i] for i in jv[n]] for n in joint_names}
meta['targets'] = {}
sel = np.array(order)
missing = []
for n in names:
    t = T(n)
    if t is None:
        missing.append(n); continue
    d = t[sel]
    mag = np.abs(d).max(1)
    idx = np.nonzero(mag > 2e-4)[0]
    if len(idx) == 0:
        continue
    sc = float(np.abs(d[idx]).max()) / 32767
    q = np.round(d[idx] / sc).astype('<i2')
    meta['targets'][n.split('/')[-1]] = {'n': int(len(idx)), 'scale': sc,
                                         'idx': put(idx.astype('<u2')), 'd': put(q)}
print('targets', len(meta['targets']), 'missing', missing)
os.makedirs(OUT, exist_ok=True)
open(OUT + '/data.bin', 'wb').write(blob)
json.dump(meta, open(OUT + '/data.json', 'w'))
print('blob bytes', len(blob))
