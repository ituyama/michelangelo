"""MakeHuman asset loading helpers (base mesh + targets, CC0 assets)."""
import os, numpy as np

def load_obj(path):
    verts, faces, groups, g = [], [], [], None
    with open(path) as f:
        for line in f:
            if line.startswith('v '):
                verts.append([float(x) for x in line.split()[1:4]])
            elif line.startswith('g '):
                g = line.split()[1]
            elif line.startswith('f '):
                faces.append([int(t.split('/')[0]) - 1 for t in line.split()[1:]])
                groups.append(g)
    return np.array(verts, dtype=np.float64), faces, groups

def load_target(path, nverts):
    d = np.zeros((nverts, 3))
    if not os.path.exists(path):
        return None
    with open(path) as f:
        for line in f:
            if not line.strip() or line[0] == '#':
                continue
            p = line.split()
            d[int(p[0])] = [float(p[1]), float(p[2]), float(p[3])]
    return d
