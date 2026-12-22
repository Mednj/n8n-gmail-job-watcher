#!/bin/sh
# Runs the real workflow in the real n8n, offline. Needs "n8n" and "node" on the PATH;
# "verify-preprod.sh" runs it inside a throwaway n8n container.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
node "$here/mock.mjs" & mock=$!
trap 'kill $mock 2>/dev/null || true; rm -rf "$work"' EXIT
export N8N_USER_FOLDER="$work" N8N_ENCRYPTION_KEY=demo N8N_DIAGNOSTICS_ENABLED=false \
  N8N_VERSION_NOTIFICATIONS_ENABLED=false N8N_RUNNERS_BROKER_PORT="${N8N_RUNNERS_BROKER_PORT:-5699}"
node "$here/prepare.mjs" "$work"
quiet() { "$@" > "$work/log" 2>&1 || { tail -40 "$work/log"; exit 1; }; }
quiet n8n import:credentials --input="$work/credentials.json"
for mode in trial live; do
  quiet n8n import:workflow --input="$work/$mode.json"
  node -e 'fetch("http://127.0.0.1:9911/reset")'
  quiet n8n execute --id="demo-$mode"
  node "$here/check.mjs" "$mode" || { tail -40 "$work/log"; exit 1; }
done
