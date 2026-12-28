---
name: hsw
description: Help David plan, find, adapt, model and fit Honeycomb Storage Wall (HSW, соты) panels, mounts, inserts and accessories. Use for grid sizing, finding free sockets, panel and mount checks, HSW tool storage, cork mounting and custom parametric shapes. Skip generic honeycomb infill and unrelated pegboard systems.
---

# Honeycomb Storage Wall

Use the [3D printing workflow](../../SKILL.md) for the requested stage. For
“How do I hang X?”, give the part names, quantities, hardware, assembly order
and any fit checks. Leave CAD, slicing and printer operations alone unless
the request calls for them.

## Default panel route (David, 2026-12-28)

For HSW wall panels, default to **C — contour tree (древовидный обход)**,
including branches on outside contours. This is David’s preference, not a
verified speed or strength rating. Do not apply it to mounts, accessories,
control samples or an explicit request for another route.

Read [G-code routing](../gcode-routing/SKILL.md). Slice in PancakeSlicer,
then postprocess offline. A slicer project alone does not reproduce C.
Use the full-panel workflow in SIMBA `40_resources/3d_printing/projects/hsw-dresser/`,
not the seven-cell coupon executable. For new source bytes, review the dialect,
profile, physical dimensions and layer dependencies before extending coverage.
Re-read each output against its own source and verify the delivered file hash.
If unsupported or verification fails, hold that panel and report why. Never
silently substitute stock G-code. Test the first joint before production.

## Choose colors

