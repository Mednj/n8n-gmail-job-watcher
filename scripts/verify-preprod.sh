#!/usr/bin/env bash
# Runs the workflow in a throwaway copy of n8n: no network, no ports, demo data only.
# On the server it uses the exact image production runs. Deleted when done.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
image="${N8N_IMAGE:-$(docker inspect --format '{{.Image}}' "${N8N_CONTAINER:-n8n-n8n-1}")}"
name="n8n-workflow-check-$$"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$name" --network none --memory 1g \
  --tmpfs /work:mode=1777 --entrypoint sleep "$image" 1500 >/dev/null
docker exec "$name" mkdir -p /tmp/check
for path in scripts tests workflow package.json; do docker cp -q "$path" "$name:/tmp/check/"; done
echo "Checking with n8n $(docker exec "$name" n8n --version | tail -1)"
# A new n8n database is built in memory: on the server's disk it takes minutes.
docker exec -e TMPDIR=/work "$name" sh /tmp/check/tests/e2e/run.sh
