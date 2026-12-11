#!/usr/bin/env bash
# Write e2e-out/summary.md and force-push e2e-out/ as an orphan commit to branch ci-results
# (so results can be read with plain `git fetch`, no Actions token needed).
#   GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_RUN_ID, GITHUB_REF_NAME (Actions env)
set -uo pipefail
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$REPO_DIR/e2e-out"
mkdir -p "$OUT/logs"
[ -f "$OUT/status.txt" ] || echo "e2e NOT RUN (build or emulator step failed before flows; see logs/build-*.txt)" > "$OUT/status.txt"
for f in "$RUNNER_TEMP"/build-*.txt; do [ -f "$f" ] && tail -3000 "$f" > "$OUT/logs/$(basename "$f")"; done

S="$OUT/summary.md"
{
  echo "# TAILRUNNER e2e results"
  echo
  echo "- run: https://github.com/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}"
  echo "- source: \`${GITHUB_REF_NAME}\` @ \`${GITHUB_SHA}\`"
  echo "- date: $(date -u +%FT%TZ)"
  echo
  echo "## Flow status"
  echo '```'
  cat "$OUT/status.txt"
  echo '```'
  for b in "$OUT"/logs/build-*.txt; do
    [ -f "$b" ] || continue
    echo
    echo "## $(basename "$b") (tail)"
    echo '```'
    grep -E 'BUILD (SUCCESSFUL|FAILED)|FAILURE|What went wrong|ERROR|error:' "$b" | tail -15
    tail -25 "$b"
    echo '```'
  done
  for f in "$OUT"/logs/*-maestro.txt; do
    [ -f "$f" ] || continue
    n="$(basename "$f" -maestro.txt)"
    echo
    echo "## $n: Maestro steps"
    echo '```'
    tail -6 "$f"
    [ -f "$OUT/logs/$n-steps.txt" ] && cat "$OUT/logs/$n-steps.txt"
    echo '```'
    if [ -f "$OUT/logs/$n-logcat.txt" ]; then
      echo
      echo "### $n: logcat errors (E/F, ReactNativeJS, crashes)"
      echo '```'
      grep -E ' [EF] |FATAL|ReactNativeJS' "$OUT/logs/$n-logcat.txt" | tail -40
      echo '```'
      echo
      echo "### $n: logcat tail (filtered)"
      echo '```'
      tail -40 "$OUT/logs/$n-logcat.txt"
      echo '```'
    fi
  done
  echo
  echo "## Screenshots"
  (cd "$OUT" && ls shots 2>/dev/null | sed 's/^/- shots\//')
  echo
  echo "## Videos"
  (cd "$OUT" && ls -la video/ demo.mp4 2>/dev/null)
} > "$S"

# git rejects > 100 MB and warns > 50 MB: drop anything >= 49 MB
find "$OUT" -type f -size +49M -print -delete | sed 's/^/dropped (too big): /' >> "$S"

cd "$OUT"
rm -rf .git
git init -q -b ci-results
git config user.name "tailrunner-ci"
git config user.email "tailrunner-ci@users.noreply.github.com"
git add -A
git commit -q -m "ci-results: ${GITHUB_REF_NAME}@${GITHUB_SHA:0:7} run ${GITHUB_RUN_ID}"
git push -f -q "https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git" ci-results:ci-results
git log --oneline -1
