#!/bin/bash
# Part of Feedbaq (https://feedbaq.my.id).
# Create a migration bundle (database dump + .env) to move Feedbaq to another server.
# Usage: scripts/export.sh [project] [out_dir]      The bundle contains secrets: keep it private.
set -euo pipefail
P="${1:-feedbaq}"; OUT_DIR="${2:-$HOME}"; ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DBU="$(docker exec "${P}-db-1" printenv POSTGRES_USER)"; DBN="$(docker exec "${P}-db-1" printenv POSTGRES_DB)"
[ -f "$ROOT/.env" ] || { echo "no .env in $ROOT" >&2; exit 1; }
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
docker exec "${P}-db-1" pg_dump -U "$DBU" -d "$DBN" --no-owner | gzip -9 > "$TMP/db.sql.gz"
gzip -t "$TMP/db.sql.gz"
cp "$ROOT/.env" "$TMP/env"
B="$OUT_DIR/feedbaq-migration-$(date +%Y%m%d-%H%M%S).tar.gz"
( umask 077; tar -czf "$B" -C "$TMP" db.sql.gz env )
echo "bundle ok: $B ($(du -h "$B" | cut -f1)). Contains secrets: transfer over SSH only, delete after use."
