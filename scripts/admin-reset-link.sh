#!/usr/bin/env bash
# Part of Feedbaq (https://feedbaq.my.id).
# Prints a one-time password reset link for a user, without needing email. Run on the server, from the project folder.
# Usage: bash scripts/admin-reset-link.sh [user-email]   (default: the first admin)
set -euo pipefail
PROJECT="${COMPOSE_PROJECT:-feedbaq}"
DBU="$(docker exec "${PROJECT}-db-1" printenv POSTGRES_USER)"; DBN="$(docker exec "${PROJECT}-db-1" printenv POSTGRES_DB)"
APP_URL="$(grep -E '^APP_URL=' .env 2>/dev/null | cut -d= -f2- || true)"; APP_URL="${APP_URL:-http://localhost:3001}"
TOK="$(openssl rand -hex 32)"; HASH="$(printf '%s' "$TOK" | sha256sum | cut -d' ' -f1)"
EMAIL="${1:-}"
WHERE="id = (SELECT id FROM app_user WHERE role = 'admin' ORDER BY id LIMIT 1)"
[ -n "$EMAIL" ] && WHERE="email = lower('${EMAIL//\'/}')"
docker exec -i "${PROJECT}-db-1" psql -U "$DBU" -d "$DBN" -At <<SQL >/dev/null
DELETE FROM auth_token WHERE kind = 'reset' AND user_id IN (SELECT id FROM app_user WHERE $WHERE);
INSERT INTO auth_token (token_hash, user_id, kind, expires_at) SELECT '$HASH', id, 'reset', now() + interval '2 hours' FROM app_user WHERE $WHERE;
SQL
echo "Open this link within 2 hours (single use):"
echo "${APP_URL%/}/reset?token=$TOK"
