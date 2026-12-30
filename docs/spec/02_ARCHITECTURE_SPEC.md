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
│       └── features/                # Phase 1 games and Phase 2 number-play modes
│           ├── challenges.ts        # Shared browser-side mode/tier and bounded generators
│           └── phase-two-game.tsx   # Five expanded play panels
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
│           ├── test_game_challenges.py
│           └── test_difficulty.py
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

## Phase 2: Game state, generation, and difficulty contracts

### Shared domain types

Define a shared typed domain contract in the web app and API:

```text
GameMode =
  bubbles | monster | matching |
  addition | subtraction | big_small | ascending | descending
DifficultyLevel = low | medium | high
GameNumber = integer constrained to 0..99 inclusive
```

All client-generated challenge state and API schemas must use these contracts. Reject booleans, floats, strings, negatives, and values above 99 where an integer is required; in Python, explicitly account for `bool` being a subclass of `int`. Number validation is not merely display formatting: validate before a challenge is accepted, rendered, or recorded.

### Challenge state

Represent a challenge as a validated, serializable state object:

| Field | Contract |
| --- | --- |
| `game_mode` | One of the eight `GameMode` values |
| `difficulty_level` | `low`, `medium`, or `high` |
| `challenge_id` | Random UUID for deduplication and round correlation |
| `operands` | Bounded list of zero or more validated `GameNumber` integers |
| `answer` | Validated `GameNumber`; optional until a mode requires it |
| `choices` | Bounded list of unique `GameNumber` options, each 0–99 |
| `attempt_count` | Non-negative integer |
| `started_at` | Timezone-aware timestamp used to derive attempt duration |
| `is_complete` | Boolean state; only set after the mode-specific invariant is met |

Keep transient selections, drag positions, and animations in the frontend. Generate the challenge from a typed generator, validate its invariants, and only then publish it to UI state. Resetting/changing a mode creates fresh challenge state; no server-side child profile is introduced.

### Difficulty tier configuration

Use one shared configuration per tier so generators, parent controls, API challenge responses, and tests use the same bounds:

| Level | Ordinary challenge value range | Visual representation |
| --- | --- | --- |
| Low | 1–9 | Individual countable objects and digits |
| Medium | 10–20 | Grouped bundles and digits |
| High | 10–99 | Two-digit grouped bundles, with relative size/weight cues |

The global validator is always `0 <= n <= 99`. Zero is valid for a derived subtraction remainder even when it is outside the tier's ordinary challenge range. Difficulty selection never changes the global validator. Existing Phase 1 modes retain their existing range/behavior.

### Problem generation and invariant validators

Every generator must be deterministic under an injected seed for tests, and use a final common validator before returning state. For every generated numeric field, enforce integer-ness and `0 <= n <= 99`.

- **Addition / Basket Combine:** generate non-negative addends whose sum is at most 99; `answer == sum(operands)`. Keep the resulting challenge within the selected tier where feasible; high-tier operands remain two-digit and their sum cannot exceed 99. Render the addends as baskets/objects and the answer as a number choice, never as a written equation.
- **Subtraction / Hungry Monster:** require `0 <= removed <= starting <= 99`; `answer == starting - removed`, therefore `answer >= 0`. The answer may be zero. Display the requested take-away with objects and bundles.
- **Big/small / Jungle Seesaw:** require exactly two distinct operands, both 0–99; the expected answer is one of the operands selected by the requested visual comparison.
- **Rocket stairs / Rainbow slide:** require 3–4 unique operands, all 0–99. The expected placement is the ascending or descending sort of the same values, respectively. Do not trust client-provided order as proof of a correct round.
- Validate the number of operands and choices, list uniqueness where specified, mode/difficulty compatibility, arithmetic relation, and answer membership—not only the individual numeric bounds.
- API challenge creation/validation and telemetry ingestion must reject out-of-range, malformed, or internally inconsistent values with an explicit client error.

## Phase 2 telemetry contract delta

