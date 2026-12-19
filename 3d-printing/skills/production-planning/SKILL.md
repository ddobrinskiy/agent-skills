---
name: production-planning
description: Plan when David's MK4S prints - only while Vika is away (David may be home) - from the family calendar «Крысиная Жизнь». MPS (weekly plan), FCS (window and changeover checks), the daily 08:00 Telegram post in the «3D-печать» topic, and how to act on David's answers there.
---

# Production planning: MPS and FCS

David uses two production terms (David, 2026-12-17):
- **MPS** (master production schedule): the plan for the week, which plate goes into which window.
- **FCS** (finite capacity scheduling): a print may start only if it can finish inside the window.

## Hard rules (David, 2026-12-17)

1. **The printer runs only while Vika is away.** David at home does not matter (David, 2026-12-17: «можно печатать только когда Вика уходит из дома. При этом наличие Давида дома не важно»). Guests or a cleaner at home still block printing. `calendar-rules.yaml` lists the people who must be away in `required_away: [vika]`.
2. **No night printing.** The noise wakes Vika. A print starts and ends between `day_start` and `day_end` (08:00-23:00).
3. **One hour before and after every away event.** Vika leaves an hour early and comes back about an hour after the event. 
4. **Manual placement only (David, 2026-12-19).** Never assign a queued plate to a window unless David asks. Keep a 15-minute changeover between plates. Only a person can clear the bed. A plate fits a window when `est_min` + 10% + 15 min of heating ≤ the window.
   David can drag a queue plate into a short window for planning. Show the deficit in minutes. Keep autostart off until the plate fits. Use the same P-number in the queue, slot and history.
5. Overnight starts described elsewhere in the 3d-printing skill are retired. Schedule every start inside a window.

## Who is where: the calendar

The family calendar is «Крысиная Жизнь». Read it with `family-calendar list` on nest (JSON on stdin), never with Google credentials.
On the laptop use `ssh nest family-calendar list`. Details: homelab `modules/calendar-editor/README.md`.

Rules that turn an event into presence are in the vault file `40_resources/3d_printing/schedule/calendar-rules.yaml`:
- David signs his events `Di …`, `Давид — …` or with «котик». Everything else is Vika's by default.
- `both`: joint outings (birthdays, parties, cinema, the maternity hospital). Both leave.
- `occupied`: someone else is at home (cleaning, guests who come to us). Printing is blocked.
- `ignore`: calls, reminders, pregnancy milestones. Nobody leaves.
- `overrides`: David's answers about single events, by event id or exact title.

When David answers in the topic («Даша приходит к нам», «на Rockout я хожу онлайн»), change the rules file at once:
a recurring pattern goes into `both`, `occupied`, `ignore` or `owners`; a single event goes into `overrides`. Commit the vault change.

## The planner script

`/home/david/simba/scripts/3d-printing/print_plan.py` (uv script, run with `uv run`).

```sh
uv run /home/david/simba/scripts/3d-printing/print_plan.py --from-api --out /tmp/3d-print-plan --write-schedule
```

Use the API to preserve the saved queue order, plate IDs and explicit assignments.
Without the service the local report lists windows and plates separately.
It writes `plan-YYYYMMDD.png`, `plan.json` and `summary.md` into `--out` and prints the summary.
`--write-schedule` also updates `40_resources/3d_printing/Production Schedule.md` and `schedule/plan.png` in the vault: this is the MPS.
Use `--start YYYY-MM-DD` for another week and `--events FILE` to test with saved calendar JSON.
Project cards: see `../project-cards/SKILL.md`.

## Queue entry

A finished part enters the queue through its project card only: `status: ready`,
`want: now` when David asked to queue it, and a `state: todo` plate with `file`, `slice`,
`request`, `est_min`, `grams` and `spool`. `40_resources/3d_printing/Print Queue.base`
shows it in «Сейчас»; Print Plan reads the same cards and keeps the plate in the queue until David places it.
Search by ID. Dragging within the queue changes only its order. Yellow means pinned and green means armed. Run
Print Plan shows approximate filament cost in whole rubles (David, 2026-12-20). Keep fractional grams and round only the final estimate. History uses recorded grams and the current spool price.
`print_plan.py --from-api --write-schedule` (or use the Print Plan page) to update
`Production Schedule.md`. Never keep a second queue list.

## Telegram topic «3D-печать»

David's private chat with Hermes has the topic «3D-печать» 🖨 (chat `498945`, thread `552027`). All 3D-printing talk goes there.
The Hermes cron job «3D-печать — утренний план MPS» runs every day at 08:00 Moscow time and posts:
1. The PNG timeline (`MEDIA:<png path>` on its own line).
2. The summary: windows with explicit assignments, ready plates without a window, `want: now` projects that need slicing or design, and the events the rules guessed.
3. At most three short questions. Ask only what changes the plan.

Write in Russian, in short sentences, one fact per line. No emoji decoration.

## Acting on David's answers

- «Да, ставь» for a window: confirm the physical state with David first (filament, sheet, clear bed), then schedule the start
  with the scheduled-print procedure of the 3d-printing skill, inside the window. Set the plate to `scheduled`.
- Just before the start, check the calendar again. If the window no longer fits, do not start; tell David.
- Optional extra check: David's phone presence in Home Assistant (homelab `modules/presence-mqtt`). It covers only David's phone,
  so it never proves that Vika is away.
- After the print: update the plate and the Print Log (see `../project-cards/SKILL.md`).

## Plate order and filament changes (2026-12-17)

- Respect the saved queue order. Never infer a slot or permission to start from queue position.
- Give a card or a plate `spool: <Spoolman id>`. The planner reads the loaded spool from FilaBridge and writes «До ухода смени пластик на катушку #N» when a window needs another spool. Only a person can change filament, so this line is a task for David before he leaves.
- Plate state `printing` keeps a plate that is on the printer now out of the plan.
