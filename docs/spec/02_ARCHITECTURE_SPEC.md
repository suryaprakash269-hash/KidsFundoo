# Architecture Specification

## Goals and boundaries

Build a modular, containerized MVP that can run locally and deploy to AWS, GCP, or Azure without coupling application logic to one provider. The frontend owns interactive presentation; a Python API owns validation, persistence, and future adaptive-service orchestration. PostgreSQL is the system of record.

Phase 1 establishes interfaces for telemetry and future AI/ML services. It does not deploy model workloads or make gameplay dependent on AI services.

## Proposed repository structure

```text
/
├── apps/
│   └── web/                         # Next.js App Router, React, TypeScript, Tailwind
│       ├── app/                     # Routes and layouts
│       ├── components/              # Shared toddler-safe UI
│       └── features/                # Bubble pop, monster feeding, matching
├── services/
│   └── api/                         # FastAPI service
│       ├── app/
│       │   ├── api/v1/              # Versioned HTTP routes
│       │   ├── models/              # Persistence models
│       │   ├── schemas/             # Request/response validation
│       │   └── services/
│       │       ├── ml_difficulty_service.py
│       │       └── agent_companion_service.py
│       └── tests/
├── packages/                        # Shared frontend types/assets if needed
├── docs/
│   ├── spec/
│   └── audit/
├── docker-compose.yml
├── .env.example
└── README.md
```

The frontend uses Next.js App Router, React, TypeScript, Tailwind CSS, Framer Motion, the Web Audio API, and browser speech synthesis. The API uses FastAPI with generated OpenAPI documentation. Keep provider-specific deployment configuration outside domain and game logic.

## Runtime and service boundaries

- **Web app:** renders games and parent UI; owns animation, touch interactions, audio playback, and client-side input state.
- **API:** validates versioned requests, applies telemetry and privacy rules, persists records, and calls service interfaces. Do not trust the client for authorization or event validation.
- **PostgreSQL:** stores append-oriented JSONB gameplay events. Phase 1 does not create or maintain child profiles or parent accounts.
- **Local compose:** runs web, API, and PostgreSQL with health checks and environment-based configuration. Secrets are supplied at runtime and never committed.
- **AI/ML extension points:** isolated service interfaces; implementations can later be replaced or moved to separate workloads without changing the game client contract.

## Data model (initial logical schema)

Use UUID identifiers, UTC timestamps, and migrations; define foreign keys wherever the MVP schema has relationships. Exact ORM and migration tooling are implementation choices.

Phase 1 has no profile or parent-settings tables. Basic play preferences remain local to the device and are not associated with a server identity. Do not collect a child's name, birth date, or other direct identifier.

### `gameplay_events`

| Column | Type | Rule |
| --- | --- | --- |
| `id` | UUID | Primary key |
| `event_id` | UUID | Client-supplied idempotency key; unique |
| `event_type` | text | Allowlisted event name |
| `occurred_at` | timestamptz | Client event time, validated for reasonable bounds |
| `received_at` | timestamptz | Server-assigned ingestion time |
| `session_id` | UUID | Random play-session identifier |
| `payload` | JSONB | Event-specific, schema-validated non-identifying attributes |

Index `received_at`; consider time partitioning only when volume warrants it. Keep event payloads bounded and do not accept arbitrary personal data. A future profile integration requires an explicit schema change and approval.

## HTTP and telemetry contract

All API routes are prefixed `/api/v1`. FastAPI exposes interactive OpenAPI/Swagger docs in development.

### `POST /api/v1/telemetry`

Accept one event or a bounded batch. Return `202 Accepted` only after validation and durable persistence; return a client error for invalid event types or payloads. The route must not return a success-shaped response if storage fails.

Example single-event body:

```json
{
  "event_id": "b8d5bbf5-2561-4e77-8319-51aaeb30ca60",
  "session_id": "0af72811-8c78-41b7-8bc5-320d487db24b",
  "event_type": "item_dragged",
  "occurred_at": "2026-12-30T05:25:00Z",
  "payload": {
    "game_mode": "feed_monster",
    "item_kind": "banana",
    "duration_ms": 820
  }
}
```

Initial event names include `item_tapped`, `item_dragged`, `target_missed`, `level_completed`, and `hesitation_duration_ms`. The hesitation event carries its measured value in a numeric `duration_ms` payload field. Other useful bounded fields may include game mode, round identifier, attempt count, and interaction duration. Do not include names, free-form child text, precise location, or audio.

Contract rules:

- Validate UUIDs, timestamps, event names, payload shape, field lengths, and request size at the API boundary.
- Treat `event_id` as an idempotency key so a retry cannot duplicate a persisted event.
- Phase 1 telemetry has no child profile identifier; do not block play on telemetry availability.
- Client events are observations, not trusted proof of achievement. Compute authoritative progression server-side if later required.
- Return an explicit validation or persistence error; do not silently discard invalid events.
- Apply retention, consent, and deletion policies before production collection. Do not send telemetry to third parties in Phase 1.

Other initial API surface:

- `GET /api/v1/health`: service liveness/readiness information without secrets.
- `GET /api/v1/games/{game_mode}/challenge`: obtain a validated challenge configuration; never return instructional prose or equations for child display.
- There are no parent settings/profile API endpoints in Phase 1. Preferences are local-only. If server-side profiles or parent data are added later, define identity and enforce server-side authorization; the UI gate alone is insufficient.

## Future service interfaces

### Adaptive difficulty: `services/ml_difficulty_service.py`

Define `get_next_challenge_difficulty(child_profile_id, recent_telemetry)` as a clean future service boundary. Phase 1 is anonymous and does not invoke profile-based adaptation; the interface is retained for later profile integration. Its initial implementation should be deterministic, rule-based, and testable: for example, three consecutive wins can raise a configured number range from 1–5 to 1–10. It must have safe bounds, handle missing or sparse telemetry, and never prevent a child from continuing. Keep the interface independent of PyTorch, LangGraph, and provider SDKs so a later model can replace the heuristic.

### Agent companion: `services/agent_companion_service.py`

Define an asynchronous event-listener interface that receives validated gameplay events and can later request personalized encouragement, mini-stories, or parent progress summaries. In Phase 1 it is a no-op/stub with no external model calls and no generated voice requirement. It must not block telemetry ingestion or gameplay; failures are observable to service operators and do not become fabricated success results. Future implementations require privacy, moderation, consent, and latency safeguards.

## Configuration, operations, and quality attributes

- `.env.example` documents names and safe placeholders only; actual secrets remain outside source control.
- Compose configuration supports local web/API/PostgreSQL parity; production deployments may map these services to managed equivalents.
- Provide database migrations, structured logs without child identifiers in routine messages, bounded request sizes, and health checks.
- Use HTTPS and least-privilege database credentials in deployed environments.
- Keep OpenAPI schemas aligned with request validation and add focused tests for telemetry validation/idempotency and service heuristics.
- No AI model, cloud-vendor SDK, or cloud-specific managed service is required to run the MVP.

## Decisions still required before production

Consent and data retention/deletion policy, plus deployment-specific operational controls, need explicit decisions before telemetry is collected in production. Parent authentication/authorization is not needed while Phase 1 has no server-side parent or child profiles; it must be decided before adding them. The parental gate alone is insufficient protection for server-side personal data.
