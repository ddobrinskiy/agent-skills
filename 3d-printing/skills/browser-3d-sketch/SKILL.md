---
name: browser-3d-sketch
description: Build a quick, interactive 3D sketch of a room, mount or gadget as one HTML file in the browser (Three.js) and iterate on it with David. Use for visual layout discussions when full CAD is overkill.
---

# Browser 3D sketch

Use this for a quick visual model to discuss a layout, mount or gadget with David in the browser.
Use SolidCraft or JSCAD instead when the result must be a precise printable CAD part.

For a new printable part, the HTML renderer is one of the three deliverables in the
[new part workflow](../../SKILL.md#new-part-workflow-david-2026-12-18): after the sketch is
approved continue to SolidCraft and the project-card queue.

## Publishing a render URL

- Bundle Three.js and every model asset inline (esbuild: `--bundle --format=iife --minify`);
  a CDN import fails under the files host CSP.
- Publish with `(umask 002; nest-share --private --scripts render.html)`. `files.gnez.do`
  blocks scripts unless `--scripts` is explicit; `umask 002` keeps the dated folder and
  policy dirs readable by Caddy. Verify HTTP 200 and the `allow-scripts` CSP header, and open
  the real URL (not only `file://`). Give David the direct `https://files.gnez.do/...` URL.
- Keep the editable source (`*.src.html`) beside the built file and link the render in the
  project card.

Reference implementations in the SIMBA vault:

- `40_resources/3d_printing/projects/savcity-bedroom/viewer/scene.js` and its built HTML:
  palette, lighting, orthographic camera and view presets to copy.
- `40_resources/3d_printing/projects/hsw-camera-mount/camera-mount-sketch.html`:
  labeled object callouts, true-scale HSW panel, transparent wall from behind, camera POV preview.

## Delivery loop

1. Write one self-contained HTML file in the project folder. Keep the first version rough.
2. Open it in David's personal Brave as a plain tab:
   `open -a "Brave Browser" "/abs/path/file.html"`. Do not open it as an agent-group tab and
   do not close Brave windows or tabs.
3. Keep editing the same file. Tell David to refresh the tab to see progress.
4. Verify with screenshots from an agent tab. `browse tabs new` blocks `file:` URLs, so run
   `python3 -m http.server 8765 --bind 127.0.0.1` in the file folder and open
   `http://127.0.0.1:8765/file.html` in a `browse` tab in the `brave-ddobrinskiy-mac`
   profile. Take `browse screenshot --json '{"tab":ID,"path":"sketch.png"}'` (relative path)
   and read the image. Test every view preset.
5. Commit the HTML in the vault with a clear message. Stop the temporary HTTP server when done.

## Palette and look (savcity-bedroom inspiration, David 2026-12-17)

- Light, warm, architectural: body background `#ebeae5`, text `#242b28`, card
  `rgba(247,245,240,.9)` with border `#d9d4c8` and soft shadow; active buttons `#234f43`
  with white text.
- Scene colors: white PETG `#f5f2ea`, oak `#ae7447` / `#b5825a`, dark `#262a31`,
  charcoal `#39383f`, silver `#b6b8b8`, muted accents `#304355`, `#d39844`, `#762e35`,
  `#508079`. Keep real product colors when they carry meaning (SG90 blue, green PCB,
  brass).
- Orthographic camera with a constant vertical half-height; on resize set
  `left/right = ±half * aspect`, `top/bottom = ±half` and `updateProjectionMatrix()`.
  `OrbitControls`: damping, `minZoom`/`maxZoom`, `maxPolarAngle ≈ 1.54` so the view stays
  above the desk. For an object preview inside the scene use a second `PerspectiveCamera`.
- Lights: `HemisphereLight(0xfffaff, 0xc1b39e, 1.55)` plus a warm directional sun
  `0xfff1dc` with a 2048 shadow map and soft shadows; ACES tone mapping.
- Use a minimal white UI: one left info card with an uppercase green eyebrow, a short spec
  list (`kv` rows) and a pill nav of view presets at the bottom (as in the bedroom viewer).

## What David liked

- **Object callouts**: DOM pill labels with a colored dot per object, positioned every
  frame by projecting an `Object3D` anchor with `vector.project(camera)`. Give each label
  its own accent color and readable Russian name; hide it when behind the camera, off
  screen or overlaid. Check label collisions with `getBoundingClientRect()` and tune
  offsets; anchors on moving groups (`panGroup`, `tiltGroup`, `cameraHead`) keep the dot on
  the object.
- **Transparent walls**: when the orbit camera goes behind a wall, fade the wall and panel
  smoothly instead of letting them block the view. Drive `opacity` from
  `THREE.MathUtils.smoothstep(camera.position.z, 0.2, 4.5)`, set materials
  `transparent: true` once, `depthWrite = opacity > 0.985`, hide the wall meshes when
  `opacity < 0.08`, disable their shadow when faded (<0.55), and hide wall labels when
  `opacity < 0.18`. The savcity-bedroom viewer does the hard-switch variant
  (`brick.visible = camera.position.x > 0`).
- **True scale**: one unit = 1 cm. Verify real dimensions against source files rather than
  memory. For HSW `wall-224x190.stl` the measured lattice is 9×9 = 81 pointy-top cells,
  20 mm hole across flats, same-row pitch 23.6 mm, row pitch 20.44 mm, alternate rows
  shifted 11.8 mm; panel 224×190×8 mm. T-Journal is 64.57×23.98×15.33 mm including lens
  and back pin headers. Show dimensions in the info card and labels.
- **Camera POV preview**: small second `WebGLRenderer` (`setPixelRatio ≤ 2`, shadows off)
  with a perspective camera placed at the lens anchor and looking at a distant target
  anchor; build orientation with `Matrix4.lookAt(eye, target, up)` where `up` is the head
  group's local Y. Hide the FOV cone during this render. It proves the aim actually frames
  the target.
- **Static schemes**: no fake moving controls. If the design is fixed, show view preset
  buttons only; the orbit camera is still free. If it has driven parts, add hold buttons /
  sliders with smooth interpolation to target angles.

## Technical notes and pitfalls

- Three.js via jsDelivr import map:
  `"three": "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"`,
  `"three/addons/": ".../examples/jsm/"`. No build step. Add a small non-module timer that
  shows a fallback card if `window.__sketchLoaded` is still falsy after 4.5 s.
- `browse`'s `page.evaluate` runs in an isolated world for this extension: checking
  `window.__sketchLoaded` there returns false even when the page is fine. Verify by
  reading DOM state and screenshots instead.
- Build geometry in named groups and keep an `anchors` object for labels, lens and view
  target. Expose helper `addBox` / `addCyl` / `hexShape`; use `InstancedMesh` for repeated
  cells. Avoid three r160 `color-mix` CSS in labels if older browsers matter; plain dots
  are enough.
- Check clearances in 3D, not only in 2D. A 65 mm board pivoting at its centre hits a
  turntable 14 mm below it; a lens or clamp may bury the OLED. Render a close-up view and
  look at it.
- Iterate in small steps; keep the file working after each edit. Record which version
  David liked before changing geometry further.
