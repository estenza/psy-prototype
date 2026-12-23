#!/bin/sh
set -eu
case "${SSH_ORIGINAL_COMMAND:-}" in
  "rollback") ;;
  "release "*)
    release_sha=${SSH_ORIGINAL_COMMAND#release }
    case "$release_sha" in
      *[!0-9a-f]*|'') echo "Only release with a commit id is allowed." >&2; exit 2 ;;
    esac
    [ "${#release_sha}" -eq 40 ] || { echo "Only release with a 40-character commit id is allowed." >&2; exit 2; }
    ;;
  *) echo "Only release deployment is allowed." >&2; exit 2 ;;
esac
exec sudo -n /usr/local/sbin/vnutri-deploy-release "$SSH_ORIGINAL_COMMAND"
