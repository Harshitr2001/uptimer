# Uptimer

Uptimer checks your websites, ports, databases and certificates on a schedule, keeps the history, and tells you when something breaks. It is a self-hosted alternative to services like UptimeRobot.

**Live:** https://server-uptimer.netlify.app (the free server sleeps when idle, so the first visit can take about a minute)

## What it does

- **Uptime monitors** for HTTP(S), TCP ports, MongoDB and Redis, from every 10 seconds to once a day. HTTP checks can test the status code, response time and content type, and can send headers, a JSON body and credentials.
- **SSL monitors** that read a certificate's issuer and end date, and alert when it is not trusted or has 14 days or less left.
- **History** with uptime, response times, incidents and every check for the last 24 hours, 7 days or 30 days.
- **Alerts** by email and Slack: one after the chosen number of failures in a row, and one when it works again.
- **Public status page** at `/s/your-name` with the monitors you choose. It is off until you turn it on.
- **Live dashboard** that updates after each check, over a WebSocket. Light and dark themes, on phones too.

## Screenshots

| Monitors | Monitor page |
| --- | --- |
| ![List of monitors with recent checks](screenshots/uptime-tests.png) | ![Response chart and incidents of one monitor](screenshots/test-details.png) |

| Monitor form | Contact groups | Public status page |
| --- | --- | --- |
| ![Form to edit an HTTP monitor](screenshots/http-monitor.png) | ![Contact groups](screenshots/contact-group.png) | ![Public status page with 30 days of history](screenshots/status-page.png) |

## Tech stack

**Backend:** Node.js, TypeScript, Express, Apollo Server (GraphQL and subscriptions), Sequelize, Postgres

**Frontend:** Next.js, React, TypeScript, Apollo Client, Tailwind CSS

## How it works

```
backend/src/
├── checks/         # One file per kind of check. Each returns the same result shape
├── monitoring/     # Scheduler, saving results, alert rules, live updates
├── notifications/  # Email and Slack
├── services/       # Monitors, history, contact groups, status pages, accounts
├── graphql/        # Schema, resolvers, login context
└── db/             # Tables
frontend/src/
├── app/            # Pages
├── features/       # One folder per area. One form and one config per monitor type
├── components/     # Layout and shared controls
└── graphql/        # Typed queries
```

- Each monitor has its own job. It continues from its last check after a restart, never overlaps itself, and at most 25 checks run at once.
- Failure counts are kept in the database, so a restart neither loses nor repeats an alert.
- Checks refuse private network addresses in production, so the server cannot be used to reach its host's network.
- Jobs run inside the API process, so run **one** copy of the server. A second copy would check everything twice.

## Getting started

You need Node.js 22.18 or newer (up to 24) and Postgres. MongoDB and Redis are only needed if you want to monitor them.

### Backend

```bash
cd backend
createdb uptimer
cp .env.example .env    # fill in the required values
npm install
npm run dev             # http://localhost:5000
npm run seed            # optional, for an empty database: demo account and a month of history
```

Settings (`backend/.env`):

| Variable | Description |
| --- | --- |
| `POSTGRES_DB` | Postgres connection string. Missing tables are created on start |
| `CLIENT_URL` | Address of the site, for CORS and links in alerts |
| `SECRET_KEY_ONE`, `SECRET_KEY_TWO`, `JWT_TOKEN` | Login secrets, any long random text |
| `NODE_ENV`, `PORT` | `development` or `production`, and the port (default 5000) |
| `SENDER_EMAIL` | The sender of alert emails |
| `SMTP_HOST`, `SMTP_PORT`, `SENDER_EMAIL_PASSWORD` | Send email through a mail server |
| `RESEND_API_KEY` | Or send email through [Resend](https://resend.com), for hosts that block mail ports |
| `ALLOW_PRIVATE_TARGETS` | `true` lets monitors check private addresses in production |
| `HEARTBEAT_RETENTION_DAYS` | Delete checks older than this. Default `0` keeps everything |

Tests use their own database:

```bash
createdb uptimer_test
npm test                # set TEST_DATABASE_URL if yours needs a user or password
```

### Frontend

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev   # runs on http://localhost:3001
```

Checks: `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. The tests use a mock API, so they need no backend.

Environment variables (`frontend/.env.local`), needed when the API is not on `localhost:5000`:

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_HTTP_SERVER_URL` | URL of the API. The site forwards `/graphql` to it, so the login cookie also works in Safari |
| `NEXT_PUBLIC_WS_SERVER_URL` | URL of the API for live updates |

## Reference

Built while following [GraphQL with Next.js: Build a Fullstack App From Scratch](https://www.udemy.com/course/graphql-with-nextjs-build-a-fullstack-app-from-scratch/).
