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
        "payload": {
            "game_mode": "bubble_pop_count",
            "skill_area": "counting",
            "round_id": str(uuid4()),
            "difficulty_level": "small",
            "operands": [3],
            "target_count": 3,
            "attempt_duration_ms": 200,
            "is_correct": True,
        },
    }


def test_accepts_anonymous_bounded_event() -> None:
    event = TelemetryEvent.model_validate(valid_event_data())

    assert event.payload["game_mode"] == "bubble_pop_count"


def test_accepts_two_digit_sum_at_the_99_ceiling() -> None:
    data = valid_event_data()
    data["event_type"] = "level_completed"
    data["payload"] = {
        "game_mode": "magic_blender",
        "skill_area": "addition",
        "round_id": str(uuid4()),
        "difficulty_level": "hard",
        "operands": [50, 49],
        "choices": [99, 50, 49, 20],
        "answer": 99,
        "attempt_duration_ms": 8200,
        "attempt_count": 1,
        "correct_count": 1,
    }

    event = TelemetryEvent.model_validate(data)

    assert event.payload["operands"] == [50, 49]


def test_keeps_phase_one_telemetry_compatible() -> None:
    data = valid_event_data()
    data["payload"] = {"game_mode": "bubbles", "item_kind": "bubble"}

    assert TelemetryEvent.model_validate(data).payload["game_mode"] == "bubbles"


@pytest.mark.parametrize(
    "operands",
    [[100, 1], [-1, 2], [True, 3], [1.5, 2]],
)
def test_rejects_operands_outside_integer_ceiling(operands: list[object]) -> None:
    data = valid_event_data()
    data["payload"] = {
        **valid_event_data()["payload"],
        "game_mode": "magic_blender",
        "skill_area": "addition",
        "operands": operands,
    }

    with pytest.raises(ValidationError, match="operands"):
        TelemetryEvent.model_validate(data)


@pytest.mark.parametrize(
    "payload",
    [
        {"child_name": "A child"},
        {"game_mode": "unknown"},
        {"game_mode": "magic_blender", "skill_area": "addition"},
    ],
)
def test_rejects_unapproved_or_incomplete_payload_fields(payload: dict[str, object]) -> None:
    data = valid_event_data()
    data["payload"] = payload

    with pytest.raises(ValidationError):
        TelemetryEvent.model_validate(data)


def test_rejects_small_tier_count_above_five() -> None:
    data = valid_event_data()
    data["payload"] = {
        **valid_event_data()["payload"],
        "operands": [6],
        "target_count": 6,
    }

    with pytest.raises(ValidationError, match="selected difficulty"):
        TelemetryEvent.model_validate(data)


def test_rejects_addition_over_tier_ceiling() -> None:
    data = valid_event_data()
    data["payload"] = {
        "game_mode": "magic_blender",
        "skill_area": "addition",
        "round_id": str(uuid4()),
        "difficulty_level": "hard",
        "operands": [99, 1],
        "answer": 100,
        "attempt_duration_ms": 100,
    }

    with pytest.raises(ValidationError):
        TelemetryEvent.model_validate(data)


def test_rejects_naive_event_timestamp() -> None:
    data = valid_event_data()
    data["occurred_at"] = datetime.now()

    with pytest.raises(ValidationError, match="timezone"):
        TelemetryEvent.model_validate(data)
