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
│       └── features/                # Shared game catalog, state, and play templates
│           ├── challenges.ts        # Tier configs, 20-game catalog, bounded generators
│           ├── difficulty-store.ts  # Reactive, locally persisted parent preferences
│           ├── mini-arcade.tsx      # Shared themed play components and round state
│           └── telemetry.ts         # Typed event delivery and session stats client
├── services/
│   └── api/                         # FastAPI service
│       ├── app/
│       │   ├── api/v1/              # Versioned HTTP routes
│       │   ├── models/              # Persistence models
│       │   ├── schemas/             # Request/response validation
│       │   └── services/
│       │       ├── ml_difficulty_service.py
│       │       └── agent_companion_service.py
│       ├── tests/
│           ├── test_game_challenges.py
│           ├── test_difficulty.py
│           ├── test_stats.py
│           └── test_telemetry.py
│       └── migrations/              # Ordered PostgreSQL schema migrations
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

## Phase 3: Shared game engine, difficulty, and scorecard

### Central `DifficultyConfig` and `difficultyStore`

Replace the Phase 2 three-tier contract with a centralized typed `DifficultyConfig` used by the game registry, every generator, shared interaction components, telemetry validation, challenge API responses, and tests. The single `difficultyStore` owns the caregiver-selected tier and adaptive preference, persists those non-identifying preferences locally, and notifies all active games when they change. A tier change creates a fresh challenge rather than leaving stale values on screen.

Each configuration contains the level key, suggested age label, inclusive ordinary value minimum/maximum, answer-choice count bounds, maximum addition total, and visual grouping strategy:

| Tier key | Age label | Operand / ordinary value range | Choices | Maximum sum | Visual strategy |
| --- | --- | --- | --- | --- | --- |
| `small` | 2 | 1–5 | 2–3 | 5 | Individual objects |
| `medium` | 3 | 1–9 | 3 | 9 | Countable objects |
| `difficult` | 4 | 1–20 | 3–4 | 20 | Objects and grouped tens |
| `hard` | 5 | 10–99 | 4 | 99 | Two-digit bundles/scale cues |

Maintain the invariant `0 <= n <= 99` for every generated, accepted, persisted, and rendered game number. Validate exact integer types at API boundaries (reject `bool`, float, string, negative, and >99). Addition must satisfy `sum(operands) <= min(tier.max_sum, 99)`. Subtraction requires `0 <= removed <= starting <= 99`, with a non-negative answer; a remainder may be zero or below the tier's ordinary operand minimum. Comparison uses distinct in-tier values. Ordering uses three or four unique in-tier values and an answer order that exactly matches the mode.

### Shared engine template and registry

Represent the 20 catalog entries as typed game definitions with a stable internal game ID, parent-facing title/category, skill area, theme/asset key, interaction primitive, and challenge-generator function. Keep child presentation free of those instructional category labels.

Use a small set of reusable React/TypeScript engine primitives:

- `TapChoiceGame` for bubbles/fireflies, answer choices, balloon/chest/alligator comparisons, and other tap-to-select rounds.
- `DragDropSlotGame` for feeding, silhouette matching, basket/train/fuel/nest placement, and snapping segments.
- `OrderLineGame` for stairs, slides, caterpillar, and cloud placement.
- `CompareGame` for seesaw, balloon race, treasure chest, and alligator variants.

Each game definition supplies only its theme, visual assets, concise voice prompt, and a validated challenge. Shared primitives own touch targets, selection/drag fallback, attempt timing, retry feedback, celebration, reset, and telemetry. Preserve the existing App Router, Framer Motion, Web Audio/speech helpers, Tailwind/CSS conventions, FastAPI service, and anonymous session model; do not add a new state-management dependency unless implementation evidence requires it.

### Random challenge generators and non-repeating matching

Use tier configuration in a shared `generateChallenge(gameId, tier, randomSource, previousSequence?)` boundary. Inject a random source for deterministic tests. Use Fisher–Yates to shuffle generated values, layouts, and distractor choices; generate a bounded unique subset from the active tier and validate the full result before exposing it to UI state.

For Shape & Number Match, generate a subset and its corresponding silhouette mapping at the selected tier's configured item count; shuffle the number tokens and target layout independently while retaining the correct mapping. Track the last ordered sequence for that mode/session and regenerate or rotate the candidate when it equals the prior sequence. Bound retry attempts and use a deterministic non-equal fallback so a restricted low-tier range cannot cause an infinite loop.

Magic Blender generates valid addends for each tier: Small uses 1–5 and sum ≤5; Medium uses single digits and sum ≤9; Difficult uses 1–20 and sum ≤20; Hard uses 10–99 operands and sum ≤99. Distractor choices are unique, tier appropriate when possible, always include the answer, and never exceed 99. Apply equivalent tier ranges and mode-specific arithmetic constraints to all 20 generators.

### Real-time state counters

Keep a session-scoped state model with:

```text
DifficultyState {
  tier: small | medium | difficult | hard
  adaptive: boolean
}

RoundState {
  round_id: UUID
  game_mode: allowlisted 20-game ID
  skill_area: counting | addition | subtraction | comparison | ordering
  difficulty_level: small | medium | difficult | hard
  operands: integer[]
  started_at: timezone-aware timestamp
  attempts: non-negative integer
  correct_answers: non-negative integer
  retry_attempts: non-negative integer
  completed: boolean
}

SessionStats {
  rounds_played: integer
  correct_answers: integer
  retry_attempts: integer
  by_skill: map<skill_area, { rounds_played, correct_answers, retry_attempts, accuracy }>
}
```

The frontend updates counters immediately from the same validated state transitions that emit telemetry. Use event idempotency and a `round_id` to associate a round's start, judged interactions, and completion. The backend aggregation is authoritative for the parent scorecard; client counters are a responsive play-time view and never substitute for stored aggregate results.

