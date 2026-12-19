#!/bin/bash
# Part of Feedbaq (https://feedbaq.my.id).
# Health monitor for a single-server install. Checks the app, disk, memory and the age of the newest backup.
# Usage: scripts/monitor.sh [health_url, default http://127.0.0.1:3001/api/health] [backup_dir]
# Cron (every 5 minutes): */5 * * * * ALERT_WEBHOOK=https://hooks.slack.com/... /home/ubuntu/feedbaq/scripts/monitor.sh >> /home/ubuntu/monitor.log 2>&1
# ALERT_WEBHOOK is optional (Slack or Discord incoming webhook). Without it the problems are only logged.
set -uo pipefail
URL="${1:-http://127.0.0.1:3001/api/health}"; BK="${2:-$HOME/backups}"
STATE="${MONITOR_STATE:-$HOME/.monitor_state}"
problems=()
code="$(curl -s -o /dev/null -m 10 -w '%{http_code}' "$URL" || true)"; code="${code:-000}"
[ "$code" = 200 ] || problems+=("app health check returned $code")
disk="$(df / | awk 'NR==2{gsub("%","",$5); print $5}')"
[ "$disk" -lt 85 ] || problems+=("disk is ${disk}% full")
mem="$(free | awk '/Mem:/{printf "%d", $7/$2*100}')"
[ "$mem" -gt 8 ] || problems+=("only ${mem}% memory available")
newest="$(find "$BK" -name 'feedbaq-*.sql.gz' -o -name 'reviewpilot-*.sql.gz' 2>/dev/null | xargs -r ls -t 2>/dev/null | head -1)"
if [ -z "$newest" ] || [ -n "$(find "$newest" -mmin +1560 2>/dev/null)" ]; then problems+=("no backup in the last 26 hours"); fi
now="$(date '+%F %T')"
if [ ${#problems[@]} -eq 0 ]; then
  echo "$now ok (disk ${disk}%, mem free ${mem}%)"; rm -f "$STATE"; exit 0
fi
msg="Feedbaq alert: $(IFS='; '; echo "${problems[*]}")"
echo "$now $msg"
# Alert at most once per 6 hours for the same problem set.
sig="$(echo "$msg" | cksum | cut -d' ' -f1)"
if [ -n "${ALERT_WEBHOOK:-}" ] && ! { [ -f "$STATE" ] && [ "$(cut -d' ' -f1 "$STATE")" = "$sig" ] && [ -z "$(find "$STATE" -mmin +360)" ]; }; then
  curl -s -m 10 -H 'Content-Type: application/json' -d "{\"text\":\"$msg\",\"content\":\"$msg\"}" "$ALERT_WEBHOOK" >/dev/null && echo "$sig" > "$STATE"
fi
exit 1