David prefers **Garden** for HSW designs (2026-12-19). Show it first in
color comparisons. Use a white PETG+ base (Spoolman #4), matte avocado
green PETG for the straight and twin inserts (#11), and matte pink PETG
for the 15° insert (#7). For other layouts, use avocado green as the main
insert color and pink as the accent.

## Find the parts

Start in the SIMBA vault under `40_resources/3d_printing/projects/`. Read the
relevant card for current decisions and physical results. Search original
filenames as well as the SolidCraft component names. For example, from the vault:

```sh
root=40_resources/3d_printing/projects
rg --files "$root/hsw-wall/printables-152592" | rg -i 'caliper|insert-with-m3'
```

| Need | Local source | SolidCraft |
|---|---|---|
| Panels and stock parts | `hsw-wall/README.md`, `stl/`, `printables-152592/` including Base STEP files | [HSW wall](https://solidcraft.sso.gnez.do/hsw-wall) |
| Cork and push-pins | `hsw-cork/README.md`, `cad/build.py`, `exports/` | [Mounts](https://solidcraft.sso.gnez.do/hsw-wall/03-mounts) and [Fit](https://solidcraft.sso.gnez.do/hsw-wall/fit) |
| Custom bracket and fit gauges | `hsw-camera-mount/README.md`, `BOM.md`, `cad/build_models.py` | [Camera mount](https://solidcraft.sso.gnez.do/hsw-camera-mount) |

The wall library groups panels in 01–02, wall mounts in 03, accessory inserts
in 04, hooks in 05, tools in 06, shelves in 07 and storage in 08–09.
Keep attribution to [RostaP’s original set](https://www.printables.com/model/152592-honeycomb-storage-wall)
(CC BY-NC 4.0). Record the source and license for each additional model.

## Size a rectangle and find available sockets

For a straight rectangle at the stock 23.6 mm pitch use [hsw.py](scripts/hsw.py)
with Python 3.10+ and the vault generator. Both use millimetres. From SIMBA:

```sh
tool="$HOME/.agents/skills/3d-printing/skills/hsw/scripts/hsw.py"
wall=40_resources/3d_printing/projects/hsw-wall
"$tool" plan 1000 1000 --fit
"$tool" audit "$wall/side" --positions "$wall/assembly/positions.csv" \
  --bed 245 205 --brim 5 --near 960.6 11.8 --count 3
```

- **Size.** Use `--fit` for hard maximums after subtracting clearances.
  Default rounding chooses the nearest pitch. Negative spare means overhang.
  For 1000 × 1000 the result is 981.03 × 991.20 mm. Keep the straight
  perimeter when David accepts the gap. Use the reported `build_args` with
  `side/build.py --out NEW_DIRECTORY`. See `assembly/Customize.md` for dependencies.
- **Check.** Audit the new directory with its own usable bed size and margin
  per side. The example uses a 5 mm brim. It checks indexed bounds in the
  saved orientation, cell counts and STL names. Verify the meshes and slice
  preview separately. The vault’s `side/verify.py` and `assembly/layout.py`
  target the saved 25-panel version only.
- **Locate.** Measure left from the right edge and up from the bottom.
  `--near` lists full sockets by distance. Supply the matching CSV to exclude
  reservations. Without it all full sockets are candidates. Use one row per
  occupied socket, including every port of a multi-cell insert. Keep unique
  ID/socket pairs and match panel and centre to 0.01 mm. Account for the
  footprint and removal path of the whole accessory before choosing a cell.
- **Install.** Read `assembly/README.md` and `assembly/joints.svg` for the
  printer corner. Start at A1 at bottom right. The current wall has 1,669
  full sockets, 91 reserved and 11 proposed screw axes. The CSV describes
  a dry fit. Replan feet, seams and fasteners after resizing. Verify the
  backing, anchor suitability and physical fit before drilling.

## Plan a custom outline

Start with [Babique’s HSW Generator](https://www.teef-babique.top/) for a
custom outline, flat perimeter, corners or cutouts. Switch to EN and start
a fresh session. Preserve an existing layout by exporting its JSON first.

1. Lay out the wall on one continuous grid. Use partial cells such as
   pentagons and trapezoids to close the outside edges. Keep full cells
   where an insert must fit. Allow for obstacles and mounting points.
2. Compare the displayed size with the target in millimetres. For a 1 m
   square, check both axes against 1000 mm. Report any difference. Adjust
   the edge geometry instead of scaling the insert sockets.
3. Assign one group to each printable panel. Check the actual bounds of
   each group, including projecting teeth, against the usable bed and brim.
   Inspect both sides of each seam. Use the group context menu to export
   an individual STL. Save the layout JSON alongside the panel files.
4. Verify the assembled outline, joint fit and panel count before quoting
   a layout. Treat automatic bed splitting and exact-size entry as unverified.
   For a dimension the grid cannot reach, model the edge trim separately.

## Choose the attachment

Trace the load from the object through the accessory, panel and wall.
Reserve separate cells for panel fasteners and accessory inserts. Check the
tool’s removal path, adjacent cells, projection from the wall and leverage.

- **Panel to backing.** Match the fastener to the backing. For cork, compare
  straight, 15° downward and twin inserts. The `-plain` files omit finger
  cutouts. A twin takes two metal push-pins. The pin model is a fit reference.
  Check cork thickness, needle penetration, removal and retention before
  hanging tools. Record physical results separately from CAD clearance.
- **Accessory to panel.** Check whether the holder plugs directly into a cell,
  needs a hollow insert or bolts to a captive nut. For calipers, pair one
  [caliper-mount.stl](https://solidcraft.sso.gnez.do/hsw-wall/06-tools) with one
  [insert-with-M3.stl](https://solidcraft.sso.gnez.do/hsw-wall/04-inserts).
  Seat the M3 nut from the rear before snapping in the insert. Check screw
  engagement, head clearance and rear protrusion against the actual stack.
  Verify jaw spacing and balance with David’s calipers.

## Make a parametric model for any shape

Offer a custom parametric option when stock parts miss the required outline,
hole pattern, spacing or clearance. Choose the simplest route that fits.

- **Configurable inserts.** Start with yanshay’s [Flexible Inserts for HSW](https://makerworld.com/en/models/552048-flexible-inserts-for-hsw-honeycomb-storage-wall#profileId-470520).
  Choose active cell positions and connector types such as hollow, covered,
  M3/M4/M5 or countersunk. Adjust clearance, tabs and removal grooves.
  Check the available controls in the current version. Use the author’s
  [clearance test](https://makerworld.com/en/models/551921) when tuning fit.
  Save the chosen parameters and output together. A print profile alone
  cannot reproduce the custom geometry.
- **Arbitrary outlines and holders.** In [SolidCraft](../solidcraft/SKILL.md)
  or [JSCAD](../jscad/SKILL.md), keep the proven mating geometry at 1:1.
  Sketch the object profile from measured dimensions. Parameterize functional
  clearance, wall thickness, depth, fastener locations and cell offsets.
  Join the custom body to the connector or bolt it to a stock insert. Vary
  the object dimensions independently of the connector. Keep the editable
  source and show the assembled part on the actual panel.

## Check fit and prepare the plate

1. Measure the selected mesh in millimetres. The local 224 × 190 panel has
   approximately 20 mm across cell flats, 23.6 mm pitch, 20.44 mm row spacing
   and 11.8 mm stagger in its reference orientation. Confirm axes after rotation.
   The socket inside `insert-empty.stl` is a different interface, about 13.4 mm
   across flats. For a mating peg, the camera project has 13.0/13.2/13.4 mm
   gauges. Check fit with the intended material and orientation.
2. Check both retention and removal. Inspect mesh clearances separately when
   the CAD interference report skips meshes. For new joints include a 1:1 Fit
   tab. Preserve current live revisions, unrelated components and matching
   attachments during edits.
3. Before slicing, apply [PancakeSlicer’s settings review](../pancake-slicer/SKILL.md#choose-settings-before-every-slice).
   Inspect panel flatness, latch layers, guide bores, nut traps, bridges and
   load direction as applicable. Verify each part and copy in the preview.
   Keep reference hardware off the bed. Check the live project before adding
   parts and preserve existing settings and placements that still fit.
4. Follow [project cards](../project-cards/SKILL.md) and [production planning](../production-planning/SKILL.md)
   for queue and scheduling decisions. A request to add a model to the bed
   authorizes plate preparation only. Obtain explicit authorization for a send
   or start and follow the parent skill’s current printer checks.
