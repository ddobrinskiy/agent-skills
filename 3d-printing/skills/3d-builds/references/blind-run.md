# Independent build from a brief

Use this for the single-solid PETG benchmark on nest. The model must receive only the natural-language request and the blank [interface contract](blind.md). The contract contains the tool vocabulary, machine and output format. Never include a solved command sequence, project state, file listing, user notes, previous answer, rendered view or someone else's measurements. Check the brief for attachments and private data first. Use a separate, fresh, tool-free inference for each attempt.

```sh
# NEW must not exist. Requires local Pi with Fireworks credentials.
"$SK/scripts/blind.sh" "$BRIEF" "$NEW"
cd "$NEW"
sha256sum -c SHA256SUMS
cd cad
solidcraft-cli run model.json --param-check strict --save model.sc --out model.stl --out model.step --out model.3mf
node "$SK/scripts/build.cjs" review.json ../draft --fit
node "$SK/scripts/check.cjs" ../draft
```

Inspect the raw answer, design tradeoff and load disposition. Independently measure the output, including section depths, symmetry, wall thickness and parameter extremes. Verify the display text matches the geometry. Generate variants with SolidCraft's --param option. Reject wrong names, unexpected instructions or weaker constraints. A first pass of the schema is insufficient.

After acceptance, save the editable design in a fresh SolidCraft room. Reread it and compare the regenerated geometry. Run the restricted adapter below to bind the generated STL digest. It does not submit anything.

```sh
node "$SK/scripts/blind.cjs" ../answer.txt . slice
```

Review request.json. Follow the [PancakeSlicer skill](../../pancake-slicer/SKILL.md) to upload the exact STL, check its hash, slice, inspect warnings and critical layers and save a new project with matching placement, settings and snapshots. Verify the project by reading it back. Only the runner supplies the transport, IDs, hashes, local filenames and final links. Add cad, files and plates with gcode to a copy of review.json. Rebuild and test the linked page privately. Keep the answer and original inputs unchanged for audit. Do not operate the printer or queue.

For a new blind attempt improve only generic instructions and run against the same natural-language brief in another empty directory. Record every failure. Testing a scene against supplied meshes is a separate, narrower benchmark.
