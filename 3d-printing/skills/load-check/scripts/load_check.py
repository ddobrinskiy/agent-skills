#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["trimesh", "shapely>=2", "numpy", "networkx", "scipy", "rtree"]
# ///
"""Beam-style sanity check of a printed part: does the load peel its layers apart?

All coordinates are millimetres in the frame of the mesh file. Forces are newtons.
  load_check.py part.stl --fixed 0,0,0 --at 0,12,87 --dir 0,-1,0 --static 4 --material PETG
Exit 0 = PASS, 1 = REVIEW, 2 = FAIL, 3 = the check could not run.
"""
import argparse, sys
import numpy as np
import shapely
import trimesh
from shapely.ops import unary_union

# MPa: across layers, along layers. Rough literature-level values, not tests of David's prints.
STRENGTH = {"PETG": (20, 40), "PLA": (20, 45), "TPU": (10, 20)}
KT = 3.0        # sharp inner corner, uneven layer bonding
AXES = {"x": 0, "y": 1, "z": 2}


def vec(text):
    v = np.array([float(x) for x in text.split(",")])
    if v.shape != (3,) or not np.isfinite(v).all():
        raise argparse.ArgumentTypeError("expected x,y,z")
    return v


def section(mesh, axis, level, skin):
    """Polygon of the walls in the plane, in the two remaining axes."""
    normal, origin = np.eye(3)[axis], np.zeros(3)
    origin[axis] = level
    cut = mesh.section(plane_origin=origin, plane_normal=normal)
    if cut is None:
        return None
    u, v = [i for i in range(3) if i != axis]
    to2d = np.eye(4)
    to2d[:3, :3] = np.eye(3)[[u, v, axis]]
    to2d[2, 3] = -level
    if np.linalg.det(to2d[:3, :3]) < 0:
        u, v = v, u
        to2d[:3, :3] = np.eye(3)[[u, v, axis]]
    path, _ = cut.to_2D(to_2D=to2d)
    poly = unary_union(path.polygons_full)
    if skin:
        poly = poly.difference(poly.buffer(-skin))
    return (poly, u, v) if poly.area > 1e-6 else None


def stress(mesh, axis, level, at, force, skin):
    """Largest tension and largest absolute stress on one plane, axial plus biaxial bending."""
    found = section(mesh, axis, level, skin)
    if not found:
        return None
    poly, u, v = found
    area, first, second = 0.0, np.zeros(2), np.zeros((2, 2))
    for t in shapely.constrained_delaunay_triangles(poly).geoms:
        p = np.array(t.exterior.coords)[:3]
        area += t.area
        first += t.area * p.mean(0)
        second += t.area / 12 * (p.T @ p + np.outer(p.sum(0), p.sum(0)))
    c = first / area
    inertia = second - area * np.outer(c, c)
    center = np.zeros(3)
    center[[u, v, axis]] = [*c, level]
    m = np.cross(at - center, force)
    side = np.sign(at[axis] - level)   # equilibrium of the piece that carries the load
    slope = np.linalg.solve(inertia, side * np.array([-m[v], m[u]]))
    field = side * force[axis] / area + (shapely.get_coordinates(poly) - c) @ slope
    return max(field.max(), 1e-9), np.abs(field).max()


def worst(mesh, axis, fixed, at, force, skin):
    """((stress, level) in tension, (stress, level) of any sign) over cuts between the two points."""
    a, b = sorted((fixed[axis], at[axis]))
    if b - a < 1:
        return None
    # Also cut between every pair of neighbouring vertex levels, so a short thin neck is never skipped.
    edges = np.unique(np.concatenate([[a, b], np.clip(mesh.vertices[:, axis], a, b).round(2)]))
    levels = [a + 0.05]
    for z in np.union1d(np.linspace(a + 0.05, b - 0.05, 80), (edges[1:] + edges[:-1]) / 2):
        if z - levels[-1] >= 0.15:   # finer than one printed layer adds nothing
            levels.append(z)
    cuts = [(got, z) for z in levels
            if (got := stress(mesh, axis, z, at, force, skin))]
    if not cuts:
        raise ValueError(f"no material between --fixed and --at along {'xyz'[axis]}")
    return tuple(max((got[i], z) for got, z in cuts) for i in (0, 1))


