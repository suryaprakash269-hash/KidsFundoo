# KidsFundoo

KidsFundoo is an anonymous, play-first number game experience for children ages 2–5. The Phase 1 games are Bubble Pop, Feed the Monster, and Shape Match; no login or child profile is needed.

## Run locally with Docker Compose

1. Copy `.env.example` to `.env` and replace the local-only password if desired.
2. Run `docker compose up --build`.
3. Open `http://localhost:3000`. The FastAPI OpenAPI UI is at `http://localhost:8000/docs`.

The PostgreSQL container creates the initial telemetry schema on its first start. The example credentials are for local development only; provide managed secrets and deployment-specific security controls in production. To start fresh, remove the named `postgres-data` volume only if its data is no longer needed.

## Run the web app outside Docker

Install Node.js 22 or later, then run:

```sh
npm install
npm run dev:web
```

The web app expects the API at `NEXT_PUBLIC_API_BASE_URL` (defaults to `http://localhost:8000`). To run only the web app, it remains playable without telemetry storage; delivery failures are logged and do not interrupt play.

## Run the API outside Docker

Start PostgreSQL using Compose, create a Python virtual environment, install `services/api/requirements-dev.txt`, and start the API from `services/api`:

```sh
uvicorn app.main:app --reload
```

Set `DATABASE_URL` to a PostgreSQL URL reachable from the host (for example, `postgresql://kidsfundoo:local-only-change-me@localhost:5432/kidsfundoo`) and `CORS_ORIGINS` to the web origin. Run API tests from `services/api` with `pytest`.

## Project docs

- [Product specification](docs/spec/01_PRODUCT_SPEC.md)
- [Architecture specification](docs/spec/02_ARCHITECTURE_SPEC.md)
- [Decision log](docs/audit/DECISION_LOG.md)
