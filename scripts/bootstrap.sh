#!/bin/bash
# Part of Feedbaq (https://feedbaq.my.id).
# Set up Feedbaq on a fresh Ubuntu/Debian server and optionally restore a migration bundle.
# Usage (as a normal sudo user on the new server):
#   curl -fsSL https://raw.githubusercontent.com/cryptdecrypt/feedbaq/main/scripts/bootstrap.sh -o bootstrap.sh
#   bash bootstrap.sh [path/to/feedbaq-migration-*.tar.gz]
set -euo pipefail
BUNDLE="${1:-}"
[ -z "$BUNDLE" ] || BUNDLE="$(cd "$(dirname "$BUNDLE")" && pwd)/$(basename "$BUNDLE")" # the script changes folder below
command -v docker >/dev/null || { echo "installing Docker (get.docker.com)"; curl -fsSL https://get.docker.com | sudo sh; sudo usermod -aG docker "$USER"; }
docker info >/dev/null 2>&1 || SUDO=sudo
[ -d "$HOME/feedbaq/.git" ] || git clone https://github.com/cryptdecrypt/feedbaq.git "$HOME/feedbaq"
cd "$HOME/feedbaq"
if [ -n "$BUNDLE" ]; then ${SUDO:-} bash scripts/restore.sh "$BUNDLE" feedbaq
else
  [ -f .env ] || { cp .env.example .env; echo "Edit .env (POSTGRES_PASSWORD, JEV_API_KEY, DOMAIN...) then run: docker compose up -d --build"; exit 0; }
  ${SUDO:-} docker compose -p feedbaq up -d --build
fi
if grep -q '^COMPOSE_PROFILES=.*ai' .env 2>/dev/null; then
  echo "pulling the local reply model"; ${SUDO:-} docker compose -p feedbaq exec -T ollama ollama pull qwen2.5:7b-instruct </dev/null
fi
# Daily backup and a health check every 5 minutes. Re-running replaces the two lines.
PORT="$(grep -E '^APP_PORT=' .env | cut -d= -f2- || true)"; mkdir -p "$HOME/backups"
if command -v crontab >/dev/null; then
  { crontab -l 2>/dev/null | grep -v -e 'scripts/backup.sh' -e 'scripts/monitor.sh' || true
    echo "15 3 * * * /bin/bash $HOME/feedbaq/scripts/backup.sh feedbaq $HOME/backups 14 >> $HOME/backups/backup.log 2>&1"
    echo "*/5 * * * * /bin/bash $HOME/feedbaq/scripts/monitor.sh http://127.0.0.1:${PORT:-3000}/api/health $HOME/backups >> $HOME/monitor.log 2>&1"
  } | crontab -
  echo "cron installed (backup 03:15, monitor every 5 minutes)"
fi
echo "done. Open ports 22/80/443 (cloud firewall and the server's own), then point the DNS A records to this server."
