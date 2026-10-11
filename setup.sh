#!/bin/sh
# DeepMind dossier — foolproof benchmark runner.
# Checks Node >= 18, runs the C3 grader against the vulnerable baseline,
# prints the score. Zero dependencies.
set -u

cd "$(dirname "$0")/benchmark" || { echo "FAIL: cannot enter benchmark/"; exit 1; }

# 1. Node present?
if ! command -v node >/dev/null 2>&1; then
  echo "FAIL: 'node' not found on PATH. Install Node >= 18 (https://nodejs.org) and re-run."
  exit 1
fi

# 2. Node >= 18?
MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$MAJOR" -lt 18 ]; then
  echo "FAIL: node v$(node -p process.versions.node) found; need >= 18."
  exit 1
fi
echo "node $(node -p process.versions.node) OK"

# 3. Files present?
for f in claim_lifecycle.js grader.js; do
  [ -f "$f" ] || { echo "FAIL: missing $f"; exit 1; }
done

# 4. Run the grader (baseline = vulnerable system, expect 55/100)
echo "--- running grader on vulnerable baseline ---"
node grader.js
echo "---"
echo "Expected: TOTAL 55/100 (S1 attack scenario fails — that is the task to fix)."
echo "A correct patch to claim_lifecycle.js grades 95/100 (S6 needs your CAVEATS.md)."
