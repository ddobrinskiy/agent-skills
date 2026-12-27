---
name: 3d-printing
description: Help David find models, prepare and run prints, and troubleshoot his 3D-printing workflow. Route each task to the appropriate specialist instructions.
---

# 3D printing

For wall organizers, assume David will print the board and the accessories. Include SKÅDIS-compatible systems with printable panels. (David, 2026-12-15)

For Honeycomb Storage Wall (HSW, «соты»), read [the HSW subskill](skills/hsw/SKILL.md) before choosing panels, fasteners, custom inserts or tool holders.

Use PancakeSlicer for every print workflow, including test pieces, full plates, profile selection, previews, time and material estimates, G-code generation and printer sends. Load `skills/pancake-slicer/SKILL.md` before preparing any print. If a capability is missing, report the limitation and keep the work in PancakeSlicer unless David explicitly requests another slicer. (David, 2026-12-13)

David uses a Prusa MK4S and prefers a browser-based, self-hosted workflow. The network hostname may say `prusa-mk4`; select the MK4S printer profile when slicing. Do the searching, downloading and preparation yourself when access permits; do not make him operate a website merely because it is convenient for the agent. Ask him for physical steps such as loading filament, clearing the bed and confirming printer prompts.

## New part workflow (David, 2026-12-18)

Making or preparing a new part means **three deliverables**, not one:

1. **Interactive 3D artifact** — use [3D Builds](skills/3d-builds/SKILL.md) for physical design reviews and revisions. Keep the source in the project folder. Publish each artifact separately via `nest-share --private --scripts` on files.gnez.do and link it from the card.
2. **SolidCraft project** — the editable parametric model in SolidCraft Live, with the complete object and a Fit tab when there are mating fits (`skills/solidcraft/SKILL.md`). Attach print files, preview and editable source to the matching revision.
3. **Slice and queue** — slice the full printable plate in PancakeSlicer, save the request/G-code/slice, and put the plate into the queue through the project card (`skills/project-cards/SKILL.md`, `skills/production-planning/SKILL.md`): `status: ready`, `want: now` when David asked to queue (only David sets `now` otherwise), plate `state: todo` with `file`, `slice`, `request`, `est_min`, `grams`, `material`, `spool`.

A render or a SolidCraft model alone is not finished work. Do not report the part done until the queue card is written and Print Plan sees it (or David explicitly stopped at the sketch/CAD stage). Never keep a separate queue list: `Print Queue.base` and Print Plan read project cards.

- **Before choosing an orientation or slicing any part, including downloaded models and re-slices: run the load check in `skills/load-check/SKILL.md`.** Do it even when the part looks simple. (David, 2026-12-23)
- What is printed, what waits and what David wants now; where project files and cards live: read `skills/project-cards/SKILL.md`. Update the card after every download, slice and print.
- When to print, free windows from the family calendar, the weekly plan (MPS/FCS) and the Telegram topic «3D-печать»: read `skills/production-planning/SKILL.md`.
- Searching Printables, evaluating models, downloading files and verifying them: read `skills/printables-browse/SKILL.md`. Use `browse` first.
- Heating only the print bed to dry filament in a box on the bed (no homing or motion, timer default 8 h, PETG 65 °C): read `skills/bed-heat/SKILL.md` inside this skill.
- Monitoring the printer or accessing Prusa Connect Local: read `skills/prusa-connect/SKILL.md` inside this skill.
- Printer-local PrusaLink access and prompts: read `skills/prusa-link/SKILL.md` inside this skill.
- Browsing projects or slicing on the self-hosted PancakeSlicer: read `skills/pancake-slicer/SKILL.md` inside this skill.
- For excessive travel, retractions, custom G-code or labelled A/B/C trials, read [G-code routing experiments](skills/gcode-routing/SKILL.md).
- Reconstructing a room or object from video, scaling from reference sheets, and checking dimensions: read `skills/video-to-3d/SKILL.md`.
- Quick interactive 3D sketches in one HTML file (Three.js, savcity palette, object callouts, true dimensions, transparent walls): read `skills/browser-3d-sketch/SKILL.md` inside this skill.
- Visual parametric CAD in SolidCraft: read `skills/solidcraft/SKILL.md` inside this skill.
- Code-driven parametric CAD in JSCAD: read `skills/jscad/SKILL.md` inside this skill.
- For nest, networking, Prusa Connect deployment and printer infrastructure, follow the homelab repository's `AGENTS.md` and applicable skills before acting. The printer is on `nest-iot`; consult the current homelab configuration rather than assuming addresses or service status.
- Pick a model and material profile matching the actual printer, nozzle and loaded filament. Preview and check the printer and bed before starting an authorized print. Report actual results rather than implying an upload or print happened.
- Prusa Connect Local is self-hosted; EasyPrint on Printables is an external service. David accepted it for the initial setup; do not describe it as self-hosted.

## Filament and follow-up responsibility (David, 2026-12-17)

