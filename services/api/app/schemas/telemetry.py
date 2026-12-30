from datetime import datetime, timedelta, timezone
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

EventType = Literal[
    "item_tapped",
    "item_dragged",
    "target_missed",
    "level_completed",
    "hesitation_duration_ms",
]
GameMode = Literal["bubbles", "monster", "matching"]

ALLOWED_PAYLOAD_FIELDS = {
    "game_mode",
    "item_kind",
    "duration_ms",
    "attempt_count",
}


class TelemetryEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event_id: UUID
    session_id: UUID
    event_type: EventType
    occurred_at: datetime
    payload: dict[str, str | int | float | bool | None] = Field(max_length=12)

    @field_validator("occurred_at")
    @classmethod
    def validate_occurred_at(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("occurred_at must include a timezone")
        now = datetime.now(timezone.utc)
        if value > now + timedelta(minutes=5) or value < now - timedelta(days=90):
            raise ValueError("occurred_at is outside the accepted time range")
        return value

    @field_validator("payload")
    @classmethod
    def validate_payload(
        cls, payload: dict[str, str | int | float | bool | None]
    ) -> dict[str, str | int | float | bool | None]:
        unknown_fields = set(payload) - ALLOWED_PAYLOAD_FIELDS
        if unknown_fields:
            raise ValueError(f"unsupported payload fields: {', '.join(sorted(unknown_fields))}")
        if "game_mode" in payload and payload["game_mode"] not in {
            "bubbles",
            "monster",
            "matching",
        }:
            raise ValueError("game_mode is not supported")
        for name in ("duration_ms", "attempt_count"):
            value = payload.get(name)
            if value is not None and (
                isinstance(value, bool) or not isinstance(value, int) or value < 0 or value > 3_600_000
            ):
                raise ValueError(f"{name} must be an integer from 0 to 3600000")
        for name, value in payload.items():
            if name != "game_mode" and isinstance(value, str) and len(value) > 64:
                raise ValueError(f"{name} must be at most 64 characters")
        if "game_mode" in payload and not isinstance(payload["game_mode"], str):
            raise ValueError("game_mode must be a string")
        return payload


class TelemetryBatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    events: list[TelemetryEvent] = Field(min_length=1, max_length=100)


class TelemetryIngestResponse(BaseModel):
    accepted: int
    duplicates: int
