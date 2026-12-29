# Feedbaq

Turn customer reviews into clear next steps, and run the front desk with the same tool: cashier, bookings,
customers, stock, staff attendance and leave, and reports.

**Prefer not to run a server?** The hosted service at [feedbaq.my.id](https://feedbaq.my.id) sells three products, each with its own subscription: **Echora** (customer reviews with AI), **Kasora** (cashier and booking) and **Crewora** (staff attendance and pay). Each has a free plan; paid plans start at $7 a month.

Self-hosting is available under AGPL-3.0.

## Self-host

Requirements: Docker with Compose, and an API key for the classification service (see `.env.example`).

```bash
cp .env.example .env     # set POSTGRES_PASSWORD and JEV_API_KEY (optionally APP_PORT)
docker compose up -d --build
```

The app listens on `127.0.0.1:${APP_PORT:-3000}`. Put a reverse proxy with HTTPS in front of it before exposing it,
then open the site and create the first admin account (the setup page is only available until the first admin exists).

## Optional features

- **AI reply drafts:** set `COMPOSE_PROFILES=ai` in `.env` to draft replies on your own server. Needs about 8 GB of RAM; see `docker-compose.yml`.
- **Hosted mode:** `HOSTED=true` turns on plan limits and trial workspaces, `ALLOW_SIGNUP=true` opens public sign-up. Set `RESEND_API_KEY` and `MAIL_FROM` for email confirmation and password reset emails (without them, reset links are written to the server log).
- **Backups:** `scripts/backup.sh` writes a compressed dump and prunes old ones. Add it to cron (see the comment in the script).
- **Health check:** `GET /api/health`.

## Documentation

Features, deployment, architecture and measured performance: [feedbaq.my.id/docs](https://feedbaq.my.id/docs).

## How it works

- Cashier, bookings, customers, stock, expenses and reports, plus public review and booking pages with QR codes.
- Product photos, barcode labels, receipt design, and CSV import and export of products.
- Employee roles, clock in and out, optional location check, leave requests and approval.
- Shift schedule and swaps, overtime, claims, salary loans, payroll and branches.
- Import reviews from CSV (`review` column, optional `rating`). See `sample.csv`.
- Each review is redacted (emails, URLs, phone numbers, card and token patterns) and truncated before it is sent to the classification service.
- Topics are configurable per workspace (presets for services, software and restaurants, or your own list).
- Workspaces keep each team's data separate. Roles: admin, manager, viewer, cashier, staff. Actions are recorded in an audit log.
- Automation rules assign or update new reviews by urgency, sentiment, category or need for a reply.

## Development

```bash
npm install
npm run dev      # needs DATABASE_URL and JEV_API_KEY, see .env.example
npm run lint && npx tsc --noEmit
```

Note: reviews leave your server for classification (the service is hosted in the US). Do not import data you are not allowed to share.

## Moving to another server

Export a bundle with `scripts/export.sh`, then run `scripts/bootstrap.sh` on the new machine. See [docs/MIGRATION.md](docs/MIGRATION.md).
