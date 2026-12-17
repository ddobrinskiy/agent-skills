"""Measure one coplanar edge using a known rectangle and upright image pixels."""
import argparse
import cv2
import numpy as np


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--camera", type=float, nargs=3, required=True, metavar=("WIDTH", "HEIGHT", "FOCAL"))
    parser.add_argument("--size", type=float, nargs=2, default=(210, 297))
    parser.add_argument("--corners", type=float, nargs=8, required=True)
    parser.add_argument("--edge", type=float, nargs=4, required=True)
    args = parser.parse_args()
    w, h, f = args.camera
    a, b = args.size
    pixels = np.array(args.corners).reshape(4, 2)
    if min(w, h, f, a, b) <= 0 or not cv2.isContourConvex(pixels.astype(np.float32)):
        parser.error("Use positive dimensions and four ordered convex corners.")
    K = np.array([[f, 0, w / 2], [0, f, h / 2], [0, 0, 1]])
    ref = np.float64([[0, 0, 0], [a, 0, 0], [a, b, 0], [0, b, 0]])
    ok, r, t = cv2.solvePnP(ref, pixels, K, None)
    if not ok or t[2, 0] <= 0:
        parser.error("No valid pose.")
    H = K @ np.column_stack((cv2.Rodrigues(r)[0][:, :2], t))
    rays = np.column_stack((np.array(args.edge).reshape(2, 2), np.ones(2)))
    xy = np.linalg.solve(H, rays.T).T
    if np.any(xy[:, 2] <= 1e-10):
        parser.error("An endpoint is beyond the visible plane.")
    p, q = xy[:, :2] / xy[:, 2:]
    err = np.linalg.norm(cv2.projectPoints(ref, r, t, K, None)[0][:, 0] - pixels, axis=1)
    print(f"Length {np.linalg.norm(p-q):.2f} mm, max corner residual {err.max():.2f} px")


if __name__ == "__main__":
    main()
