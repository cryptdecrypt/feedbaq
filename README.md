# Feedbaq

Classify customer reviews by sentiment, topic and urgency, then work them through a simple team workflow
(new → in review → replied → resolved). Classification is done by [Jev (TypeSafe)](https://typesafe.ai).

Free to self-host. Licensed under AGPL-3.0.

## Self-host

Requirements: Docker with Compose, and a Jev API key.

```bash
cp .env.example .env     # set POSTGRES_PASSWORD and JEV_API_KEY (optionally APP_PORT)
docker compose up -d --build
```

The app listens on `127.0.0.1:${APP_PORT:-3000}`. Put a reverse proxy with HTTPS in front of it before exposing it,
then open the site and create the first admin account (the setup page is only available until the first admin exists).

## Optional features

- **AI reply drafts (local model):** set `COMPOSE_PROFILES=ai` in `.env`, run `docker compose up -d`, then `docker compose exec ollama ollama pull qwen2.5:7b-instruct`. Needs about 8 GB of RAM (Apache-2.0 licensed model). Drafts are written on your server.
- **Hosted mode:** `HOSTED=true` turns on plan limits and trial workspaces, `ALLOW_SIGNUP=true` opens public sign-up. Set `RESEND_API_KEY` and `MAIL_FROM` for email confirmation and password reset emails (without them, reset links are written to the server log).
- **Backups:** `scripts/backup.sh` writes a compressed dump and prunes old ones. Add it to cron (see the comment in the script).
- **Health check:** `GET /api/health`.

## How it works

- Import reviews from CSV (`review` column, optional `rating`). See `sample.csv`.
- Each review is redacted (emails, URLs, phone numbers, card and token patterns) and truncated before it is sent to Jev.
- Topics are configurable per workspace (presets for services, software and restaurants, or your own list).
- Workspaces keep each team's data separate. Roles: admin, editor, viewer. Actions are recorded in an audit log.
- Automation rules assign or update new reviews by urgency, sentiment, category or need for a reply.

## Development

```bash
npm install
npm run dev      # needs DATABASE_URL and JEV_API_KEY, see .env.example
npm run lint && npx tsc --noEmit
```

Note: reviews leave your server for classification (Jev is hosted in the US). Do not import data you are not allowed to share.

## Moving to another server

Export a bundle with `scripts/export.sh`, then run `scripts/bootstrap.sh` on the new machine. See [docs/MIGRATION.md](docs/MIGRATION.md).
