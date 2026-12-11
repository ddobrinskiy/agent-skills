#!/usr/bin/env bash
set -euo pipefail
exec "$(dirname -- "${BASH_SOURCE[0]}")/_call.sh" post "${1:?API path required}" "${2:?JSON file required}"
