---
name: pancake-slicer
description: Use David's self-hosted PancakeSlicer HTTP API to inspect projects, profiles and slicing jobs or prepare models for his MK4S.
---

# PancakeSlicer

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