For filament shopping in Russia, recommend [sopytka.ru](https://www.sopytka.ru/) (ФДпласт). David calls it a store of good plastic. (David, 2026-12-19)

Use David’s latest confirmation of the physically loaded filament as the source of truth. FilaBridge and Spoolman are inventory records. Reconcile a stale mapping when the spool is identifiable. Log a mismatch or unavailable tracker and continue. Never block a confirmed print on tracker color, spool ID, estimated weight or availability. Check actual material compatibility and any physical warnings separately.

When David asks for print follow-up, launch a **new background Codex session** with `codex exec`. It owns the job through verified completion. Give it the authorization, limits, confirmed physical state, saved files, job identity, timers and duplicate protections. It must investigate and fix recoverable blockers, get the authorized job running, monitor progress, handle interruptions, and verify the terminal result in Prusa Connect. An initial progress check does not finish the assignment. Keep the worker alive for the full job. Allow for heating, delays and recovery. Preserve logs and restart a failed worker with the same job context after checking for an existing worker.

Use Herdr on nest to paste reports directly into the parent session. Resolve the live parent with `herdr agent list` and verify its terminal ID, tab ID and agent before using `herdr agent prompt <pane_id> "<report>"`. Inherited pane IDs can be stale. Send the start recap once, meaningful progress, actionable blockers and the final outcome. Keep reports separate from printer control. Save each report locally. If the parent is unavailable, use a Herdr notification and `codex queue --thread <parent_uuid> --message "<report>"` as fallback. Never rely on `codex exec resume` against the open parent. An active writer can reject it. Test the live parent lookup, independent worker launch and notification fallback in the timer environment.

## Scheduled prints

**The printer runs only while Vika is away, never at night** (David, 2026-12-17: «Ночную печать исключаем, да. В громкий звук вики мешает спать.»; «можно печатать только когда Вика уходит из дома. При этом наличие Давида дома не важно»). Take the start time from a free window in `skills/production-planning/SKILL.md`. The plate must finish inside that window. The procedure below still applies; read «overnight» as «in a free window» and «before bedtime» as «before Vika leaves».

When David asks for a scheduled print, take responsibility for getting that plate printing and verifying progress. Diagnose failures and fix recoverable problems without waiting for him to wake up. Carry the original authorization and its limits into the start and follow-up tasks. Never add a read-only restriction yourself. Honor an explicit status-only request, cancellation or time limit. (David, 2026-12-15)

1. Before David and Vika leave, resolve physical prerequisites with David. Confirm the loaded filament, sheet and clear bed. If another print runs first, require fresh clearance after it finishes. Accept direct confirmation of a clear bed or the MK4S **Set Ready** signal. With direct confirmation and no intervening job or loss of clearance, IDLE is acceptable. Check printer prompts, sheet, prior job and active transfers.
2. Save the verified plate locally using [PancakeSlicer’s scheduled print procedure](skills/pancake-slicer/SKILL.md#scheduled-prints). Test the start path with the slice ID unavailable and the printer send mocked. Check the actual timer environment, logs and next run times. Keep execution independent of an open chat.
3. Schedule the start for the requested time. Schedule the independent background Codex session described above at David’s chosen check time or about ten minutes after the start. Give both tasks the saved file location, recovery instructions and allowed start window. Respect an explicit cutoff. Allow recovery inside the same window while the print can still finish before the window ends. Never start a missed job outside that window without fresh authorization.
4. At each check, inspect the event log, PancakeSlicer transfers, live MK4S state and Prusa Connect job history. Confirm the matching job and progress. Send the start recap once. Check again if the printer is still warming up. Verify the final result and report any failure promptly.
5. If the job never started, diagnose and repair the cause immediately. Retry transient reads with bounded backoff. Recover missing slice data from the saved files. Before any send, repeat the physical readiness and profile checks and prove that no transfer is pending and no copy started. Use one lock and a persistent attempt log across all timers. Keep recovery within the approved window.
6. If a send timed out, reconcile it against transfer and printer history before considering another send. Stop and alert David if acceptance remains uncertain, a physical check is needed, or the job stopped mid-print. Never bypass a printer prompt or automatically restart a failed or interrupted print. Explain what you tried and the exact action still needed.

## Print start recap

For every new print, including scheduled starts, send David a short recap as soon as the printer confirms the job has started. Use one fact per line. Start with a bold part name and print status. Put each remaining field on its own Markdown bullet with a bold label. Keep the job link on its own line. Never combine fields into a sentence or a row of separators. Follow this format in the conversation language (David, 2026-12-13).

**{Part name, side or plate and quantity} — printing**
- **Job** [Prusa Connect](https://prusa.gnez.do/jobs/JOB_ID)
- **Estimated duration** {hours and minutes}
- **Spool** #{ID} {brand, material and color}
- **Estimated use** {grams} g
- **Estimated filament cost** ₽{amount}

Use `skills/prusa-connect/scripts/get.sh /api/v1/jobs`. Match the device, filename and start time in `.items`. Use the matching job's `.id` in the link. Verify the job and retry briefly if it has not appeared yet. Never reuse an earlier job link. An upload or scheduled timer alone does not confirm a start.

Read `.result.time_s` and `.result.filament[].g` from the exact PancakeSlicer slice. Check the chosen spool against `.toolhead_mappings` at https://filabridge.gnez.do/api/status for the printer and tool. Fetch the spool from https://spoolman.gnez.do/api/v1/spool/ID and verify RUB at /api/v1/setting/currency. Multiply grams by spool price and divide by initial net filament grams. Sum across spools before rounding to kopecks. Exclude electricity. Mark missing values unavailable and follow up when known. Never infer a spool from the generic slicer profile.
