#!/bin/bash
# Daily Postgres backup. Usage: scripts/backup.sh [project] [dir] [keep_days]
# Cron example: 15 3 * * * /home/ubuntu/reviewpilot/scripts/backup.sh reviewpilot /home/ubuntu/backups 14
set -euo pipefail
P="${1:-reviewpilot}"; DIR="${2:-$HOME/backups}"; KEEP="${3:-14}"
mkdir -p "$DIR"; chmod 700 "$DIR"
OUT="$DIR/reviewpilot-$(date +%Y%m%d-%H%M%S).sql.gz"
docker exec "${P}-db-1" pg_dump -U reviewpilot -d reviewpilot --no-owner | gzip -9 > "$OUT.tmp"
gzip -t "$OUT.tmp" && mv "$OUT.tmp" "$OUT" && chmod 600 "$OUT"
find "$DIR" -name 'reviewpilot-*.sql.gz' -mtime +"$KEEP" -delete
echo "backup ok: $OUT ($(du -h "$OUT" | cut -f1))"
