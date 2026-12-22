#!/usr/bin/env bash
# Releases workflow/gmail-job-watcher.json into the running n8n.
# Keys, settings (trial mode, chat ID, addresses) and the place reached in the mailbox
# stay as they are on the server. The previous version is saved, and put back on failure.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
container="${N8N_CONTAINER:-n8n-n8n-1}"
name="${N8N_WORKFLOW_NAME:-Gmail to Job Watcher - application replies}"
backups="${BACKUP_DIR:-$HOME/n8n-gmail-job-watcher-backups}"
work="/tmp/release-$$"
umask 077

inside() { docker exec "$container" "$@"; }
# n8n prints notices on every command; show them only when the command fails.
n8n() { local log; log=$(inside n8n "$@" 2>&1) || { echo "n8n $1 failed: $(tail -5 <<<"$log")" >&2; return 1; }; }
restart() {
  docker restart "$container" >/dev/null
  for _ in $(seq 1 90); do
    inside node -e 'fetch("http://127.0.0.1:5678/healthz/readiness").then(r=>process.exit(r.ok?0:1),()=>process.exit(1))' 2>/dev/null && return 0
    sleep 2
  done
  echo "n8n did not become healthy" >&2; return 1
}

id=$(inside n8n list:workflow 2>/dev/null | awk -F'|' -v name="$name" '$2 == name { print $1 }')
[[ -n "$id" && "$id" != *$'\n'* ]] || {
  echo "Expected exactly one workflow named \"$name\" in n8n. Import workflow/gmail-job-watcher.json by hand the first time (README)." >&2; exit 1; }

inside mkdir -p "$work"
trap 'inside rm -rf "$work" 2>/dev/null || true' EXIT
docker cp -q scripts/merge.mjs "$container:$work/merge.mjs"
docker cp -q workflow/gmail-job-watcher.json "$container:$work/release.json"
published=true
n8n export:workflow --id="$id" --published --output="$work/live.json" 2>/dev/null || { published=false; n8n export:workflow --id="$id" --output="$work/live.json"; }

inside node "$work/merge.mjs" merge "$work/live.json" "$work/release.json" "$work/next.json"
if inside node "$work/merge.mjs" same "$work/live.json" "$work/next.json"; then
  echo "n8n already runs this version."; exit 0
fi

mkdir -p "$backups"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
docker cp -q "$container:$work/live.json" "$backups/$stamp.json"
# The names are timestamps written above.
# shellcheck disable=SC2012
ls -1t "$backups"/*.json | tail -n +11 | xargs -r rm --
echo "Saved the running version as $stamp.json"

rollback() {
  trap - ERR
  echo "Release failed: putting $stamp.json back" >&2
  n8n import:workflow --input="$work/live.json" || true
  if [[ "$published" == true ]]; then n8n publish:workflow --id="$id" || true; fi
  restart || true
  exit 1
}
trap rollback ERR
n8n import:workflow --input="$work/next.json"
if [[ "$published" == false ]]; then echo "Imported. The workflow is not published, so it stays off."; exit 0; fi
n8n publish:workflow --id="$id"
restart
n8n export:workflow --id="$id" --published --output="$work/now.json"
inside node "$work/merge.mjs" same "$work/next.json" "$work/now.json"
echo "Released $(git rev-parse --short HEAD 2>/dev/null || echo "this version"): published and n8n is healthy"
