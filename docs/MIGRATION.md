# Moving Feedbaq to another server

Everything lives in Docker volumes plus one `.env` file, so a move takes about 10 minutes.

## 1. On the old server
```bash
cd ~/reviewpilot
bash scripts/export.sh reviewpilot ~      # creates ~/feedbaq-migration-<date>.tar.gz (database + .env)
```
The bundle contains secrets (database password, API keys). Move it over SSH only and delete it afterwards.

## 2. On the new server (fresh Ubuntu/Debian, 2 vCPU / 4 GB+ RAM, 12 GB+ if you run the local reply model)
```bash
scp old-server:~/feedbaq-migration-*.tar.gz .
curl -fsSL https://raw.githubusercontent.com/cryptdecrypt/feedbaq/main/scripts/bootstrap.sh -o bootstrap.sh
bash bootstrap.sh feedbaq-migration-*.tar.gz
```
`bootstrap.sh` installs Docker, clones the repo, restores the database and `.env`, starts the stack and pulls the reply model if `COMPOSE_PROFILES` includes `ai`.

## 3. Switch over
1. Open ports 22, 80, 443 in the new provider's firewall.
2. Change the DNS `A` records (`@` and `www`) to the new IP. Keep the TTL low beforehand (5-15 min).
3. Caddy issues the HTTPS certificate on its own once DNS points at the new server.
4. Check `https://your-domain/api/health`, sign in, then stop the old stack: `docker compose -p reviewpilot down`.
5. Add the backup cron on the new server: `15 3 * * * ~/reviewpilot/scripts/backup.sh reviewpilot ~/backups 14`

## Restore a plain backup
`bash scripts/restore.sh ~/backups/reviewpilot-<date>.sql.gz` (replaces the current database).

## Not in the bundle
Let's Encrypt certificates (reissued automatically) and the Ollama model (re-pulled by `bootstrap.sh`).
