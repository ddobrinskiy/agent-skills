---
name: 3d-printing
description: Help David find models, prepare and run prints, and troubleshoot his 3D-printing workflow. Route each task to the appropriate specialist instructions.
---

# 3D printing

David uses a Prusa MK4S and prefers a browser-based, self-hosted workflow. The network hostname may say `prusa-mk4`; select the MK4S printer profile when slicing. Do the searching, downloading and preparation yourself when access permits; do not make him operate a website merely because it is convenient for the agent. Ask him for physical steps such as loading filament, clearing the bed and confirming printer prompts.

- Finding or evaluating models on Printables: read `skills/printables-browse/SKILL.md` inside this skill.
- Downloading a chosen model file from Printables: read `skills/printables-download/SKILL.md` inside this skill.
- Monitoring the printer or accessing Prusa Connect Local: read `skills/prusa-connect/SKILL.md` inside this skill.
- Printer-local PrusaLink access and prompts: read `skills/prusa-link/SKILL.md` inside this skill.
- Browsing projects or slicing on the self-hosted PancakeSlicer: read `skills/pancake-slicer/SKILL.md` inside this skill.
- Visual parametric CAD in SolidCraft: read `skills/solidcraft/SKILL.md` inside this skill.
- Code-driven parametric CAD in JSCAD: read `skills/jscad/SKILL.md` inside this skill.
- For nest, networking, Prusa Connect deployment and printer infrastructure, follow the homelab repository's `AGENTS.md` and applicable skills before acting. The printer is on `nest-iot`; consult the current homelab configuration rather than assuming addresses or service status.
- Pick a model and material profile matching the actual printer, nozzle and loaded filament. Preview and check the printer and bed before starting an authorized print. Report actual results rather than implying an upload or print happened.
- Prusa Connect Local is self-hosted; EasyPrint on Printables is an external service. David accepted it for the initial setup; do not describe it as self-hosted.
