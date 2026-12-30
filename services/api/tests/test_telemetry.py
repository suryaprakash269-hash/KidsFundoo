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


@pytest.mark.parametrize(
    "payload",
    [
        {"child_name": "A child"},
        {"game_mode": "unknown"},
        {"duration_ms": -1},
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
