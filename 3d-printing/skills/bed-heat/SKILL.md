---
name: bed-heat
description: Heat only the MK4S print bed to dry filament (no homing or motion), with an adjustable timer (8 h default).
---

# Bed-only heat on the MK4S

Drying filament in a cardboard box with holes on the print bed: the printer
must heat the bed only and stay where it is. Do not home or move the axes — the
box sits on the bed, so a G28 or any park move would push the nozzle into it.

## Default dry position

`scripts/dry_position.json` holds the default position for drying, read from
the printer's current XYZ through PrusaLink (`--use-current` saves the printer's
current position as the new default). Current default: X250.0 Y170.0 Z220.0.

Every run reads the printer status and live XYZ and refuses unless the state is
`IDLE`, `FINISHED` or `STOPPED` and the live position matches the saved default within
0.5 mm — heating happens where the head is parked; the script never moves it.
If the printer stands elsewhere (for example after a print), move the head to
the default dry position, or run `--use-current` to make the current position
the new default. `--show-default` prints the saved default without touching the
printer.

## Run it

Use the bundled script on nest (PrusaLink status via `../prusa-link/scripts`,
send through PancakeSlicer's printer connection `profile:mk4s-first`):

```sh
scripts/bed_heat.py                 # PETG, 65 C, 8 h — starts the heating job
scripts/bed_heat.py --hours 6       # any timer, hours (max 24)
scripts/bed_heat.py --temp 70       # other bed target
scripts/bed_heat.py --gcode-only    # write the G-code locally, do not send
scripts/bed_heat.py --use-current   # save the printer's current XYZ as the new dry default and run
scripts/bed_heat.py --show-default  # print the saved default dry position
```

The script saves the G-code, plan and transfer/verify JSON under
`~/.local/state/3d-printing/bed-heat-<timestamp>/`, sends the exact bytes with
`start=true`, then polls PrusaLink until the printer is heating with
`target_bed` set and the axes are unchanged.

## What the G-code does

- `M862.6 P"Input shaper"` marks the file as input-shaping compatible. Without
  it the MK4S shows dialog 26803 «G-code incompatibilities detected — Not sliced
  for Input Shaping» (`ATTENTION`, buttons Abort/Print) and waits for a press.
  Clear such a dialog with `core.command.dialog_action` (button `Abort`).
- `M86 S<duration + 900>` extends the safety timer past the planned end; the
  default 30-minute idle cutoff would otherwise turn the bed off.
- `M140 S<temp>` then `M190 S<temp>` sets the bed target and waits.
- Dwell slices of `G4 S600` (10 min), each followed by `M140 S<temp>` and an
  `M117` remaining-time line, so the printer stays busy and the screen updates.
- `M140 S0` ends the heat; the file then ends — the printer goes to `FINISHED`
  and the bed cools on its own.
- No `G28`, no `G1`, no nozzle heat, no `M84`. Never add `M104`/`M109`:
  drying PETG heats the bed only, nozzle target stays 0 (its reported temp can
  still rise passively from the hot box air — that is not nozzle heating).
- Do not add `M190 S0` after `M140 S0`: it waits for the cool-down and parks the
  job at 96 % while the bed is already off (observed on MK4S firmware 8.0.3).
- The file has no motion, but the MK4S firmware itself lifts the Z carriage about
  20 mm when a job ends (observed 180 → 200 → 220 mm, capped at the 220 mm max).
  Heating runs at the start position read before upload; leave headroom above
  the box, or move the head to a safe height before starting.

Temperatures for a box on the bed: PETG 65 C default (60–70 C OK, 4–8 h);
PLA 45–50 C; TPU 50–60 C; ABS/ASA 70–80 C. The sheet: prefer the textured sheet
or none; the smooth sheet is fine at 65 C. Cardboard box with holes gives
airflow; check the printer periodically.

## Limits and safety

- Only start a heating job when the printer is `IDLE`/`FINISHED` and David
  expects the bed to be hot; an 8-hour run is unattended heat — verify the box
  and surrounding area are clear and the printer is not covered.
- Stop early from the printer screen (Stop) or cancel the job in Prusa Connect;
  the script does not provide a stop path.
- If a printer dialog appears, read it with Prusa Connect Local (`../prusa-connect/`)
  and do not bypass prompts that need a physical check.
