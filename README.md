# ReviewPilot

Classify customer reviews by sentiment, topic and urgency, then work them through a simple team workflow
(new → in review → replied → resolved). Classification runs through an external AI classification API.

Free to self-host. Licensed under AGPL-3.0.

## Self-host

Requirements: Docker with Compose, and a classification API key.

```bash
cp .env.example .env     # set POSTGRES_PASSWORD and JEV_API_KEY (optionally APP_PORT)
docker compose up -d --build
```

The app listens on `127.0.0.1:${APP_PORT:-3000}`. Put a reverse proxy with HTTPS in front of it before exposing it,
then open the site and create the first admin account (the setup page is only available until the first admin exists).

## How it works

- Import reviews from CSV (`review` column, optional `rating`). See `sample.csv`.
- Each review is redacted (emails, URLs, phone numbers, card and token patterns) and truncated before it is sent to the classification API.
- Topics are configurable per workspace (presets for services, software and restaurants, or your own list).
- Roles: admin, editor, viewer. Actions are recorded in an audit log.

## Development

```bash
npm install
npm run dev      # needs DATABASE_URL and JEV_API_KEY, see .env.example
npm run lint && npx tsc --noEmit
```

Note: reviews leave your server for classification (the provider is hosted in the US). Do not import data you are not allowed to share.
