from collections.abc import Sequence
from typing import Literal
from uuid import UUID

DifficultyLevel = Literal["small", "medium", "difficult", "hard"]
LEVELS: tuple[DifficultyLevel, ...] = ("small", "medium", "difficult", "hard")
PROMOTION_ACCURACY = 0.8
DEMOTION_ACCURACY = 0.5


def get_next_challenge_difficulty(
    child_profile_id: UUID | None,
    recent_telemetry: Sequence[dict[str, object]],
    current_difficulty_level: DifficultyLevel = "small",
) -> DifficultyLevel:
    """Choose an adjacent tier from recent anonymous-session completion accuracy."""
    del child_profile_id
    outcomes: list[tuple[DifficultyLevel, float]] = []
    for event in recent_telemetry:
        if event.get("event_type") != "level_completed":
            continue
        payload = event.get("payload")
        if not isinstance(payload, dict):
            continue
        level = payload.get("difficulty_level")
        attempts = payload.get("attempt_count")
        correct = payload.get("correct_count")
        if (
            level not in LEVELS
            or type(attempts) is not int
            or type(correct) is not int
            or attempts <= 0
            or correct < 0
            or correct > attempts
        ):
            continue
        outcomes.append((level, correct / attempts))

    current_index = LEVELS.index(current_difficulty_level)
    recent = outcomes[-3:]
    strong_streak = 0
    for level, accuracy in reversed(recent):
        if level != current_difficulty_level or accuracy < PROMOTION_ACCURACY:
            break
        strong_streak += 1
    if strong_streak >= 3:
        return LEVELS[min(current_index + 1, len(LEVELS) - 1)]

    last_two = outcomes[-2:]
    if (
        len(last_two) == 2
        and all(level == current_difficulty_level and accuracy < DEMOTION_ACCURACY for level, accuracy in last_two)
    ):
        return LEVELS[max(current_index - 1, 0)]
    return current_difficulty_level
