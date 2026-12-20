---
name: video-to-3d
description: Reverse engineer a room, furniture or part from video into a scaled 3D model. Use for phone walkthroughs, photogrammetry, A4 reference sheets and independent dimension checks.
---

# Video to 3D

Keep personal footage, extracted frames, point clouds and camera metadata private. For a selected Immich photo URL, use the authorized client to fetch the original asset by ID. Keep API keys out of logs and deliverables. Check duration, rotation, resolution and frame rate before sampling. Separate each clip and preserve timestamps.

## Narrated walkthroughs

**ElevenLabs Scribe only — never transcribe locally.** David authorizes [ElevenLabs Scribe](https://elevenlabs.io/docs/api-reference/speech-to-text/convert) on the existing paid nest account for narrated Video to 3D references. Send only the extracted audio. Keep video and frames local. Require word-level start and end timestamps (`scribe_v2`, `timestamps_granularity=word`). Never use Whisper, another provider or direct model listening, even as a preliminary pass or fallback. If upload is disallowed, Scribe fails or timestamps are missing, stop transcription and tell David. Do not silently switch methods.

Keep raw media and transcripts in a private temporary directory outside Git.

1. Check the audio and video start offsets with ffprobe. Extract mono audio once. Use a private working directory and disable shell tracing. Reuse only a verified Scribe transcript with word timestamps for the same recording.
2. On nest use the SOPS-managed ElevenLabs credential and local egress below. Pass the key to curl on a private pipe. Never put its value in the command line, logs, notes or a file. Stop on errors before retrying a paid request.

   ```bash
   set -euo pipefail
   umask 077
   test ! -e words.json
   ffmpeg -v error -i "$clip" -vn -ac 1 -ar 16000 audio.wav
   sudo -n /run/current-system/sw/bin/bash -c 'IFS= read -r key < /run/secrets/elevenlabs-key || test -n "$key"; printf "xi-api-key: %s\n" "$key"' |
     curl -fsS --proxy http://127.0.0.1:18180 -H @- \
       -F model_id=scribe_v2 -F timestamps_granularity=word \
       -F tag_audio_events=false -F file=@audio.wav \
       -o words.json https://api.elevenlabs.io/v1/speech-to-text
   python "$skill/scripts/timed_speech.py" words.json "${offset_seconds:-0}" > cues.txt
   ```

   Set `skill` to this skill directory and `offset_seconds` to audio start minus video start, plus the original time of any clip trim.
3. Read the compact cues alongside a contact sheet. Match pointing gestures, ruler endpoints and displays to their timestamps. Inspect nearby frames before and after each reference. Overlay cues below the frames when useful. Keep full audio and raw word JSON out of model context. For unclear speech, check the corresponding frames and ask David if the ambiguity matters.
4. Distinguish spoken numbers, displayed readings and estimates. Apply David’s explicit corrections. Record relevant dimensions in the project note.

## Recover geometry

- Inspect a contact sheet first. Identify shared views, reference objects and moving parts. Mask reflections, people and changing screens when they disrupt tracking.
- For a walkthrough, start around 3 frames per second with the upright long edge near 1440 px. Use more frames across fast turns. With PyCOLMAP, extract SIFT in one call per fixed camera and crop, match sequential neighbors and add matches across revisits. A fresh SINGLE extraction call can create another camera. Check the actual camera IDs. Run incremental mapping and report registered views, component overlap, reprojection errors and focal lengths.
- A low reprojection error within fragments cannot establish distances between them. Reject implausible calibration and weak triangulation. Align components with well-distributed common 3D landmarks and a similarity transform when possible. Otherwise model observed objects separately, use measured room constraints and disclose estimated poses. Label a manual reconstruction as such.
- Treat measured dimensions as constraints. Reserve another length or sheet for testing. Use manufacturer's dimensions for the exact variant, distinguishing active screen, housing and stand. Fit the camera intrinsics at the actual image scale. Account for distortion and digital stabilization.

## Check a planar length

Use a flat sheet and two endpoints on the **same plane**. The helper assumes undistorted pixels, square pixels and a centered principal point. List sheet corners clockwise starting at top left in the sheet's own orientation. Set the first side to 297 mm for landscape or 210 mm for portrait. Supply the focal length in pixels at the resized resolution. For example, a landscape sheet on a desktop gives this invocation.

```sh
uv run --with opencv-python-headless --with numpy python scripts/plane_length.py \
  --camera 540 960 805 --size 297 210 \
  --corners 192 322 434 305 473 446 202 468 --edge 445 117 488 938
```

Expect about 1056 mm. Check the corner residuals and repeat across distinct viewpoints. Repeat with perturbed inputs when extrapolating beyond the sheet. Nearby frames share systematic errors. Never transfer this scale to an elevated laptop, another wall or a different camera. For stronger checks, triangulate sheet corners, scale by the short side alone and compare the long side with 297 mm.

## Deliver and verify

Export named parts in a metric GLB. Keep an editable source. Reopen the export with a separate reader and check transformed bounds, units, finite coordinates, room interior and critical clearances. Use local axes for tilted devices. Check cutaway views for floating wall fixtures. Report measured, estimated and independently checked dimensions separately. For print fits, verify mating surfaces physically before relying on video estimates. Follow the parent skill for slicing. Share only sanitized outputs through the user's preferred delivery method and verify downloaded bytes.

For a trusted, locally generated interactive HTML viewer on nest, use `nest-share --private --scripts`. Plain `--private` blocks JavaScript. Never enable scripts for untrusted HTML. Test the actual hosted URL in a browser. Check the rendered canvas, view switches and orbit interaction. A matching file hash alone misses host policy failures. Include a static preview.

For lift beds, distinguish floor-to-divider height, floor-to-rail opening and minimum closed clearance. Check brace footprints against the insertion path as well as the final bin positions. A raised deck cannot establish loaded clearance.