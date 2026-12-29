#!/bin/bash
# Part of Feedbaq.
# Move an install to another domain: updates .env, rebuilds, and keeps the old names redirecting.
# Usage: scripts/set-domain.sh <new-domain> [project] [--email] [--dry-run]     Run from the server.
#   --email    also move the support address and the mail sender (verify the new domain with your mail service first)
#   --dry-run  show the new values and change nothing
# Point the DNS records of BOTH the old and the new names to this server before running it.
set -euo pipefail
NEW=""; P="feedbaq"; EMAIL=0; DRY=0
for a in "$@"; do case "$a" in --email) EMAIL=1 ;; --dry-run) DRY=1 ;; *) if [ -z "$NEW" ]; then NEW="$a"; else P="$a"; fi ;; esac; done
[[ "$NEW" =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || { echo "usage: set-domain.sh <new-domain> [project] [--email] [--dry-run]" >&2; exit 1; }
cd "$(dirname "$0")/.."
[ -f .env ] || { echo "no .env here" >&2; exit 1; }
get() { grep -E "^$1=" .env | tail -1 | cut -d= -f2- || true; }
OLD="$(get DOMAIN)"; [ -n "$OLD" ] || { OLD="$(get APP_URL)"; OLD="${OLD#*://}"; OLD="${OLD%%/*}"; }
[ "$OLD" != "$NEW" ] || { echo "already on $NEW" >&2; exit 1; }
set_kv=()
kv() { set_kv+=("$1=$2"); }
kv DOMAIN "$NEW"; kv APP_URL "https://$NEW"
[ -n "$OLD" ] && kv OLD_DOMAIN "$OLD"
APP="$NEW"
if [ -n "$(get APP_DOMAIN)" ]; then
  APP="app.$NEW"
  kv APP_DOMAIN "$APP"; kv APP_HOST "$APP"; kv MARKETING_HOST "$NEW"; kv DASHBOARD_URL "https://$APP"; kv COOKIE_DOMAIN ".$NEW"
  kv OLD_APP_DOMAIN "$(get APP_DOMAIN)"
fi
[ -n "$(get PRODUCT_ROOT)" ] && { kv PRODUCT_ROOT "$NEW"; kv PRODUCT_DOMAINS "\"echora.$NEW, kasora.$NEW, crewora.$NEW\""; }
[ -n "$(get OPS_DOMAIN)" ] && { kv OPS_DOMAIN "ops.$NEW"; kv OPS_HOST "ops.$NEW"; }
if [ "$EMAIL" = 1 ]; then kv NEXT_PUBLIC_CONTACT_EMAIL "support@$NEW"; kv MAIL_FROM "Feedbaq <noreply@$NEW>"; fi
printf '%s\n' "${set_kv[@]}"
[ "$DRY" = 1 ] && { echo "(dry run: nothing changed)"; exit 0; }
BAK=".env.bak-$(date +%Y%m%d%H%M%S)"; cp .env "$BAK"; chmod 600 "$BAK"
for line in "${set_kv[@]}"; do
  k="${line%%=*}"; t="$(mktemp)"
  { grep -v -E "^$k=" .env || true; printf '%s\n' "$line"; } > "$t"
  cat "$t" > .env; rm -f "$t"
done
docker compose -p "$P" up -d --build
grep -q '^COMPOSE_PROFILES=.*web' .env && docker compose -p "$P" up -d --force-recreate caddy
cat <<MSG

Now on https://$NEW (app: https://$APP). Previous .env: $BAK
Change these yourself, they live outside this server:
  [ ] Google sign-in and Sheets redirect URIs: https://$APP/api/auth/google/callback and https://$APP/api/sheets/callback
  [ ] Paddle: webhook URL https://$NEW/api/paddle/webhook, approved checkout domain, default payment link
  [ ] Midtrans (if used): notification URL https://$NEW/api/midtrans/webhook
  [ ] Mail service (Resend): verify $NEW, then run again with --email or edit MAIL_FROM
  [ ] Tell API customers the new address. Keep the old domain registered so it can redirect.
Everyone signs in again. An app installed on a phone has to be added again.
MSG
