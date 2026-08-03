#!/usr/bin/env bash
# PostToolUse hook — fires after Edit or Write tool calls.
# Reads the tool event JSON from stdin, extracts the file path,
# and outputs a reminder if an implementation file was modified.
# The output is injected as user feedback into the active Claude session.

set -euo pipefail

INPUT=$(cat)

FILE_PATH=$(python3 -c "
import sys, json
try:
    d = json.loads(sys.stdin.read())
    print(d.get('tool_input', {}).get('file_path', ''))
except Exception:
    print('')
" <<< "$INPUT" 2>/dev/null || echo "")

[ -z "$FILE_PATH" ] && exit 0

# Skip test files, E2E files, docs, and config
case "$FILE_PATH" in
  *.test.ts|*.spec.ts|*.spec.tsx|*/e2e/*|*/docs/*|*.md|*.json|*.yaml|*.yml|*.css) exit 0 ;;
esac

# Only trigger on implementation files
case "$FILE_PATH" in
  */app/api/*|\
  */app/\(app\)/*|\
  */packages/db/src/schema/*|\
  */packages/db/src/migrate.ts|\
  */lib/foundation*|\
  */lib/llm*|\
  */lib/auth/*)
    BASENAME=$(basename "$FILE_PATH")
    echo "Note: implementation file modified ($BASENAME). If this adds or changes a feature, update docs/crucible/feature-spec.md to reflect it."
    ;;
esac
