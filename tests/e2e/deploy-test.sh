#!/usr/bin/env bash
# Tries scripts/deploy.sh on a throwaway n8n: a release, the same release again, and a
# broken release that must be rolled back.
set -Eeuo pipefail
cd "$(dirname "$0")/../.."
export N8N_CONTAINER="n8n-deploy-test-$$" BACKUP_DIR; BACKUP_DIR=$(mktemp -d)
work=$(mktemp -d); original=$(mktemp); cp workflow/gmail-job-watcher.json "$original"
finish() { cp "$original" workflow/gmail-job-watcher.json; docker rm -f "$N8N_CONTAINER" >/dev/null 2>&1 || true; rm -rf "$work" "$BACKUP_DIR"; }
trap finish EXIT
fail() { echo "FAILED: $1" >&2; exit 1; }
inside() { docker exec "$N8N_CONTAINER" "$@"; }
healthy() { for _ in $(seq 1 60); do inside node -e 'fetch("http://127.0.0.1:5678/healthz/readiness").then(r=>process.exit(r.ok?0:1),()=>process.exit(1))' 2>/dev/null && return; sleep 2; done; fail "n8n did not start"; }
published() { inside n8n export:workflow --id=demo-old --published --output=/tmp/now.json >/dev/null 2>&1; docker cp -q "$N8N_CONTAINER:/tmp/now.json" "$work/now.json"; }

docker run -d --name "$N8N_CONTAINER" --network none -e N8N_ENCRYPTION_KEY=demo -e N8N_DIAGNOSTICS_ENABLED=false "$N8N_IMAGE" >/dev/null
healthy
node tests/e2e/prepare.mjs "$work"
node tests/e2e/old-version.mjs "$work/old.json"
for file in credentials old; do docker cp -q "$work/$file.json" "$N8N_CONTAINER:/tmp/$file.json"; done
inside n8n import:credentials --input=/tmp/credentials.json >/dev/null 2>&1
inside n8n import:workflow --input=/tmp/old.json >/dev/null 2>&1
inside n8n publish:workflow --id=demo-old >/dev/null 2>&1
docker restart "$N8N_CONTAINER" >/dev/null; healthy

echo "-- first release"
bash scripts/deploy.sh | tee "$work/out"; grep -q "^Released" "$work/out" || fail "no release"
published; node tests/e2e/check-release.mjs "$work/now.json"
echo "-- same release again"
bash scripts/deploy.sh | tee "$work/out"; grep -q "already runs" "$work/out" || fail "released twice"
echo "-- broken release"
node -e 'const fs=require("fs"),f="workflow/gmail-job-watcher.json",w=JSON.parse(fs.readFileSync(f));w.nodes.find(n=>n.name==="Read the answer").type="n8n-nodes-base.doesNotExist";fs.writeFileSync(f,JSON.stringify(w))'
if bash scripts/deploy.sh; then fail "a broken release was accepted"; fi
published; node tests/e2e/check-release.mjs "$work/now.json"
echo "Deploy, repeat and rollback all behave."
