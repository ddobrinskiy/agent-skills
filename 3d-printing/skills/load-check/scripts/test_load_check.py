# /// script
# requires-python = ">=3.11"
# dependencies = ["trimesh", "shapely>=2", "numpy", "networkx", "scipy", "rtree", "manifold3d"]
# ///
"""Compare load_check with hand formulas. Run: uv run test_load_check.py"""
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
import numpy as np
import trimesh
from load_check import stress, worst


def box(x, y, z, at=(0, 0, 0)):
    b = trimesh.creation.box((x, y, z))
    b.apply_translation(np.array(at) + [0, 0, z / 2])
    return b


class Beam(unittest.TestCase):
    def test_bending_each_axis(self):
        b = box(10, 20, 100)
        for f, w in (([0, -50, 0], 10 * 20**2 / 6), ([50, 0, 0], 20 * 10**2 / 6)):
            got = stress(b, 2, 1, np.array([0, 0, 100.]), np.array(f, float), 0)
            np.testing.assert_allclose(got, [50 * 99 / w] * 2, rtol=1e-6)

    def test_same_answer_lying_down(self):
        for axis, turn in ((0, [0, 1, 0]), (1, [1, 0, 0])):
            b = box(10, 10, 100)
            b.apply_transform(trimesh.transformations.rotation_matrix(np.pi / 2, turn))
            b.apply_translation(-b.bounds[0])
            at = b.bounds.mean(0)
            at[axis] = 100
            f = np.zeros(3)
            f[2] = -50
            self.assertAlmostEqual(stress(b, axis, 1, at, f, 0)[0], 50 * 99 / (1000 / 6), 4)

    def test_axial_sign(self):
        b, at = box(10, 10, 100), np.array([0, 0, 100.])
        self.assertAlmostEqual(stress(b, 2, 50, at, np.array([0, 0, 50.]), 0)[0], 0.5)
        self.assertLess(stress(b, 2, 50, at, np.array([0, 0, -50.]), 0)[0], 1e-6)

    def test_tension_side_of_a_tee(self):
        # Flange 40x4 on top of a 4x20 web: pressing down stretches the wide top less.
        tee = trimesh.util.concatenate([box(40, 4, 100, (0, 12, 0)), box(4, 20, 100)])
        at = np.array([0, 0, 100.])
        down, any_down = stress(tee, 2, 1, at, np.array([0, -50., 0]), 0)
        up, _ = stress(tee, 2, 1, at, np.array([0, 50., 0]), 0)
        self.assertLess(down, 0.6 * up)
        self.assertAlmostEqual(any_down, up, 6)

    def test_load_in_one_plane_has_no_cut(self):
        self.assertIsNone(worst(box(10, 10, 100), 0, np.zeros(3), np.array([0, 0, 100.]), np.ones(3), 0))


def run(mesh, fixed, at, way, static=4, walls=3):
    with tempfile.TemporaryDirectory() as d:
        path = Path(d) / "part.stl"
        mesh.export(path)
        cmd = [sys.executable, Path(__file__).with_name("load_check.py"), path, f"--fixed={fixed}", f"--at={at}",
               f"--dir={way}", f"--static={static}", "--material=PETG", f"--walls={walls}"]
        got = subprocess.run(cmd, capture_output=True, text=True)
        return got.returncode, got.stdout + got.stderr


def union(*parts):
    return trimesh.boolean.union(parts)


class NoFalsePass(unittest.TestCase):
    """Cases from the Codex Astra review, 2026-12-23. Each one used to print PASS."""

    def test_load_round_a_bend(self):
        u = union(box(4, 4, 110, (-30, 0, 0)), box(4, 4, 110, (30, 0, 0)), box(64, 4, 50, (0, 0, 100)))
        code, out = run(u, "-30,0,0", "30,0,0", "1,0,0")
        self.assertNotEqual(code, 0, out)
        self.assertIn("bend", out)

    def test_short_neck(self):
        part = union(box(40, 40, 0.5), box(2, 40, 1), box(40, 40, 99.2, (0, 0, 0.8)))
        self.assertEqual(run(part, "0,0,0", "0,0,100", "1,0,0")[0], 2)

    def test_separate_body(self):
        both = trimesh.util.concatenate([box(4, 4, 100), box(40, 40, 100, (40, 0, 0))])
        self.assertEqual(run(both, "0,0,0", "0,0,100", "0,-1,0")[0], 3)

    def test_thin_column(self):
        self.assertNotEqual(run(box(2, 2, 100), "0,0,0", "0,0,100", "0,0,-1", static=100)[0], 0)
        code, out = run(box(8, 8, 100), "0,0,0", "0,0,100", "0,0,-1")
        self.assertIn("buckle", out)
        self.assertEqual(code, 1, out)

    def test_strong_part_still_passes(self):
        self.assertEqual(run(box(30, 30, 60), "0,0,0", "0,0,60", "0,-1,0")[0], 0)


if __name__ == "__main__":
    unittest.main()
