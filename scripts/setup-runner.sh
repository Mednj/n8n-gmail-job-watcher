#!/usr/bin/env bash
# One-time setup, run on the server with sudo: installs the GitHub runner that releases
# this workflow. Asks for the token shown at Settings > Actions > Runners > New runner.
set -Eeuo pipefail
repo="https://github.com/Mednj/n8n-gmail-job-watcher"
dir=/opt/n8n-workflow-runner
user=job-runner
[[ $EUID -eq 0 ]] || { echo "Run it with sudo." >&2; exit 1; }
id "$user" >/dev/null
[[ ! -e "$dir/.runner" ]] || { echo "A runner is already set up in $dir."; exit 0; }
read -rsp "Runner token (hidden while you paste): " token </dev/tty; echo
version=$(curl -fsSL -o /dev/null -w '%{url_effective}' https://github.com/actions/runner/releases/latest)
version=${version##*/v}
mkdir -p "$dir"
curl -fsSL "https://github.com/actions/runner/releases/download/v$version/actions-runner-linux-x64-$version.tar.gz" | tar xz -C "$dir"
chown -R "$user": "$dir"
cd "$dir"
runuser -u "$user" -- ./config.sh --unattended --url "$repo" --token "$token" \
  --name n8n-workflow-server --labels n8n-gmail-job-watcher
./svc.sh install "$user"
./svc.sh start
echo "Done: the runner is installed and starts with the server."