### Telemetry and stats aggregation

Extend the existing JSONB `gameplay_events` contract without storing direct identifiers:

| Field | Rule |
| --- | --- |
| `session_id` | Existing random anonymous session UUID; stats are limited to this session |
| `round_id` | Required UUID for Phase 3 round events |
| `game_mode` | One of the 20 registered internal mode IDs |
| `skill_area` | `counting`, `addition`, `subtraction`, `comparison`, or `ordering`; validate against the mode registry |
| `difficulty_level` | `small`, `medium`, `difficult`, or `hard` |
| `operands` / `choices` / `answer` | Bounded integer values; every value 0–99 |
| `is_correct` | Strict boolean on a judged answer event |
| `attempt_duration_ms` | Non-negative, bounded integer |

Add `level_started` and `answer_checked` to the allowed event types while retaining existing event types for backward compatibility. Emit one `level_started` per round, one `answer_checked` per judged response (including `is_correct`), and one idempotent `level_completed` per completed round. Each event carries its `round_id`, mode, skill, and tier. `target_missed` may remain for old clients but Phase 3 stats count the canonical `answer_checked` false outcome to avoid double-counting retries. Enforce request/batch limits and mode-to-skill mapping server-side; reject invalid tier arithmetic/number bounds explicitly.

Add a PostgreSQL migration (do not rewrite an already-applied migration) to extend the event-type check constraint for new event types. Existing JSONB storage supports the new bounded fields without a profile schema. Create an index supporting `(session_id, received_at)` and consider an expression/index for `payload->>'skill_area'` only if query volume warrants it.

Expose `GET /api/v1/stats/{session_id}` for the parent-gated scorecard. Validate the UUID, aggregate only that session's valid Phase 3 events, and return a stable schema:

```json
{
  "session_id": "0af72811-8c78-41b7-8bc5-320d487db24b",
  "rounds_played": 12,
  "correct_answers": 25,
  "retry_attempts": 4,
  "accuracy": 0.86,
  "by_skill": {
    "counting": {"rounds_played": 3, "correct_answers": 8, "retry_attempts": 1, "accuracy": 0.89},
    "addition": {"rounds_played": 3, "correct_answers": 6, "retry_attempts": 1, "accuracy": 0.86},
    "subtraction": {"rounds_played": 2, "correct_answers": 4, "retry_attempts": 1, "accuracy": 0.80},
    "comparison": {"rounds_played": 2, "correct_answers": 4, "retry_attempts": 0, "accuracy": 1.0},
    "ordering": {"rounds_played": 2, "correct_answers": 3, "retry_attempts": 1, "accuracy": 0.75}
  }
}
```

`rounds_played` counts distinct `level_started.round_id`; `correct_answers` and `retry_attempts` count judged `answer_checked` events, grouped by `skill_area`; accuracy is `correct_answers / (correct_answers + retry_attempts)` and is zero when there are no judged responses. Missing skill areas return zero-filled values. This is a session-scoped anonymous aggregate, not a cross-session child history; the UI gate is a navigation barrier, not API authentication. Do not expose other session IDs or aggregate globally.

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

Update `get_next_challenge_difficulty(child_profile_id, recent_telemetry)` to return one of `small`, `medium`, `difficult`, or `hard`, never a numeric ceiling outside the configured tiers. Because the app remains anonymous, `child_profile_id` stays optional and the initial adaptation scope is the active anonymous play session; never introduce login or profile maintenance as an implicit dependency.

Use explicit completed-round accuracy (`correct_count / attempt_count`) and consecutive outcome streaks. Promote at most one tier after a sustained strong streak (three consecutive completed rounds at or above 80%); demote at most one tier after repeated low-accuracy rounds (two consecutive rounds below 50%); otherwise retain the current tier. Clamp transitions at Small and Hard, handle zero attempts and missing/sparse events conservatively, and cover thresholds with tests. These initial thresholds are implementation defaults, not a promise of pedagogical mastery. A later ML/RL implementation can replace the heuristic behind the same interface.

### Agent companion: `services/agent_companion_service.py`

Define an asynchronous event-listener interface that receives validated gameplay events and can later request personalized encouragement, mini-stories, or parent progress summaries. Phase 3 events carry a mode, tier, skill area, operands, duration, and bounded outcome counts so a future LangGraph workflow can aggregate counting, addition, subtraction, comparison, and ordering signals into parent-only summaries. A summary contract may contain a skill-area key, observed range (maximum 99), evidence counts, and a cautious suggested practice area; it must distinguish measured play signals from verified mastery. Do not generate such summaries or child-facing agent content in this phase. The listener remains a no-op without external model calls, must not block play, and requires privacy, moderation, consent, and latency safeguards before future activation.

## Configuration, operations, and quality attributes

- `.env.example` documents names and safe placeholders only; actual secrets remain outside source control.
- Compose configuration supports local web/API/PostgreSQL parity; production deployments may map these services to managed equivalents.
- Provide database migrations, structured logs without child identifiers in routine messages, bounded request sizes, and health checks.
- Use HTTPS and least-privilege database credentials in deployed environments.
- Keep OpenAPI schemas aligned with request validation and add focused tests for telemetry validation/idempotency and service heuristics.
- No AI model, cloud-vendor SDK, or cloud-specific managed service is required to run the MVP.

## Decisions still required before production

Consent and data retention/deletion policy, plus deployment-specific operational controls, need explicit decisions before telemetry is collected in production. Parent authentication/authorization is not needed while Phase 1 has no server-side parent or child profiles; it must be decided before adding them. The parental gate alone is insufficient protection for server-side personal data.
