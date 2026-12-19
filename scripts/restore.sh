#!/bin/bash
# Part of Feedbaq (https://feedbaq.my.id).
# Restore a database dump (.sql.gz) or a migration bundle (.tar.gz) into a stack, then start everything.
# Usage: scripts/restore.sh <file> [project]     Run from the repo folder on the NEW server.
# WARNING: replaces the current database contents of that project.
set -euo pipefail
F="${1:?usage: restore.sh <file.sql.gz|bundle.tar.gz> [project]}"; P="${2:-feedbaq}"
cd "$(dirname "$0")/.."
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
case "$F" in
  *feedbaq-migration-*.tar.gz)
    tar -xzf "$F" -C "$TMP"; SQL="$TMP/db.sql.gz"
    [ -f .env ] || { cp "$TMP/env" .env; chmod 600 .env; echo ".env restored from the bundle"; } ;;
  *.sql.gz) SQL="$F" ;;
  *) echo "unsupported file: $F" >&2; exit 1 ;;
esac
gzip -t "$SQL"
docker compose -p "$P" up -d db
DBU="$(docker exec "${P}-db-1" printenv POSTGRES_USER)"; DBN="$(docker exec "${P}-db-1" printenv POSTGRES_DB)"
echo -n "waiting for the database"; for i in $(seq 1 40); do docker exec "${P}-db-1" pg_isready -U "$DBU" -d "$DBN" >/dev/null 2>&1 && break; echo -n .; sleep 2; done; echo
docker compose -p "$P" stop app >/dev/null 2>&1 || true
docker exec -i "${P}-db-1" psql -U "$DBU" -d "$DBN" -v ON_ERROR_STOP=1 -q -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;' >/dev/null
gunzip -c "$SQL" | docker exec -i "${P}-db-1" psql -U "$DBU" -d "$DBN" -v ON_ERROR_STOP=1 -q >/dev/null
echo "restored: $(docker exec "${P}-db-1" psql -U "$DBU" -d "$DBN" -tAc 'select count(*) from feedback') feedback rows, $(docker exec "${P}-db-1" psql -U "$DBU" -d "$DBN" -tAc 'select count(*) from app_user') users"
docker compose -p "$P" up -d --build
echo "started. Point your DNS A record to this server's IP, open ports 80/443, and check /api/health."
