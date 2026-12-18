#!/usr/bin/env bash
# Set up Energytropy on macOS or Linux from a fresh clone.
# Usage: bash scripts/bootstrap.sh [--link]
set -euo pipefail

LINK=0
for arg in "$@"; do
  case "$arg" in
    --link) LINK=1 ;;
    -h|--help)
      echo "Usage: bash scripts/bootstrap.sh [--link]"
      exit 0
      ;;
    *)
      echo "error: unknown argument: $arg" >&2
      exit 1
      ;;
  esac
done

step() {
  printf '\n==> %s\n' "$1"
}

fail() {
  printf 'error: %s\n' "$1" >&2
  exit 1
}

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

step "Checking Node.js"
if ! command -v node >/dev/null 2>&1; then
  fail "Node.js is not installed. Install Node 22 or newer from https://nodejs.org/"
fi
NODE_VERSION="$(node --version)"
MAJOR="${NODE_VERSION#v}"
MAJOR="${MAJOR%%.*}"
if [ "$MAJOR" -lt 22 ]; then
  fail "Node.js 22+ is required; found $NODE_VERSION."
fi
echo "node $NODE_VERSION"

step "Installing dependencies"
npm install || fail "npm install failed."

step "Typecheck"
npm run typecheck || fail "typecheck failed."

step "Tests"
npm test || fail "tests failed."

step "Build"
npm run build || fail "build failed."

if [ "$LINK" -eq 1 ]; then
  step "Linking the energy command (npm link)"
  npm link || echo "warn: npm link failed. Use 'npm run dev -- <command>' instead." >&2
fi

step "Doctor"
node bin/energy.mjs doctor || true

step "Next steps"
cat <<'EOF'
  1. npm install -g omniroute && omniroute
  2. In the OmniRoute dashboard, connect 3+ free providers, hide paid models, create an endpoint key.
  3. node bin/energy.mjs init --target all
  4. export OMNIROUTE_API_KEY="..."   # do not commit it
  5. node bin/energy.mjs doctor --gateway http://127.0.0.1:20128/v1 --network
  6. node bin/energy.mjs bench --model auto/coding:free

Docs: README.md (English) / README.pt-BR.md (Portugues)
EOF
