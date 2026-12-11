#!/usr/bin/env bash
set -euo pipefail
exec "$(dirname -- "${BASH_SOURCE[0]}")/_api.sh" post "${1:?API path required}" "${2:?JSON file required}"
