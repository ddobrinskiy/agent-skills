---
name: prusa-connect
description: Read David's self-hosted Prusa Connect Local printer status and storage using short scripts that obtain credentials from Vaultwarden.
---

# Prusa Connect Local

On nest, use the scripts in this directory. They read the SOPS-managed API key from `/run/secrets/prusa-connect-api` without putting it in the command line. No login or password handling is needed in the calling shell. Status scripts return filtered JSON; the generic scripts return the API response.

```bash
~/.agents/skills/3d-printing/skills/prusa-connect/scripts/status.sh
~/.agents/skills/3d-printing/skills/prusa-connect/scripts/preflight.sh
~/.agents/skills/3d-printing/skills/prusa-connect/scripts/devices.sh
~/.agents/skills/3d-printing/skills/prusa-connect/scripts/get.sh /api/v1/devices
~/.agents/skills/3d-printing/skills/prusa-connect/scripts/post.sh /api/v1/example /path/to/body.json
```

`status.sh` shows connection, print state, progress, temperatures and position; `preflight.sh` adds model, nozzle, material and storage; `devices.sh` lists device identities and states. `get.sh` and `post.sh` call other `/api/v1/` endpoints; POST changes state and requires authorization appropriate to the action. The default MK4S is on nest. Override `PRUSA_DEVICE_ID`, `PRUSA_CONNECT_URL` or `PRUSA_API_TOKEN_FILE` if needed. Do not put credential values in environment variables, arguments or output.

## Create or rotate the API key

Open `https://prusa.gnez.do/settings/tokens` in the browser, authenticate with the local account from Vaultwarden using the homelab `bitwarden-cli` skill, and choose **New credential**. Name it for its consumer, select **Operate**, and set **365** days, as David requested. The key is displayed only once. Transfer it directly from the browser to the SOPS process over stdin, never through chat, logs, arguments or a shell variable visible to other users. In a homelab task worktree, encrypt it with `sops encrypt --input-type binary --output-type json --filename-override secrets/prusa-connect-api.sops` reading stdin and write the encrypted output to `secrets/prusa-connect-api.sops`. Follow `/home/david/homelab/.agents/skills/homelab-sops/SKILL.md`, the existing creation rule and sops-nix declaration. Verify a read-only request with the new key before revoking an old key. Keep permissions restricted to David and apply the homelab deployment workflow for durable activation. The current key expires 2027-12-11.

The status scripts poll the API; they do not prove first-layer adhesion or print quality. Consult the current homelab documentation before making service changes. Do not start, pause or stop a print unless the user has authorized the action.

## Printer dialogs (2026-12-17)

Read the dialog from `get.sh /api/v1/devices/DEVICE_ID` (`/dialog/id`, `/dialog/code`, `/dialog/buttons`). To press a button, `post.sh /api/v1/devices/DEVICE_ID/commands BODY` with
`{"verb":"core.command.dialog_action","args":{"dialog_id":"<id as string>","button":"<one of /dialog/buttons>"},"key":"<random 32 hex>"}`.
Press only a button David chose for that exact dialog, and re-read the dialog id first. Known code: 26805 = filament type in G-code differs from the loaded type.
