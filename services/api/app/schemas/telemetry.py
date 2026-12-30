from datetime import datetime, timedelta, timezone
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

EventType = Literal[
    "item_tapped",
    "item_dragged",
    "target_missed",
    "level_completed",
    "hesitation_duration_ms",
]
GameMode = Literal[
    "bubbles",
    "monster",
    "matching",
    "addition",
    "subtraction",
    "big_small",
    "ascending",
    "descending",
]
DifficultyLevel = Literal["low", "medium", "high"]
PHASE_TWO_MODES = {"addition", "subtraction", "big_small", "ascending", "descending"}
ALLOWED_PAYLOAD_FIELDS = {
    "game_mode",
    "item_kind",
    "duration_ms",
    "attempt_count",
    "difficulty_level",
    "operands",
    "attempt_duration_ms",
    "correct_count",
}


class TelemetryEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event_id: UUID
    session_id: UUID
    event_type: EventType
    occurred_at: datetime
    payload: dict[str, object] = Field(max_length=12)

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
    def validate_payload(cls, payload: dict[str, object]) -> dict[str, object]:
        unknown_fields = set(payload) - ALLOWED_PAYLOAD_FIELDS
        if unknown_fields:
            raise ValueError(f"unsupported payload fields: {', '.join(sorted(unknown_fields))}")
        game_mode = payload.get("game_mode")
        if not isinstance(game_mode, str) or game_mode not in {
            "bubbles",
            "monster",
            "matching",
            "addition",
            "subtraction",
            "big_small",
            "ascending",
            "descending",
        }:
            raise ValueError("game_mode is required and must be supported")
        if "item_kind" in payload and (
            not isinstance(payload["item_kind"], str) or len(payload["item_kind"]) > 64
        ):
            raise ValueError("item_kind must be a string of at most 64 characters")
        for name in ("duration_ms", "attempt_duration_ms", "attempt_count", "correct_count"):
            value = payload.get(name)
            if value is not None and (type(value) is not int or value < 0 or value > 3_600_000):
                raise ValueError(f"{name} must be an integer from 0 to 3600000")
        if "operands" in payload:
            operands = payload["operands"]
            if (
                not isinstance(operands, list)
                or len(operands) < 2
                or len(operands) > 4
                or any(type(value) is not int or value < 0 or value > 99 for value in operands)
            ):
                raise ValueError("operands must contain two to four integers from 0 to 99")
        if "difficulty_level" in payload:
            difficulty = payload["difficulty_level"]
            if not isinstance(difficulty, str) or difficulty not in {"low", "medium", "high"}:
                raise ValueError("difficulty_level must be low, medium, or high")
        return payload

    @model_validator(mode="after")
    def validate_phase_two_contract(self) -> "TelemetryEvent":
        game_mode = self.payload["game_mode"]
        if game_mode in PHASE_TWO_MODES:
            required_fields = {"difficulty_level", "operands", "attempt_duration_ms"}
            missing = required_fields - self.payload.keys()
            if missing:
                raise ValueError(f"Phase 2 telemetry is missing: {', '.join(sorted(missing))}")
            if self.event_type == "level_completed":
                attempt_count = self.payload.get("attempt_count")
                correct_count = self.payload.get("correct_count")
                if attempt_count is None or correct_count is None or correct_count > attempt_count:
                    raise ValueError("completed rounds require valid attempt and correct counts")
            operands = self.payload["operands"]
            if not isinstance(operands, list):
                raise ValueError("operands must be a list")
            if game_mode == "addition" and (len(operands) != 2 or sum(operands) > 99):
                raise ValueError("addition operands must produce an answer no greater than 99")
            if game_mode == "subtraction" and (
                len(operands) != 2 or operands[1] > operands[0]
            ):
                raise ValueError("subtraction operands must leave a non-negative remainder")
            if game_mode == "big_small" and (
                len(operands) != 2 or operands[0] == operands[1]
            ):
                raise ValueError("comparison operands must be distinct")
            if game_mode in {"ascending", "descending"} and (
                len(operands) not in {3, 4} or len(set(operands)) != len(operands)
            ):
                raise ValueError("ordering events require three or four unique values")
        return self


class TelemetryBatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    events: list[TelemetryEvent] = Field(min_length=1, max_length=100)


class TelemetryIngestResponse(BaseModel):
    accepted: int
    duplicates: int
    next_difficulty_level: DifficultyLevel | None = None
