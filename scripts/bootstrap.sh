#!/bin/bash
# Part of Feedbaq (https://feedbaq.my.id).
# Set up Feedbaq on a fresh Ubuntu/Debian server and optionally restore a migration bundle.
# Usage (as a normal sudo user on the new server):
#   curl -fsSL https://raw.githubusercontent.com/cryptdecrypt/feedbaq/main/scripts/bootstrap.sh -o bootstrap.sh
#   bash bootstrap.sh [path/to/feedbaq-migration-*.tar.gz]
set -euo pipefail
BUNDLE="${1:-}"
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
echo "done. Open ports 22/80/443 in the cloud firewall, set DNS A -> this IP, add the cron: 15 3 * * * $HOME/feedbaq/scripts/backup.sh"
