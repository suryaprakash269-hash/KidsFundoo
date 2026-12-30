from datetime import datetime, timezone
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.schemas.telemetry import TelemetryEvent


def valid_event_data() -> dict[str, object]:
    return {
        "event_id": uuid4(),
        "session_id": uuid4(),
        "event_type": "item_tapped",
        "occurred_at": datetime.now(timezone.utc),
        "payload": {"game_mode": "bubbles", "item_kind": "bubble"},
    }


def test_accepts_anonymous_bounded_event() -> None:
    event = TelemetryEvent.model_validate(valid_event_data())

    assert event.payload["game_mode"] == "bubbles"


def test_accepts_phase_two_event_at_number_ceiling() -> None:
    data = valid_event_data()
    data["event_type"] = "level_completed"
    data["payload"] = {
        "game_mode": "addition",
        "difficulty_level": "high",
        "operands": [50, 49],
        "attempt_duration_ms": 8200,
        "attempt_count": 1,
        "correct_count": 1,
    }

    event = TelemetryEvent.model_validate(data)

    assert event.payload["operands"] == [50, 49]


@pytest.mark.parametrize(
    "operands",
    [[100, 1], [-1, 2], [True, 3], [1.5, 2]],
)
def test_rejects_phase_two_operands_outside_integer_ceiling(operands: list[object]) -> None:
    data = valid_event_data()
    data["payload"] = {
        "game_mode": "addition",
        "difficulty_level": "high",
        "operands": operands,
        "attempt_duration_ms": 100,
    }

    with pytest.raises(ValidationError, match="operands"):
        TelemetryEvent.model_validate(data)


@pytest.mark.parametrize(
    "payload",
    [
        {"child_name": "A child"},
        {"game_mode": "unknown"},
        {"duration_ms": -1},
        {"game_mode": "addition", "difficulty_level": "high", "operands": [98, 5], "attempt_duration_ms": 2},
        {"item_kind": "x" * 65},
    ],
)
def test_rejects_unapproved_or_invalid_payload_fields(payload: dict[str, object]) -> None:
    data = valid_event_data()
    data["payload"] = payload

    with pytest.raises(ValidationError):
        TelemetryEvent.model_validate(data)


def test_rejects_naive_event_timestamp() -> None:
    data = valid_event_data()
    data["occurred_at"] = datetime.now()

    with pytest.raises(ValidationError, match="timezone"):
        TelemetryEvent.model_validate(data)
