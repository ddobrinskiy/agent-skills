#!/usr/bin/env bash
set -euo pipefail
file="${1:?model file required}"
[[ -f "$file" ]] || { echo 'Model file not found' >&2; exit 1; }
dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
sha=$("$dir/upload.sh" "$file" | jq -er .sha256)
name=$(basename -- "$file")
jq -n --arg name "$name" --arg sha "$sha" '{files:[{name:$name,sha256:$sha}],library:{printer:"profile:mk4s-first",print:"profile:starter-draft",filaments:["profile:sample-pla-215"],slots:["slot:mk4s-first"],layerHeight:0.2,project:{machine:{},process:{},filaments:[{}]}},plate:{objects:[{file:$name,name:$name,extruder:0,instances:[{x:125,y:105,rot:0,z:0,printable:true}]}]},output:"gcode"}' | "$dir/post.sh" /slices -
