---
name: project-cards
description: Where David's 3D-printing projects live in the SIMBA vault and how to keep their cards current, so any agent can tell what is printed, what waits and what David wants now.
---

# Project cards

Every 3D-printing project is one folder in the SIMBA vault:
`40_resources/3d_printing/projects/<slug>/` (laptop `~/proj/personal/simba`, nest `/home/david/simba`).
The folder holds the model files and a `README.md`. The frontmatter of that `README.md` is the project card.
The schema, statuses and rules are in `40_resources/3d_printing/projects/README.md`. Read it before you change a card.
`Print Queue.md` embeds `Print Queue.base`, which shows the cards in the views «Сейчас», «Скоро», «Ждёт», «Когда-нибудь» and «Напечатано». Never keep a separate list by hand. (David, 2026-12-17)

## Key fields

- `status`: `idea | design | ready | printing | printed | on-hold | dropped`.
- `want`: `now | soon | someday`. This is what David wants to print now and what can wait. Only David sets `now`, unless he asks you to.
- `priority`: 1 (highest) to 5.
- `plates`: the unit of planning. Each plate has `name`, `file`, `slice`, `est_min`, `grams` and `state: todo | scheduled | printed | failed`.
- `load_check` on every plate: the result line from `../load-check/SKILL.md`. The queue check rejects a live plate without it.
- `blocked_by` for `on-hold`, `next` for the next physical step.

## Adding a finished part to the queue

When a new part is prepared (HTML renderer → SolidCraft model → PancakeSlicer slice), the
queue entry is the card frontmatter itself. There is no separate list to append to:
`Print Queue.base` and Print Plan both read `projects/<slug>/README.md`.

Minimum card for a ready plate:

```yaml
status: ready
want: now            # when David says «в очередь» / «сейчас»; otherwise his want value
priority: 4
material: PETG белый
spool: 4
next: Напечатать в свободное окно; на паузе вложить магниты
plates:
  - name: holder
    file: ~/.local/state/3d-printing/<project>/<plate>.gcode
    slice: https://slicer.gnez.do/api/v1/slices/<slice-id>
    request: ~/.local/state/3d-printing/<project>/request.json
    est_min: 88
    grams: 20
    spool: 4
    load_check: "PASS: 4 Н на краю 87 мм, рывок 50 Н, запас 2,4"
    state: todo
```

- `file` must point to an existing G-code file; `slice`, `request`, `est_min`, `grams` and
  `spool` are what slicing and Print Plan need. Add the full part as a `todo` plate; do not
  queue Fit/short test plates unless David asks to print them.
- `want: now` puts it into «Сейчас» in the manual queue. Only David chooses a slot. `want: soon` / `someday` keep it in those views; `on-hold` hides it.
- After editing the card, check that Print Plan parsed it (the plate appears in its queue or
  an explicitly assigned window; `print_plan.py --from-api --write-schedule` updates
  `40_resources/3d_printing/Production Schedule.md`). Only then say it is queued.
- Commit the card and model files. Never hand-edit `Print Queue.md` or `Print Queue.base`.

## When to update a card

1. **New project.** Create `projects/<kebab-slug>/README.md` with a card (`status: idea`, `want` from David, `source`). Put the downloaded files next to it.
2. **Model downloaded or designed.** Keep `idea`, or set `design` while you or David model it. Fill `next`.
3. **Plate sliced in PancakeSlicer.** Add or update the plate with `file`, `slice`, `est_min` (minutes from `.result.time_s`) and `grams`. Set the project to `ready` when one plate is `todo`, the material is available and nothing blocks it.
4. **Plate scheduled.** Set the plate to `scheduled` (see `../production-planning/SKILL.md`).
5. **Print finished.** Set the plate to `printed` or `failed`. Add a line to `40_resources/3d_printing/Print Log.md` with a link to the project. When no `todo` plate is left, set the project to `printed`.
6. **Blocked.** Set `on-hold` and write the reason in `blocked_by` (a purchase, a measurement, a decision).

Keep slugs in kebab-case, Latin letters, no spaces. Never delete a project folder: set `dropped`.
Commit vault changes with a clear message. On nest, autosync also commits every 10 minutes.
