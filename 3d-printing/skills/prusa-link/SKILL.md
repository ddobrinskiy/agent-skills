---
name: prusa-link
description: Inspect or operate David's Prusa MK4S through its local PrusaLink API and handle printer prompts.
---

# PrusaLink on the MK4S

PrusaLink runs on the printer, separate from Prusa Connect Local. The MK4S is at `192.168.20.177` on `nest-iot`; look up the current homelab configuration if this stops matching reality. Its username and password are in the Vaultwarden item `PrusaLink Local`. Follow the homelab `bitwarden-cli` skill and use `simba-vault use` to pass them directly to a consumer; do not print credentials, place them in command arguments, or write them to logs. The printer's LCD labels these credentials User and Password; the password can also be used as the PrusaLink API key where appropriate.

Use the bundled script on nest. It reads the current `prusa-mk4` DHCP reservation from the homelab source of truth, consumes the Vaultwarden item through `simba-vault`, and uses HTTP Digest without exposing the password in arguments or output:

```sh
scripts/prusalink.py status
scripts/prusalink.py version
```

The `status` response includes printer state, temperature, storage and active job information. PancakeSlicer also has a saved connection for `profile:mk4s-first`; `curl --noproxy '*' -fsS 'https://slicer.gnez.do/api/v1/printers/profile%3Amk4s-first/status'` verifies that integration. Inspect the live PrusaLink API before other actions. The PancakeSlicer sub-skill documents its slicing and sending API. Do not send a file or start, pause, stop or resume printing without appropriate authorization.

For detailed printer telemetry and commands, Prusa Connect Local is another path. Read `../prusa-connect/SKILL.md`, and inspect the actual device capabilities with its `get.sh /api/v1/devices/DEVICE_ID/capabilities`. The MK4S exposes `core.command.dialog_action` with `dialog_id` and `button`; these must come from the current reported prompt, not guesses. A plate detection or loadcell warning can require a physical check: never bypass it or claim the sheet is present from telemetry alone. If David has authorized a retry and the exact prompt offers one, inspect current printer state and choose only the offered retry action; verify the result and avoid duplicating a print that already started.

A successful network request does not prove first-layer adhesion or print quality. Track the actual job identity and progress when monitoring an authorized print.
