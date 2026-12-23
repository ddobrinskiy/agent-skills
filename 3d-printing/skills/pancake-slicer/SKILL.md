---
name: pancake-slicer
description: Use David's self-hosted PancakeSlicer HTTP API to inspect projects, profiles and slicing jobs or prepare models for his MK4S.
---

# PancakeSlicer

Use this service for every plate, including fit tests and reprints. Use its API or UI for slicing, preview, estimates and authorized sends. Use David’s confirmed loaded material for temperature selection. Treat spool mapping as advisory and reconcile inventory separately. Do not silently switch to another slicer or install one when a command is missing.

The service is `https://slicer.gnez.do` on nest, private to LAN and permitted tailnet clients; its `.sso.gnez.do` hostname must not be used. The live API contract is `/api/v1/openapi.json`. The service on nest also listens at `http://127.0.0.1:18668`, but use the HTTPS name for normal scripts. Its browser project list includes `3DBenchy` (`01M9K51ZXDXVVN984FFTJW1WYJ`).

Use the scripts in `scripts/` for the HTTP API, independently of Prusa Connect. They require curl and jq, have no Vaultwarden dependency, and default to `https://slicer.gnez.do`; override `PANCAKE_URL` with an HTTPS origin when needed.

```bash
scripts/get.sh /projects
scripts/get.sh /library
scripts/get.sh /slices
scripts/get.sh /slices/JOB_ID
scripts/upload.sh /path/to/model.stl
scripts/slice.sh /path/to/model.stl
scripts/post.sh /slices /path/to/slice-spec.json
scripts/download.sh /slices/JOB_ID/gcode /path/to/output.gcode
```

`upload.sh` uploads a model and returns its SHA-256. `slice.sh` prepares one model at the bed center using the specific sample PLA profiles listed below; it submits a slicing job and returns its ID, but never starts a physical print. Check that the profile matches the actual printer and material before using it. `post.sh /slices` accepts a JSON file or `-` for stdin. Inspect `/api/v1/openapi.json` for the current spec, poll the job to completion, and verify G-code and preview before printing. POST endpoints can change state; `/printer-sends` and printer control require user authorization. A generic API wrapper does not authorize actions.

The tested starter profiles are printer `profile:mk4s-first` (MK4S 0.4, High-flow Off), filament `profile:sample-pla-215` (215 °C, 8 mm³/s), process `profile:starter-draft` and slot `slot:mk4s-first`. The 190–215 °C range applies to David's initial sample, not all PLA; verify the current filament and nozzle before choosing a profile. Start with planar slicing. Reference the real working upload/slice example in `/home/david/homelab/modules/pancakeslicer/pancakeslicer.md` or the deployed API schema; do not assume project state or IDs remain unchanged.

PancakeSlicer 0.5.14 also contains a CLI. On nest, `sudo podman exec pancakeslicer /app/engine/orca-webapp-server version` checks the binary; the HTTP API scripts above avoid needing sudo. Do not use printer-control commands without authorization.

## Load check comes first

Do not submit a slice for a part until `../load-check/SKILL.md` gives `none`, PASS or a REVIEW that David accepted.
A downloaded model's default orientation is not evidence. (David, 2026-12-23)

## Scheduled prints

Test with the live preflight data and only the printer send mocked. Separately test an expired slice, stale and unavailable tracker, IDLE with confirmed clearance, changed prior job, busy printer, pending transfer and duplicate attempt. Do not substitute ideal spool and readiness values for the live test. Test the independent Codex worker and Herdr parent delivery path separately. Follow the [global follow-up procedure](../../SKILL.md#filament-and-follow-up-responsibility-david-2026-12-17) through the terminal job result.

Follow the [overnight workflow](../../SKILL.md#scheduled-and-overnight-prints) for authorization, readiness, duplicate prevention and follow-up. PancakeSlicer 0.5.14 expires finished jobs after two hours by default (`--job-ttl`, `ORCA_WEB_JOB_TTL`). A saved project can outlive its slice. Never make a scheduled start depend on a live slice ID.

- At preparation, download the reviewed G-code with `scripts/download.sh /slices/JOB_ID/gcode PATH`. Use a unique filename for the plate. Save it in a private persistent directory on nest with its SHA-256, slice result, preview, exact request, input files, profile snapshots, target printer and prior job ID. Use the saved result for estimates.
- At start, verify the saved bytes against the original digest. Send those same bytes through PancakeSlicer’s file endpoint. Use the saved connection’s `printer` field, URL-encoded as a path segment. A missing or expired slice (404/410) does not block this path. If the local file is unavailable, recover a matching copy or re-slice from the saved inputs and verify the profile, toolpaths and preview again. Never send a file that fails verification.
- For an authorized start after preflight, use `POST /api/v1/printer-connections/{printer}/files?name={encoded_filename}&start=true` with `Content-Type: application/octet-stream` and the raw G-code body. Do not use the JSON `post.sh` wrapper or automatic HTTP retries. A dry run must mock this request. Even `start=false` uploads a file.
- Save the transfer ID and the new job ID returned by this endpoint. Match `/printer-sends` by transfer ID, printer, filename and time. The original slice ID can differ. Confirm actual printing with Prusa Connect. A lost response requires reconciliation before any further attempt.

## Pauses for inserts and pause instructions (2026-12-18)

When a plate needs a manual pause (magnets, nuts, inserts), add the pause instruction to
the G-code comment after `M601`, for example:

```gcode
M601 ; Вложи 3 магнита 5×2 мм в три кармана заподлицо и продолжи печать.
```

Print Plan watches Prusa Connect `PAUSED` for the active slot and sends a Telegram message
`3D print на паузе: <plate>.` followed by this instruction line. It reads `M601`, `M600`,
`M0` and `M1`; if the pause line has no comment it falls back to the preceding `M117`.
With several pauses it chooses the one nearest the printer's `M73` progress. Put the
instruction in the pause comment in the language David reads (Russian), keep it to one
short sentence, and verify the pause is before the layer that covers the pocket and that
the executed pause appears once in the G-code. For an Orca layer-change macro the
zero-based layer condition worked as `{if layer_num == 15}M601 ; ...{endif}` for a pause
after layer Z = 3.0 mm; always inspect the generated G-code and confirm the layer.

## TPU and SolidCraft exports (2026-12-17)

- TPU profile: `profile:mk4s-kingroon-tpu95a-black` (product Generic TPU 95A; 230 °C, bed 50 °C, 3.5 mm³/s). Its `filament_type` is `FLEX`: the MK4S firmware calls every flexible filament FLEX, and a G-code with `filament_type = TPU` stops the print with dialog 26805 (Change / Ok / Abort) even when FLEX is loaded.
- A slice fails with `profile_unresolved` when the printer slot holds another filament. Set `slot:mk4s-first` to the loaded filament profile through `PUT /library` (body: `operationId`, `expectedRevision`, complete `document`).
- PancakeSlicer rejects geometry-only 3MF exports from SolidCraft (`model has no vertices`). Convert them to STL first, for example `uv run --with trimesh --with lxml --with networkx` and `trimesh.load(path, force="scene").to_geometry().export("part.stl")`. Check body count and extents before slicing.
