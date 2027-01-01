# Uptimer

A full-stack, self-hosted alternative to services like UptimeRobot or Better Uptime. It periodically pings your infrastructure, records the results as a time series of "heartbeats," and notifies you by email when something goes down or a certificate is about to expire.

## What it does

- **Multi-protocol monitoring** — add a monitor for an **HTTP(S)** endpoint, a raw **TCP** port, a **MongoDB** connection, or a **Redis** connection. Each monitor runs on its own configurable interval via a cron-based scheduler and records uptime/downtime, response time, and status codes as heartbeats.
- **SSL certificate monitoring** — point it at a domain and it checks certificate validity and days-until-expiry on a schedule, so you find out before a cert lapses rather than after.
- **Dashboard** — every monitor with its recent checks, uptime and response time. A monitor page shows a response chart, incidents and each check for 24 hours, 7 days or 30 days.
- **Public status page** — a shareable page at `/s/<your-slug>` with the current state and the last 30 days of each monitor. You switch it on and choose its address under "Status page".
- **Email notifications** — notification groups define who gets emailed (and with what templates) when a monitor's status changes or an SSL cert is close to expiring.
- **Auth** — cookie/JWT-based session auth gates the dashboard (login / create-account), while the status page stays public.
- **Live updates** — with auto refresh on, a GraphQL subscription (over WebSockets) updates the dashboard as checks finish.

## Screenshots

| Monitors | Monitor page |
| --- | --- |
| ![List of monitors with recent checks](screenshots/uptime-tests.png) | ![Response chart and incidents of one monitor](screenshots/test-details.png) |

| Monitor form | Contact groups | Public status page |
| --- | --- | --- |
| ![Form to edit an HTTP monitor](screenshots/http-monitor.png) | ![Contact groups](screenshots/contact-group.png) | ![Public status page with 30 days of history](screenshots/status-page.png) |

## Tech Stack

**Backend** — Node.js, Express, Apollo Server (GraphQL + subscriptions), Sequelize/Postgres, MongoDB, Redis, TypeScript

**Frontend** — Next.js 16, React 19, Apollo Client 4, Tailwind CSS 4, Zod, TypeScript, Vitest

## Project Structure

```
uptimer/
├── backend/     # GraphQL API, monitors, and background jobs
└── frontend/    # Next.js client
```

## Getting Started

### Backend

```bash
cd backend
cp .env.example .env   # fill in the required values
npm install
npm run dev             # starts the API in watch mode
```

Environment variables (`backend/.env`):

| Variable | Description |
| --- | --- |
| `POSTGRES_DB` | Postgres connection string |
| `NODE_ENV` | `development` / `production` |
| `SECRET_KEY_ONE` / `SECRET_KEY_TWO` | Cookie session secrets |
| `JWT_TOKEN` | JWT signing secret |
| `SENDER_EMAIL` / `SENDER_EMAIL_PASSWORD` | Credentials for outgoing status/alert emails |
| `CLIENT_URL` | URL of the frontend, for CORS and email links |
| `PORT` | Port the API listens on |

You'll also need Postgres, MongoDB, and Redis instances running and reachable.

### Frontend

```bash
cd frontend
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
