import logging
import os
from collections.abc import Sequence
from uuid import UUID

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from psycopg import AsyncConnection, Error as PsycopgError
from psycopg.types.json import Jsonb

from app.api.v1.games import router as games_router
from app.schemas.telemetry import (
    DIFFICULTY_RANGES,
    SKILL_AREAS,
    SessionProgress,
    SkillProgress,
    TelemetryBatch,
    TelemetryEvent,
    TelemetryIngestResponse,
)
from app.services.ml_difficulty_service import get_next_challenge_difficulty

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("kidsfundoo.api")

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://kidsfundoo:kidsfundoo@localhost:5432/kidsfundoo",
)
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]

app = FastAPI(
    title="KidsFundoo API",
    version="1.0.0",
    description="Anonymous, privacy-conscious gameplay telemetry and challenge configuration.",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(games_router, prefix="/api/v1")


@app.get("/api/v1/health", tags=["operations"])
async def health() -> dict[str, str]:
    try:
        async with await AsyncConnection.connect(DATABASE_URL, connect_timeout=3) as connection:
            await connection.execute("SELECT 1")
    except PsycopgError as error:
        logger.warning("Database readiness check failed: %s", type(error).__name__)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database is unavailable.",
        ) from error
    return {"status": "ok"}


@app.post(
    "/api/v1/telemetry",
    response_model=TelemetryIngestResponse,
    status_code=status.HTTP_202_ACCEPTED,
    tags=["telemetry"],
)
async def ingest_telemetry(
    body: TelemetryEvent | TelemetryBatch,
    request: Request,
) -> TelemetryIngestResponse:
    events: Sequence[TelemetryEvent] = body.events if isinstance(body, TelemetryBatch) else [body]
    inserted = 0
    next_difficulty_level = None
    try:
        async with await AsyncConnection.connect(DATABASE_URL, connect_timeout=3) as connection:
            async with connection.cursor() as cursor:
                for event in events:
                    result = await cursor.execute(
                        """
                        INSERT INTO gameplay_events
                            (event_id, session_id, event_type, occurred_at, payload)
                        VALUES (%s, %s, %s, %s, %s)
                        ON CONFLICT (event_id) DO NOTHING
                        """,
                        (
                            event.event_id,
                            event.session_id,
                            event.event_type,
                            event.occurred_at,
                            Jsonb(event.payload),
                        ),
                    )
                    inserted += result.rowcount
                for event in events:
                    level = event.payload.get("difficulty_level")
                    if event.event_type != "level_completed" or level not in DIFFICULTY_RANGES:
                        continue
                    await cursor.execute(
                        """
                        SELECT event_type, payload
                        FROM gameplay_events
                        WHERE session_id = %s
                          AND event_type = 'level_completed'
                          AND payload ? 'difficulty_level'
                        ORDER BY received_at DESC
                        LIMIT 10
                        """,
                        (event.session_id,),
                    )
                    recent = [
                        {"event_type": row[0], "payload": row[1]}
                        for row in reversed(await cursor.fetchall())
                    ]
                    next_difficulty_level = get_next_challenge_difficulty(
                        None,
                        recent,
                        level,
                    )
            await connection.commit()
    except PsycopgError as error:
        logger.exception(
            "Telemetry persistence failed for %d event(s) from %s.",
            len(events),
            request.client.host if request.client else "unknown",
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Telemetry could not be stored.",
        ) from error

    return TelemetryIngestResponse(
        accepted=inserted,
        duplicates=len(events) - inserted,
        next_difficulty_level=next_difficulty_level,
    )


@app.get(
    "/api/v1/stats/{session_id}",
    response_model=SessionProgress,
    tags=["telemetry"],
)
async def get_session_stats(session_id: UUID) -> SessionProgress:
    try:
        async with await AsyncConnection.connect(DATABASE_URL, connect_timeout=3) as connection:
            async with connection.cursor() as cursor:
                await cursor.execute(
                    """
                    SELECT
                        payload->>'skill_area' AS skill_area,
                        COUNT(DISTINCT payload->>'round_id') FILTER (
                            WHERE event_type = 'level_started'
                        ) AS rounds_played,
                        COUNT(*) FILTER (
                            WHERE event_type = 'answer_checked'
                              AND payload->>'is_correct' = 'true'
                        ) AS correct_answers,
                        COUNT(*) FILTER (
                            WHERE event_type = 'answer_checked'
                              AND payload->>'is_correct' = 'false'
                        ) AS retry_attempts
                    FROM gameplay_events
                    WHERE session_id = %s
                    GROUP BY payload->>'skill_area'
                    """,
                    (session_id,),
                )
                rows = await cursor.fetchall()
    except PsycopgError as error:
        logger.exception("Session stats query failed.")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Session stats are unavailable.",
        ) from error

    by_skill: dict[str, SkillProgress] = {
        skill: SkillProgress(rounds_played=0, correct_answers=0, retry_attempts=0, accuracy=0.0)
        for skill in SKILL_AREAS
    }
    for skill, rounds_played, correct_answers, retry_attempts in rows:
        if skill not in by_skill:
            continue
        total_attempts = correct_answers + retry_attempts
        by_skill[skill] = SkillProgress(
            rounds_played=rounds_played,
            correct_answers=correct_answers,
            retry_attempts=retry_attempts,
            accuracy=correct_answers / total_attempts if total_attempts else 0.0,
        )

    rounds_total = sum(progress.rounds_played for progress in by_skill.values())
    correct_total = sum(progress.correct_answers for progress in by_skill.values())
    retries_total = sum(progress.retry_attempts for progress in by_skill.values())
    total_attempts = correct_total + retries_total
    return SessionProgress(
        session_id=session_id,
        rounds_played=rounds_total,
        correct_answers=correct_total,
        retry_attempts=retries_total,
        accuracy=correct_total / total_attempts if total_attempts else 0.0,
        by_skill=by_skill,
    )
