#!/usr/bin/env bash
set -euo pipefail
exec "$(dirname -- "${BASH_SOURCE[0]}")/_api.sh" download "${1:?API path required}" "${2:?output path required}"
