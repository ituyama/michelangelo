import sys, numpy as np
sys.path.insert(0, 'tools')
from mh import *
D = sys.argv[1]
V, F, G = load_obj(D + '/3dobjs/base.obj')
print(V.shape, len(F), set(len(f) for f in F))
body = [f for f, g in zip(F, G) if g == 'body']
print('body faces', len(body), 'max body vert', max(max(f) for f in body))
T = lambda p: load_target(D + '/targets/' + p, len(V))
fem = V + T('macrodetails/universal-female-young-averagemuscle-averageweight.target')
for e in ('caucasian', 'asian', 'african'):
    fem += T(f'macrodetails/{e}-female-young.target') / 3
jv = {}
for f, g in zip(F, G):
    if g.startswith('joint-'):
        jv.setdefault(g[6:], set()).update(f)
for n in ['ground','pelvis','spine-1','spine-2','spine-3','spine-4','neck','head','head-2','l-clavicle','l-scapula','l-shoulder','l-elbow','l-hand','l-upper-leg','l-knee','r-shoulder','r-elbow']:
    if n in jv:
        print(n, np.round(fem[sorted(jv[n])].mean(0), 3), len(jv[n]))
bv = sorted(set(i for f in body for i in f))
print('bbox', fem[bv].min(0), fem[bv].max(0))
print(sorted(k for k in jv))
