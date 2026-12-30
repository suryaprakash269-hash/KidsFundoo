from collections.abc import Sequence
from uuid import UUID


def get_next_challenge_difficulty(
    child_profile_id: UUID | None,
    recent_telemetry: Sequence[dict[str, object]],
) -> int:
    """Return the challenge ceiling, ready for future profile-based adaptation."""
    del child_profile_id
    consecutive_wins = 0
    for event in reversed(recent_telemetry):
        if event.get("event_type") != "level_completed":
            break
        consecutive_wins += 1
    return 10 if consecutive_wins >= 3 else 5
