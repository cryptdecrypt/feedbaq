#!/bin/bash
# Part of Feedbaq (https://feedbaq.my.id).
# Daily Postgres backup. Usage: scripts/backup.sh [project] [dir] [keep_days]
# Cron example: 15 3 * * * /home/ubuntu/feedbaq/scripts/backup.sh feedbaq /home/ubuntu/backups 14
set -euo pipefail
P="${1:-feedbaq}"; DIR="${2:-$HOME/backups}"; KEEP="${3:-14}"
DBU="$(docker exec "${P}-db-1" printenv POSTGRES_USER)"; DBN="$(docker exec "${P}-db-1" printenv POSTGRES_DB)"
mkdir -p "$DIR"; chmod 700 "$DIR"
OUT="$DIR/feedbaq-$(date +%Y%m%d-%H%M%S).sql.gz"
docker exec "${P}-db-1" pg_dump -U "$DBU" -d "$DBN" --no-owner | gzip -9 > "$OUT.tmp"
gzip -t "$OUT.tmp" && mv "$OUT.tmp" "$OUT" && chmod 600 "$OUT"
find "$DIR" -name 'feedbaq-*.sql.gz' -mtime +"$KEEP" -delete
echo "backup ok: $OUT ($(du -h "$OUT" | cut -f1))"