def folded(mesh, axis, fixed, at):
    """True when the two points share a level but not a cross-section: the load goes round a bend."""
    low, high = mesh.bounds[:, axis]
    found = section(mesh, axis, np.clip((fixed[axis] + at[axis]) / 2, low + 0.1, high - 0.1), 0)
    if not found:
        return True
    poly, u, v = found
    parts = list(getattr(poly, "geoms", [poly]))
    parts = [g for g in parts if g.area > 0.1 * max(q.area for q in parts)]   # ignore clip tongues
    near = [min(range(len(parts)), key=lambda i: parts[i].distance(shapely.Point(p[[u, v]]))) for p in (fixed, at)]
    return near[0] != near[1]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mesh")
    ap.add_argument("--fixed", type=vec, required=True, help="where the part is held (wall, screw, table)")
    ap.add_argument("--at", type=vec, required=True, help="where the load acts: the farthest realistic point")
    ap.add_argument("--dir", type=vec, required=True, help="direction of the load, e.g. 0,-1,0")
    ap.add_argument("--static", type=float, required=True, help="normal load in N (1 kg = 10 N)")
    ap.add_argument("--peak", type=float, help="rough handling in N; default max(5 x static, 50)")
    ap.add_argument("--material", choices=STRENGTH, required=True)
    ap.add_argument("--print-up", choices=AXES, default="z", help="mesh axis that points up on the bed")
    ap.add_argument("--walls", type=int, default=3)
    ap.add_argument("--line", type=float, default=0.45)
    a = ap.parse_args()
    mesh = trimesh.load(a.mesh, force="mesh")
    if not mesh.is_watertight:
        raise ValueError("mesh is not watertight; repair it first")
    if mesh.body_count != 1:
        raise ValueError(f"{mesh.body_count} separate bodies; pass one part, with overlapping bodies unioned")
    if a.static <= 0 or not np.linalg.norm(a.dir) or (a.peak is not None and a.peak < a.static):
        raise ValueError("need static > 0, a nonzero --dir and peak >= static")
    peak = a.peak or max(5 * a.static, 50)
    unit, skin = a.dir / np.linalg.norm(a.dir), a.walls * a.line
    low, high = mesh.bounds
    for name, p in (("--fixed", a.fixed), ("--at", a.at)):
        if (p < low - 1).any() or (p > high + 1).any():
            raise ValueError(f"{name} is outside the part {low.round(1)}..{high.round(1)}")
    print(f"part {mesh.extents.round(1)} mm, {a.material}, {a.walls} walls, load {a.static:g} N, peak {peak:g} N")
    planes = {n: worst(mesh, i, a.fixed, a.at, unit * peak, skin) for n, i in AXES.items()}
    across, along = STRENGTH[a.material]
    margins = {}
    print("up | margin | weakest cut | stress at normal load / peak | height, bed contact")
    for n, i in AXES.items():
        # Layers peel apart only in tension; compression is held to the in-layer strength.
        cases = [(along / (KT * w[1][0]), k, w[1]) for k, w in planes.items() if w]
        if planes[n]:
            cases.append((across / (KT * planes[n][0][0]), n, planes[n][0]))
        if not cases:
            raise ValueError("--fixed and --at are the same point")
        margin, k, w = min(cases, key=lambda c: c[0])
        margins[n] = margin
        feet = [section(mesh, i, s, 0) for s in (low[i] + 0.1, high[i] - 0.1)]
        contact = max(f[0].area if f else 0 for f in feet)
        kind = "ACROSS LAYERS" if k == n else "along layers"
        mark = "  <- planned" if n == a.print_up else ""
        warn = "  UNSTABLE: needs supports or a brim" if contact < 1.5 * mesh.extents[i] else ""
        print(f"{n}  | {margin:6.1f} | {k}={w[1]:.1f} {kind} | {w[0]*a.static/peak:.2f} / {w[0]:.2f} MPa"
              f" | {mesh.extents[i]:.0f} mm, {contact:.0f} mm2{mark}{warn}")
    m = margins[a.print_up]
    verdict, code = ("PASS", 0) if m >= 2 else ("REVIEW", 1) if m >= 1 else ("FAIL", 2)
    doubts = []
    if any(w is None and folded(mesh, AXES[n], a.fixed, a.at) for n, w in planes.items()):
        doubts.append("the load goes round a bend: run each arm separately, with --fixed at its own root")
    span = a.at - a.fixed
    main_axis = int(np.abs(span).argmax())
    if unit[main_axis] * span[main_axis] < 0 and abs(unit[main_axis]) > 0.3:
        thin = min(mesh.extents[i] for i in range(3) if i != main_axis)
        if abs(span[main_axis]) > 10 * thin:
            doubts.append("long thin column in compression: it can buckle, which is not calculated")
    if doubts and code == 0:
        verdict, code = "REVIEW", 1
    best = max(margins, key=margins.get)
    print(f"{verdict}: margin {m:.1f} at peak load with x{KT:g} corner factor (PASS needs 2.0)")
    if best != a.print_up and margins[best] > 1.5 * m:
        print(f"NOTE: {best} up is {margins[best]/m:.1f}x stronger here. Say so to David and give the reason for not using it.")
    for d in doubts:
        print(f"DOUBT: {d}")
    print("NOT CHECKED: clips and other flexing features, holes and screws, impact, heat, creep. Answer those by hand.")
    return code


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:  # any crash must differ from a verdict
        print(f"CANNOT CHECK: {type(e).__name__}: {e}", file=sys.stderr)
        sys.exit(3)
