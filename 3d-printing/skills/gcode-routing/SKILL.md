---
name: gcode-routing
description: Compare travel paths and verify labelled print trials.
---

# G-code routing experiments

Use for “the nozzle jumps around”, змейка, seam choices, contour trees or a request to test an optimized toolpath. Use [PancakeSlicer](../pancake-slicer/SKILL.md) for the source slice. This is offline postprocessing, not a slicer feature. For honeycomb also read [HSW](../hsw/SKILL.md). For cards and queue actions load SIMBA’s `.agents/skills/print-queue/SKILL.md`; keep queue rules there.

## Measure before changing anything

1. Identify the actual file, model revision, printer, nozzle, material and profile. Save the original bytes, SHA-256, request and slicer result. A matching filename alone does not establish byte identity. Do not disturb a live print.
2. Separate extrusion, wipe, XY travel, lift, retract/prime and heating. State what counts. For the HSW fixture count intra-layer non-extruding XY moves excluding wipes. Count retract events, not every negative E command in a wipe. Report long moves separately, e.g. over 50 mm. Compare like with like.
3. Try stock order, alternating rows in both orientations, nearest **endpoint** and local reinsertion. A snake through cell centres can increase travel. Model acceleration and braking, corner speeds, stops at branch points and retraction overhead. A shorter path need not be faster. Separate simulation, source-slicer ETA and observed wall time; stale M73 values do not measure postprocessing gains.

## Test a contour tree

- Split by layer and actual extrusion continuity. Preserve layer entry/exit and dependencies such as support before bridges. Retain the original when a proposed order violates them. Reject unknown motion modes rather than silently dropping commands.
- A: unchanged export. B: leave outside contours intact; branch only on eligible internal paths. C: allow external branches as a separate experiment. Do not change extrusion speeds in the same trial.
- In the HSW reference, connect nearby vertices on distinct paths by shortest gap first. Use a forest to avoid cycles. Only a near-closed path may become a child. Enter it at the chosen vertex, traverse it once in its original direction, travel back without extrusion and resume the parent. Use the actual endpoint, not an assumed perfect closure. Do not duplicate plastic along a return edge.
- Reference tolerances only: closure ≤0.06 mm, gaps 0.15–0.75 mm. Re-evaluate against line width, nozzle clearance and unsupported crossings. The reference also changes wipe/lift strategy, so it tests a travel policy, not ordering alone.

## Make the samples identifiable

David wants a permanent printed A, B or C that stays attached when lifted from the sheet. Use the same peripheral cell on all samples. Fuse a thin floor into the surrounding walls and union the raised glyph into that floor. Do not leave a loose letter on the bed. Keep the centre socket free for the same insert. For HSW use seven full-height cells without scaling. Check a single watertight connected body, cross-sections and the **sliced** glyphs, not just the STL.

For the 0.20 + 0.28 mm layer schedule, a 0.76 mm floor plus 0.56 mm relief spans five layers. Leave these layers untouched. Recalculate for other profiles. Slice each letter separately. Compare B and C to their **own** raw exports because glyphs can change slicing order. For a strict timing comparison also process the same unlabelled geometry offline under all policies.

## Verify the written files

- Independently replay each output. Compare the multiset of directed extrusion moves per layer, including start/end, G2/G3 centres and direction, E, feed, acceleration and feature type. Check units, XY/E modes, resets, heater commands, first layers, object boundaries and end sequence. Validate bounds, Z returns, balanced retract/prime and peak volumetric flow. Use arc length, not chord length. Leave headroom if rounding exceeds the material limit.
- Reject missing extrusion, altered arcs or missing primes. A matching extrusion audit does **not** prove collision freedom, adhesion, seam quality or fit. Inspect the actual travel overlay and test a small coupon under supervision before a full plate.
- Retain the three distinct final files and their hashes alongside the sources. A PancakeSlicer project reproduces the source slice, **not** custom postprocessing. Check that the selected job resolves to the audited bytes. Never substitute a fresh stock slice for a missing optimized file. Preparing files does not authorize starting a print.
- Record time from first extrusion to finish separately from setup. Check strings, blobs, seams, nozzle contact, insertion, play and removal. Stop on contact or detachment. Do not claim a speedup or load rating from simulation.

## Reproduce the HSW fixture on nest

Use `terminal` in a fresh directory. The source of truth is the SIMBA project, not a second copy of the optimizer here. This replay never sends anything to the printer.

```bash
set -eu
project="$HOME/simba/40_resources/3d_printing/projects/hsw-routes"
inputs="$HOME/.local/state/3d-printing/hsw-routes-v2"
work=$(mktemp -d)
cd "$work"
cp "$project/route.py" "$project/verify.py" "$project/test_route.py" "$project/marks.py" .
for m in A B C; do cp "$inputs/$m.raw" .; done
uv run --no-project python route.py
uv run --no-project python verify.py
uv run --no-project python -m unittest -v
uv run --no-project --with pillow python marks.py
for m in A B C; do cmp "HSW7-$m.gcode" "$inputs/HSW7-$m.gcode"; done
printf 'Inspect %s/marks.png and %s/audit.json\n' "$work" "$work"
```

Expect the three labelled files to match byte for byte. Inspect `marks.png` for distinct attached glyphs and check the layer counts in the output. The fixture accepts only three reviewed hashes and a specific G-code dialect. Do not disable assertions, replace the hash allowlist to force acceptance or run it on a full panel. New exports require a new parser review and regression tests.
