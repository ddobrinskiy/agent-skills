#!/usr/bin/env bash
set -euo pipefail
mode="${1:?missing operation}"
path="${2:?missing API path}"
base="${PANCAKE_URL:-https://slicer.gnez.do}"
[[ "$base" =~ ^https://[a-zA-Z0-9.-]+(:[0-9]+)?$ ]] || { echo 'Invalid HTTPS origin' >&2; exit 1; }
[[ "$path" =~ ^/[a-zA-Z0-9._~/?=:%-]+$ && "$path" != *..* ]] || { echo 'Invalid API path' >&2; exit 1; }
url="$base/api/v1$path"
case "$mode" in
  get) curl --noproxy '*' --silent --show-error --fail --max-time 30 "$url" | jq . ;;
  post)
    body="${3:?JSON file required}"
    if [[ "$body" == - ]]; then
      json=$(jq -ce .)
    else
      [[ -f "$body" ]] || { echo 'JSON body file not found' >&2; exit 1; }
      json=$(jq -ce . "$body")
    fi
    printf '%s' "$json" | curl --noproxy '*' --silent --show-error --fail --max-time 30 -H 'Content-Type: application/json' --data-binary @- "$url" | jq . ;;
  upload)
    file="${3:?model file required}"
    [[ -f "$file" ]] || { echo 'Model file not found' >&2; exit 1; }
    curl --noproxy '*' --silent --show-error --fail --max-time 120 -X POST -H 'Content-Type: application/octet-stream' --data-binary "@$file" "$url" | jq . ;;
  download)
    destination="${3:?output path required}"
    [[ ! -e "$destination" ]] || { echo 'Output file already exists' >&2; exit 1; }
    curl --noproxy '*' --silent --show-error --fail --max-time 120 -o "$destination" "$url" ;;
  *) echo 'Unknown operation' >&2; exit 1 ;;
esac
