# /// script
# requires-python = ">=3.11"
# dependencies = ["trimesh>=4.5,<5", "manifold3d>=3,<4", "scipy", "networkx"]
# ///
"""Measure nominal solid overlap at discrete poses of a validated build."""

import hashlib
import itertools
import json
import sys
from pathlib import Path

import numpy as np
import trimesh
from scipy.spatial.transform import Rotation


def pose(part, motion, t):
    mat = np.eye(4)
    mat[:3, :3] = Rotation.from_euler("XYZ", part["rotate"], degrees=True).as_matrix()
    mat[:3, 3] = part["at"]
    if motion and motion["part"] == part["id"]:
        axis = np.array(motion["axis"], dtype=float)
        axis /= np.linalg.norm(axis)
        rot = Rotation.from_rotvec(axis * np.radians(t * motion["degrees"])).as_matrix()
        pivot = np.array(motion["pivot"])
        mat[:3, :3] = rot @ mat[:3, :3]
        mat[:3, 3] = pivot + rot @ (mat[:3, 3] - pivot) + t * np.array(motion["delta"])
    return mat


def check(version, assets, root):
    solids = {}
    for part in version["parts"]:
        name = part["file"]
        path = root / name
        if (
            Path(name).name != name
            or path.is_symlink()
            or path.suffix.lower() != ".stl"
        ):
            raise ValueError("Invalid STL basename")
        if hashlib.sha256(path.read_bytes()).hexdigest() != assets[name]["sha256"]:
            raise ValueError(f"{name} changed after build")
        mesh = trimesh.load_mesh(path)
        if not mesh.is_volume:
            raise ValueError(f"{name} is not a closed oriented volume")
        solids[part["id"]] = mesh
    motion = version.get("motion")
    samples = max(11, 1 + int(np.ceil(abs(motion["degrees"]) / 20))) if motion else 1
    if samples > 721:
        raise ValueError("Split travel into shorter intervals")
    intersections = []
    for a, b in itertools.combinations(version["parts"], 2):
        moving = motion and motion["part"] in (a["id"], b["id"])
        for t in np.linspace(0, 1, samples if moving else 1):
            pair = [
                solids[p["id"]].copy().apply_transform(pose(p, motion, t))
                for p in (a, b)
            ]
            if np.any(
                np.minimum(*[p.bounds[1] for p in pair])
                <= np.maximum(*[p.bounds[0] for p in pair])
            ):
                continue
            overlap = trimesh.boolean.intersection(pair, engine="manifold")
            if overlap.is_empty:
                continue
            if not np.isfinite(overlap.volume):
                raise ValueError("Invalid intersection")
            if abs(overlap.volume) > 0.001:
                intersections.append(
                    {
                        "parts": [a["id"], b["id"]],
                        "t": t,
                        "mm3": round(float(overlap.volume), 5),
                    }
                )
    return {
        "label": version["label"],
        "solids": len(solids),
        "samples": samples,
        "intersections": intersections,
    }


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("uv run fit.py OUTPUT/manifest.json SOURCE_DIRECTORY")
    doc = (
        json.load(sys.stdin)
        if sys.argv[1] == "-"
        else json.loads(Path(sys.argv[1]).read_text())
    )
    results = [check(v, doc["assets"], Path(sys.argv[2])) for v in doc["versions"]]
    print(json.dumps(results, ensure_ascii=False))
    sys.exit(int(any(r["intersections"] for r in results)))
