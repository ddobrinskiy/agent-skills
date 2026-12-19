#!/usr/bin/env python3
"""Read-only planning tools for rectangular side/build.py layouts. Units are mm."""
import argparse
import csv
import json
import math
from collections import Counter
from pathlib import Path

PITCH = 23.6
DX = PITCH * math.sqrt(3) / 2


def require(condition, message):
    if not condition:
        raise ValueError(message)


def plan(args):
    steps = []
    for value, step, low, high in [(args.width, 2 * DX, 6, 24), (args.height, PITCH, 8, 42)]:
        n = min(math.floor(value / step + 1e-12), high) if args.fit else round(value / step)
        require(low <= n <= high, f"No supported size for {value} mm, range {low*step:.3f}–{high*step:.3f}")
        steps.append(n)
    w, h = steps
    x, y = 2 * DX * w, PITCH * h
    return dict(width_mm=round(x, 6), height_mm=round(y, 6),
                spare_mm=[round(args.width-x, 6), round(args.height-y, 6)],
                panels=math.ceil((2*w+1)/10) * math.ceil(h/8),
                full_sockets=w*h+(w-1)*(h-1),
                build_args=["--width", f"{x:.6f}", "--height", f"{y:.6f}"])


def read_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as src:
        return list(csv.DictReader(src))


def audit(args):
    base = args.directory
    files = list(base.glob("HSW-*.json"))
    require(len(files) == 1, "Expected one HSW layout JSON in the generated directory")
    data = json.loads(files[0].read_text())
    cells = data["elements"]
    q0, q1 = min(c["q"] for c in cells), max(c["q"] for c in cells)
    r0, r1 = min(c["r"] for c in cells), max(c["r"] for c in cells)
    require(12 <= q1-q0 <= 48 and 8 <= r1-r0 <= 42, "Unsupported grid dimensions")
    expected = {(q, r) for q in range(q0, q1+1) for r in range(r0, r1+1-q%2)}
    require(q0 % 2 == q1 % 2 == 0 and len(cells) == len(expected)
            and {(c["q"], c["r"]) for c in cells} == expected, "Incomplete or duplicate grid")
    sockets = {}
    totals, full = Counter(), Counter()
    for c in cells:
        q, r = c["q"], c["r"]
        panel = data["layers"][c["layerId"]]["name"]
        totals[panel] += 1
        interior = q0 < q < q1 and 0 < 2*(r-r0)+q%2 < 2*(r1-r0)
        require(interior == (c["type"] == "hex"), f"Wrong socket type at {q},{r}")
        if interior:
            full[panel] += 1
            sockets[q, r] = (panel, (q1-q)*DX, (r-r0+q%2/2)*PITCH)
    index = read_csv(base/"panel-index.csv")
    require(len(index) == len(totals) and set(totals) == {row["Panel"] for row in index}
            == {p.stem for p in (base/"panels").glob("*.stl")}, "Panel list mismatch")
    for row in index:
        name = row["Panel"]
        require(full[name] == int(row["Full sockets"]) and totals[name] == int(row["All cells"]),
                f"Wrong counts for {name}")
        if args.bed:
            require(all(0 < float(row[k])+2*args.brim <= limit
                        for k, limit in zip(("Width mm", "Height mm"), args.bed)),
                    f"{name} exceeds bed in saved orientation with brim")
    occupied = {}
    ids = set()
    axes = 0
    if args.positions:
        rows = read_csv(args.positions)
        require(rows, "Empty position schedule")
        for row in rows:
            x, y = float(row["from_brick_mm"]), float(row["above_top_mm"])
            q = q1 - round(x / DX)
            key = q, r0 + round(y / PITCH - q%2/2)
            label = row["ID"], row["socket"]
            require(label not in ids and key not in occupied, f"Duplicate reservation {label}")
            require(key in sockets, f"Outside full sockets at {label}")
            panel, sx, sy = sockets[key]
            require(panel == row["panel"] and math.hypot(sx-x, sy-y) <= .01,
                    f"Wrong panel or centre at {label}")
            ids.add(label)
            occupied[key] = label
            axes += row["screw_axis"] == "yes"
    result = dict(schedule_checked=bool(args.positions), panels=len(totals), full_sockets=len(sockets), reserved=len(occupied),
                  screw_axes=axes, available=len(sockets)-len(occupied))
    if args.near:
        x, y = args.near
        require(all(map(math.isfinite, (x, y))), "Invalid target")
        choices = sorted((math.hypot(sx-x, sy-y), panel, sx, sy, q, r)
                         for (q, r), (panel, sx, sy) in sockets.items() if (q, r) not in occupied)
        result["nearest"] = [dict(panel=p, from_right_mm=round(a, 2), above_bottom_mm=round(b, 2),
                                  distance_mm=round(d, 2), q=q, r=r)
                             for d, p, a, b, q, r in choices[:args.count]]
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(required=True)
    size = commands.add_parser("plan", help="Snap width and height to the native grid")
    size.add_argument("width", type=float)
    size.add_argument("height", type=float)
    size.add_argument("--fit", action="store_true", help="Stay within both maximum dimensions")
    size.set_defaults(run=plan)
    check = commands.add_parser("audit", help="Check panel inventory and optional socket reservations")
    check.add_argument("directory", type=Path)
    check.add_argument("--bed", type=float, nargs=2, metavar=("X", "Y"))
    check.add_argument("--brim", type=float, default=0, help="Extra margin per side")
    check.add_argument("--positions", type=Path, help="Reservation CSV for this layout")
    check.add_argument("--near", type=float, nargs=2, metavar=("FROM_RIGHT", "ABOVE_BOTTOM"))
    check.add_argument("--count", type=int, default=3)
    check.set_defaults(run=audit)
    args = parser.parse_args()
    try:
        if args.run == audit:
            require(args.count > 0 and args.brim >= 0 and (not args.brim or args.bed),
                    "Use a positive count and specify bed dimensions for brim checks")
        print(json.dumps(args.run(args), indent=2))
    except (ValueError, KeyError, OSError, TypeError, OverflowError, csv.Error) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
