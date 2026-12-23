---
name: load-check
description: Mandatory sanity check before slicing any 3D-printed part - will the real load peel its layers apart, does the orientation fit the load, will it stand on the bed. Use when choosing or defending a print orientation, for hooks, holders, brackets, clips, shelves, legs, handles and adapters, and when David asks whether a part will hold.
---

# Load check

Run this for every part before you choose its orientation and before you slice (David, 2026-12-23).
Layers are weak when pulled apart. The usual failure is a hook or bracket that snaps at its root.

## Step 1. Does the part carry a load?

Answer from its use, not from its name. If any answer is yes, or you are not sure, go to step 2.

- Does something hang on it, stand on it, pull it, twist it or clamp it?
- Does it stick out from a wall, a table or another part?
- Does a piece of it bend during use or assembly (clip, latch, spring)?
- Does a screw, magnet or tool push on it?
- Would its failure drop something, hurt someone or damage a device?

All no (a bin on a table, a label, a fit gauge): write `load_check: "none: <why>"` in the plate and stop.

## Step 2. Name the load

Write these down. Ask David only when a wrong guess would change the result.

1. **Fixed point**: where the part is held.
2. **Load point**: the farthest place where the load can realistically act, not the average.
3. **Direction** of the force **in use**. Rotate the picture from the bed to the wall in your head: "up" on the bed is often "away from the wall" in use.
4. **Normal load** in newtons (1 kg = 10 N). The script adds rough handling: 5 times the load, at least 50 N.

For a bent part (U, L or Z shape) do one run per arm. Put the fixed point at the root of that arm and the load where the next arm pulls on it.

## Step 3. Run the script

Give it the bare part, without sacrificial supports, in millimetres of the mesh file:

```sh
scripts/load_check.py part.stl --fixed 0,0,0 --at 0,12.5,87.5 --dir 0,-1,0 \
  --static 4 --material PETG --walls 5 --print-up z
```

It compares all three print directions. Read the `<- planned` row and the verdict.

| Verdict | Do this |
|---|---|
| PASS (margin 2 or more) | Continue to step 4. |
| REVIEW (1 to 2, or a `DOUBT` line) | Resolve the doubt, improve the part (step 5) or show David the numbers and get his yes. |
| FAIL (below 1) | Do not slice it for use. Improve the part. |
| CANNOT CHECK | Fix the input. This is not a pass. If it still fails, tell David that the load is unchecked. |

`UNSTABLE` means the part touches the bed too little for its height. Look at the first layer and add support, a brim or another orientation.

## Step 4. Check by hand what the script cannot see

- **Clips and latches**: the layers must run along the bending tongue. If they cross it, it snaps. A clip and a beam can need different orientations. Say which one you favoured.
- **Screw holes and thin necks**: is the smallest section between the fixed point and the load really in the mesh cut?
- **Heat and time**: PLA creeps under constant load and softens near 55 °C. Use PETG for constant load.
- **People, vehicles, mains voltage, heavy things overhead**: the script is not enough. Stop and ask David.

## Step 5. Improve in this order

1. Fillet or ribs at the root. This keeps the orientation.
2. More walls or a thicker root. Infill helps little.
3. Another orientation, if clips and bed contact allow it.
4. Two parts, each printed along its own load. Then check the joint too.

## Step 6. Record and report

Put one line in the plate of the project card:

```yaml
load_check: "PASS: 4 Н на краю 87 мм, рывок 50 Н, запас 2,4; слои поперёк изгиба, выбраны ради защёлок"
```

Allowed forms, checked by a hook:

- `none: <why no load>`
- `PASS: … рывок <N> Н … запас <margin, 2 or more> …`
- `REVIEW: … запас <margin> … Давид согласен YYYY-MM-DD`, only after he said yes in the chat.

Copy the margin from the script output. Never write a number you did not get from it. The SIMBA queue check rejects a live plate without this line.
After any change of model, orientation, material or walls, run it again.

Tell David three things: whether the load pulls across the layers, the margin, and what stays unchecked.
Never call an orientation "optimal" without naming what it is worse at. If the load does pull across the layers, say so first.
Say "estimate", not "it will hold": the strength values are typical figures, not tests of his prints.
For a part that matters, propose a physical test: hang 5 times the normal load for a few minutes, low above the floor, then inspect the root.

## Worked example

Headphone holder (P086): 80 mm shelf on four wall latches, printed latches down. The load does pull across the layers at the root.
Normal stress is 0.2 MPa and a 50 N jerk gives 2.7 MPa, so the margin is 2.4: PASS. On its side the shelf is stronger, but it stands on one line
and the layers cross the 0.8 mm latches. The honest report is "a compromise: weakest direction for the shelf, large margin, right for the latches".

`scripts/test_load_check.py` compares the script with hand formulas. Run it after any edit.
