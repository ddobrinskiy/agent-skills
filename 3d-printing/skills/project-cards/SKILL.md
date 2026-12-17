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
- `blocked_by` for `on-hold`, `next` for the next physical step.

## When to update a card

1. **New project.** Create `projects/<kebab-slug>/README.md` with a card (`status: idea`, `want` from David, `source`). Put the downloaded files next to it.
2. **Model downloaded or designed.** Keep `idea`, or set `design` while you or David model it. Fill `next`.
3. **Plate sliced in PancakeSlicer.** Add or update the plate with `file`, `slice`, `est_min` (minutes from `.result.time_s`) and `grams`. Set the project to `ready` when one plate is `todo`, the material is available and nothing blocks it.
4. **Plate scheduled.** Set the plate to `scheduled` (see `../production-planning/SKILL.md`).
5. **Print finished.** Set the plate to `printed` or `failed`. Add a line to `40_resources/3d_printing/Print Log.md` with a link to the project. When no `todo` plate is left, set the project to `printed`.
6. **Blocked.** Set `on-hold` and write the reason in `blocked_by` (a purchase, a measurement, a decision).

Keep slugs in kebab-case, Latin letters, no spaces. Never delete a project folder: set `dropped`.
Commit vault changes with a clear message. On nest, autosync also commits every 10 minutes.
