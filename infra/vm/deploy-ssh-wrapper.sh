#!/bin/sh
set -eu
case "${SSH_ORIGINAL_COMMAND:-}" in
  "release "*) ;;
  *) echo "Only release deployment is allowed." >&2; exit 2 ;;
esac
exec sudo -n /usr/local/sbin/vnutri-deploy-release "$SSH_ORIGINAL_COMMAND"