Keep `POST /api/v1/telemetry`, event idempotency, anonymous session IDs, and Phase 1 event support. Extend the allowlisted modes to include `addition`, `subtraction`, `big_small`, `ascending`, and `descending` while preserving `bubbles`, `monster`, and `matching`.

Each Phase 2 event payload includes:

| Field | Validation |
| --- | --- |
| `game_mode` | Required allowlisted game mode |
| `difficulty_level` | Required `low`, `medium`, or `high` for a Phase 2 event |
| `operands` | Optional bounded list of integers, each 0–99; never accept booleans or floats |
| `attempt_duration_ms` | Optional non-negative integer with a documented upper bound |

For completed rounds, include bounded `attempt_count` and `correct_count` (with `0 <= correct_count <= attempt_count`) so adaptive rules can compute accuracy from explicit event data. Do not rely on an inferred or trusted client-side “mastery” label. Enforce a maximum event/batch request size and do not accept arbitrary payload keys or free-form text. Existing Phase 1 payloads remain compatible; additive fields must not invalidate them.

Example Phase 2 event:

```json
{
  "event_id": "b8d5bbf5-2561-4e77-8319-51aaeb30ca60",
  "session_id": "0af72811-8c78-41b7-8bc5-320d487db24b",
  "event_type": "level_completed",
  "occurred_at": "2026-12-30T06:09:00Z",
  "payload": {
    "game_mode": "addition",
    "difficulty_level": "high",
    "operands": [24, 15],
    "attempt_duration_ms": 8200,
    "attempt_count": 1,
    "correct_count": 1
  }
}
```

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

Update `get_next_challenge_difficulty(child_profile_id, recent_telemetry)` to return one of `low`, `medium`, or `high`, never a numeric ceiling outside the configured tiers. Because Phase 1/2 remain anonymous, `child_profile_id` stays optional and the initial adaptation scope is the active anonymous play session; never introduce login or profile maintenance as an implicit dependency.

Use explicit completed-round accuracy (`correct_count / attempt_count`) and consecutive outcome streaks. Promote at most one tier after a sustained strong streak (for example, three consecutive completed rounds at or above 80%); demote at most one tier after repeated low-accuracy rounds (for example, two consecutive rounds below 50%); otherwise retain the current tier. Clamp transitions at Low and High, handle zero attempts and missing/sparse events conservatively, and make thresholds constants covered by tests. These initial thresholds are configurable implementation defaults, not a promise of pedagogical mastery. A later ML/RL implementation can replace the heuristic behind the same interface.

### Agent companion: `services/agent_companion_service.py`

Define an asynchronous event-listener interface that receives validated gameplay events and can later request personalized encouragement, mini-stories, or parent progress summaries. Phase 2 events carry mode, tier, operands, duration, and bounded outcome counts so a future LangGraph workflow can aggregate by skill area (`addition`, `subtraction`, `big_small`, `ascending`, `descending`) and produce parent-only summaries. A summary contract may contain a skill-area key, observed range (maximum 99), evidence counts, and a cautious suggested practice area; it must distinguish measured play signals from verified mastery. Do not generate such summaries or child-facing agent content in this phase. The listener remains a no-op without external model calls, must not block play, and requires privacy, moderation, consent, and latency safeguards before future activation.

## Configuration, operations, and quality attributes

- `.env.example` documents names and safe placeholders only; actual secrets remain outside source control.
- Compose configuration supports local web/API/PostgreSQL parity; production deployments may map these services to managed equivalents.
- Provide database migrations, structured logs without child identifiers in routine messages, bounded request sizes, and health checks.
- Use HTTPS and least-privilege database credentials in deployed environments.
- Keep OpenAPI schemas aligned with request validation and add focused tests for telemetry validation/idempotency and service heuristics.
- No AI model, cloud-vendor SDK, or cloud-specific managed service is required to run the MVP.

## Decisions still required before production

Consent and data retention/deletion policy, plus deployment-specific operational controls, need explicit decisions before telemetry is collected in production. Parent authentication/authorization is not needed while Phase 1 has no server-side parent or child profiles; it must be decided before adding them. The parental gate alone is insufficient protection for server-side personal data.
