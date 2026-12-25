#!/usr/bin/env bash
# Run from a fresh directory. Send only the blank skill interface and the brief.
set -euo pipefail
skill=$(cd "$(dirname "$0")/.." && pwd)
test "$#" = 2 || { echo "usage: blind.sh BRIEF NEW_DIRECTORY" >&2; exit 2; }
mkdir -m 700 -- "$2"
out=$(cd "$2" && pwd)
cp -- "$1" "$out/request"
cp "$skill/references/blind.md" "$out/contract"
cd "$(mktemp -d)"
test -z "$(ls -A)"
pi --offline --no-session --no-tools --no-extensions --no-skills --no-mcp --no-context-files --no-prompt-templates --no-approve --provider fireworks --model accounts/fireworks/routers/deepseek-flash-latest --thinking low -p --system-prompt "$(cat "$out/contract")" "$(cat "$out/request")" > "$out/answer.txt"
cd "$out"
sha256sum contract request answer.txt > SHA256SUMS
node "$skill/scripts/blind.cjs" answer.txt cad cad
