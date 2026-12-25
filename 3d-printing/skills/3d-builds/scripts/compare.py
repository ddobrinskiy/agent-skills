# /// script
# requires-python = ">=3.11"
# dependencies = ["trimesh>=4.5,<5", "manifold3d>=3,<4", "scipy", "networkx"]
# ///
"""Precompute signed differences in assembled, zero-travel world coordinates."""
import base64
import json
import sys
from pathlib import Path
import trimesh
from fit import pose

def assembly(v):
    solids = [trimesh.load_mesh(Path(sys.argv[1]) / p['file']).apply_transform(pose(p,None,0))
              for p in v['parts']]
    if not all(m.is_volume for m in solids):
        raise ValueError('Comparison needs watertight solids')
    return trimesh.boolean.union(solids,engine='manifold') if len(solids)>1 else solids[0]

def encoded(a,b):
    mesh=trimesh.boolean.difference([a,b],engine='manifold')
    return dict(mm3=round(float(mesh.volume),3) if not mesh.is_empty else 0,
                data=base64.b64encode(mesh.triangles.astype('<f4').tobytes()).decode())

current,prior=map(assembly,json.load(sys.stdin))
print(json.dumps(dict(added=encoded(current,prior),removed=encoded(prior,current))))
