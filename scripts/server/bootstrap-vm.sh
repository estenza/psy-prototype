#!/usr/bin/env bash

set -euo pipefail

[[ "$(id -u)" -eq 0 ]] || { echo "Run as root." >&2; exit 1; }
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"

for command in node systemctl sudo install useradd visudo; do
  command -v "$command" >/dev/null || { echo "Missing required command: $command" >&2; exit 1; }
done
[[ "$(node -p 'process.versions.node.split(".")[0]')" == "22" ]] || { echo "Node.js 22 is required." >&2; exit 1; }

if ! id vnutri >/dev/null 2>&1; then
  useradd --system --create-home --home-dir /opt/vnutri --shell /usr/sbin/nologin vnutri
fi
if ! id vnutri-deploy >/dev/null 2>&1; then
  useradd --system --create-home --home-dir /var/lib/vnutri-deploy --shell /bin/sh vnutri-deploy
  passwd -l vnutri-deploy >/dev/null
fi

install -d -o vnutri -g vnutri -m 0755 /opt/vnutri/releases
install -d -o root -g vnutri -m 0750 /etc/vnutri
install -d -o root -g root -m 0755 /usr/local/sbin
install -d -o root -g root -m 0755 /usr/local/bin
install -d -o vnutri-deploy -g vnutri-deploy -m 0700 /var/lib/vnutri-deploy/.ssh
install -d -o vnutri -g vnutri -m 0750 /var/lib/vnutri /var/log/vnutri /var/backups/vnutri/postgres

install -o root -g root -m 0755 "$ROOT/scripts/server/deploy-release.sh" /usr/local/sbin/vnutri-deploy-release
install -o root -g root -m 0755 "$ROOT/infra/vm/deploy-ssh-wrapper.sh" /usr/local/sbin/vnutri-deploy-ssh
install -o root -g root -m 0644 "$ROOT/infra/vm/systemd/vnutri.service" /etc/systemd/system/vnutri.service
install -o root -g root -m 0644 "$ROOT/infra/vm/systemd/vnutri-domain-events.service" /etc/systemd/system/vnutri-domain-events.service
install -o root -g root -m 0644 "$ROOT/infra/vm/systemd/vnutri-domain-events.timer" /etc/systemd/system/vnutri-domain-events.timer
ln -sfn "$(command -v node)" /usr/local/bin/vnutri-node
printf '%s\n' 'vnutri-deploy ALL=(root) NOPASSWD: /usr/local/sbin/vnutri-deploy-release *' > /etc/sudoers.d/vnutri-deploy
chmod 0440 /etc/sudoers.d/vnutri-deploy
visudo -cf /etc/sudoers.d/vnutri-deploy
systemctl daemon-reload
systemctl enable vnutri.service
systemctl enable --now vnutri-domain-events.timer

echo 'Base service installed. Add the approved public key to /var/lib/vnutri-deploy/.ssh/authorized_keys with restrict,command="/usr/local/sbin/vnutri-deploy-ssh". Configure /etc/vnutri/app.env before starting the service.'
