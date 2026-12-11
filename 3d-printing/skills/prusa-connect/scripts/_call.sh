#!/usr/bin/env bash
set +x
set -euo pipefail
mode="${1:?missing operation}"
device="${PRUSA_DEVICE_ID:-546d9479-f4ca-4e49-a9a1-1ebe39780820}"
base="${PRUSA_CONNECT_URL:-https://prusa.gnez.do}"
token_file="${PRUSA_API_TOKEN_FILE:-/run/secrets/prusa-connect-api}"
[[ "$base" =~ ^https://[a-zA-Z0-9.-]+(:[0-9]+)?$ ]] || { echo 'Invalid HTTPS origin' >&2; exit 1; }
[[ "$device" =~ ^[0-9a-fA-F-]{36}$ ]] || { echo 'Invalid device ID' >&2; exit 1; }
[[ -r "$token_file" ]] || { echo 'Prusa API credential is unavailable' >&2; exit 1; }
token=$(<"$token_file")
[[ "$token" =~ ^[a-zA-Z0-9_.-]+$ ]] || { echo 'Invalid credential format' >&2; exit 1; }
case "$mode" in
  status|preflight) path="/api/v1/devices/$device" ;;
  devices) path="/api/v1/devices" ;;
  get|post)
    path="${2:?missing API path}"
    [[ "$path" =~ ^/api/v1/[a-zA-Z0-9._~/?=:%-]+$ && "$path" != *..* ]] || { echo 'Invalid API path' >&2; exit 1; }
    ;;
  *) echo 'Unknown operation' >&2; exit 1 ;;
esac
request() {
  printf 'header = "Authorization: Bearer %s"\n' "$token" |
    curl --noproxy '*' --silent --show-error --fail --max-time 15 --config - "$base$1"
}
if [[ "$mode" == get ]]; then
  request "$path" | jq .
elif [[ "$mode" == post ]]; then
  body="${3:?missing JSON body file}"
  [[ -f "$body" ]] || { echo 'JSON body file not found' >&2; exit 1; }
  jq -e . "$body" >/dev/null
  printf 'header = "Authorization: Bearer %s"\n' "$token" |
    curl --noproxy '*' --silent --show-error --fail --max-time 30 --config - \
      -H 'Content-Type: application/json' --data-binary "@$body" "$base$path" | jq .
elif [[ "$mode" == devices ]]; then
  request "$path" | jq '[.items[] | {id, name, model, connected}]'
elif [[ "$mode" == status ]]; then
  request "$path" | jq '{id, connected, state: (.state | with_entries(select(.key == "/state" or .key == "/temperature/bed" or .key == "/temperature/bed_target" or .key == "/tools/0/nozzle_temp" or .key == "/tools/0/nozzle_target_temp" or .key == "/axis/z" or (.key | ascii_downcase | test("progress|remaining|print_time")))))}'
else
  device_data=$(request "$path")
  storage_data=$(request "$path/storages?refresh=true")
  jq -n --argjson d "$device_data" --argjson s "$storage_data" '{id: $d.id, model: $d.model, connected: $d.connected, state: $d.state["/state"], nozzle_mm: $d.state["/tools/0/features/nozzle_diameter"], high_flow: $d.state["/tools/0/features/nozzle_high_flow"], material: $d.state["/tools/0/material_package_instance/package/material/abbreviation"], storages: $s}'
fi
