#!/bin/bash
# Part of Feedbaq.
# Copy a fresh migration bundle (database + .env) from the server to THIS computer, so losing the server loses nothing.
# Usage: scripts/pull-backup.sh user@server [ssh_key] [project] [remote_folder] [local_dir]
# The bundle holds secrets: keep local_dir private and out of any repo or cloud share you do not trust.
set -euo pipefail
R="${1:?usage: pull-backup.sh user@server [ssh_key] [project] [remote_folder] [local_dir]}"
KEY="${2:-}"; P="${3:-feedbaq}"; APPDIR="${4:-feedbaq}"; DIR="${5:-$HOME/feedbaq-backups}"
SSH=(-o BatchMode=yes); [ -n "$KEY" ] && SSH+=(-i "$KEY")
umask 077; mkdir -p "$DIR"
OUT="$(ssh "${SSH[@]}" "$R" "cd '$APPDIR' && bash scripts/export.sh '$P'")"
FILE="$(printf '%s\n' "$OUT" | sed -n 's/^bundle ok: \(.*\) (.*$/\1/p')"
[ -n "$FILE" ] || { echo "$OUT" >&2; exit 1; }
scp -q "${SSH[@]}" "$R:$FILE" "$DIR/"
ssh "${SSH[@]}" "$R" "rm -f '$FILE'"
tar -tzf "$DIR/$(basename "$FILE")" >/dev/null
echo "saved: $DIR/$(basename "$FILE")"
