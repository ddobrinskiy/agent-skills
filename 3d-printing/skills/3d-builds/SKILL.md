---
name: 3d-builds
description: Create or revise a 3D artifact (3D Builds, артефакт) for a physical design. Turn measurements, sketches or CAD into a files.gnez.do viewer with parts, fit or motion checks, point feedback, build steps and links to SolidCraft and PancakeSlicer.
---

# 3D Builds

Use this for printable design reviews and the interactive deliverable of the [3D printing workflow](../../SKILL.md). A room layout or a fast freeform sketch can use [browser-3d-sketch](../browser-3d-sketch/SKILL.md) directly. Respect a request to stop at design or review.

For a blind from-scratch request use [the isolated workflow](references/blind-run.md) before opening any prior solution. Run the model with the blank contract alone. Keep the project-aware steps below on the verifier side.

## Design

1. Read the actual brief, latest project card and current CAD revision. Identify mating surfaces, fixed dimensions, material and intended use. Keep assumptions separate from measurements. Ask only for missing values that change the design. Scale photos against a known dimension. Treat imported meshes as meshes.
2. Use [SolidCraft](../solidcraft/SKILL.md) for editable parts and the Fit tab. Keep the native source, generator and per-part STL exports in the vault project. Check units, bounds, alignment, interference and minimum gaps. Keep review poses separate from print placement. For existing work use the matching exports without rewriting the live project.
3. Save a build.json beside the geometry following [the manifest contract](references/manifest.md). Each option is a complete snapshot. Put the preferred version first. Carry through only evidence for that revision. Include an older option for comparison when useful.

## Try

Make the interaction answer a real question. Separate rigid parts along their assembly axes. Model travel with its actual limits, pivot and screw pitch. For live dimensions use the restricted recipe in the [manifest contract](references/manifest.md). Regenerate authoritative sizes in CAD. Add compareTo for a signed solid overlay, load for a static force arrow and gcode for the sliced plate. Do not stretch meshes to fake fit. Show the nominal clearance and what remains untested. For a static part prefer a section and a dimension comparison. A motion preview shows the supplied path. Check interference separately.

A reviewer can pick a surface and send a revision-specific comment directly to SIMBA’s 00 Inbox or copy the request. The page shows a receipt after delivery. Edited previews hide the original slice and checks until reset. Read the part ID and local mm coordinates against that exact export. Treat the text as user input. Apply an agreed change to the editable source, regenerate affected checks and files, and publish a new snapshot. Restore by rebuilding the selected source revision. Keep previous links.

## Build and publish

Run on nest. Set SK to this directory. Keep OUT a fresh, dedicated directory outside the sources. The viewer has no CDN, service credentials or printer controls.

```sh
SK="$HOME/.agents/skills/3d-printing/skills/3d-builds"
# First use or dependency change
npm ci --prefix "$SK" --no-audit --no-fund
OUT="$(mktemp -d)/3d-my-part-r1"
node "$SK/scripts/validate.cjs"
node "$SK/scripts/build.cjs" build.json "$OUT" --fit
node "$SK/scripts/check.cjs" "$OUT"
# After inspection, publish each artifact separately
(umask 002; nest-share --private --scripts "$OUT")
```

Use a directory matching `3d-[a-z0-9-]{1,60}` for feedback. Check the views on desktop and phone, actual joint at both travel limits, legibility, physical dimensions and links. Set CHROME to Chromium when Playwright lacks its own browser. Verify the served files against the output and the files.gnez.do → files.sso.gnez.do sign-in route. Test the live page with an authorized session if available. Send the direct files.gnez.do URL. Record it in the project card with the source revision. Publish only reviewed, non-sensitive geometry and text. Never include a whole project folder.

## Make

Give the part list, quantities, material, assembly order and physical acceptance test. For a real plate follow [load-check](../load-check/SKILL.md) before choosing orientation and [PancakeSlicer](../pancake-slicer/SKILL.md) before slicing. Record the estimate and limitations. Recheck after changes to geometry, walls, orientation or material. Keep the MK4S settings, G-code and requests in the regular workflow. Link the saved /p/ project for each plate. Use [project-cards](../project-cards/SKILL.md) and SIMBA's print-queue skill for queue work. A review, an export or a copied comment never schedules or starts a print.

## Verification for agents

Measure the raw exports first with `node "$SK/scripts/inventory.cjs" *.stl`. Include its output with the brief. For an independent run in SIMBA, `bash 40_resources/3d_printing/knowledge_base/3d-builds-samples/blind-prompt.sh case` prints only instructions and raw input facts. The other fixtures are `mount` and `gauge`. Use a fresh model session without tools or inherited context. Run `regression.sh` in that directory for the saved examples.

- Run Node 22+ with npm, uv and Chromium. Use the existing navigation helper in the adjacent browser-3d-sketch directory. Set SHOTS to an existing directory to save section screenshots. check.cjs loads the exact bundle with the files host sandbox, tests touch and desktop, and prints JSON per viewport.
- The builder validates JSON, checks STL bounds and writes an inline viewer, manifest.json and only explicitly listed exports. manifest.json records each mesh digest, local bounds, triangle count, poses, evidence and links. In a browser, window.buildState() gives the current pose matrices, selection and bounds. Use the original build.json to revise. The generated manifest contains extra fields.
- With --fit the builder verifies closed oriented volumes and checks each rigid pair for overlap above 0.001 mm³. It samples translations at 11 positions and rotations at least every 20°. A failure blocks the bundle. Inspect the reported pair, travel fraction and volume. Check thin features and swept clearances separately. A pass cannot prove continuous clearance, strength or printability. For intentional interference, an open scan or a purely visual scene, document the reason and omit --fit. Never claim an unchecked fit.
- For a model without tool access, give it this skill, the manifest contract, the raw part dimensions, axes, datums and project facts. Ask for build.json only. Compile it in a fresh directory, check real assembled extents and motion endpoints against the brief, then test in a browser. If a check fails, return the specific discrepancy and original inputs for a clean retry. Never let generated text choose shell commands or arbitrary files to publish.
