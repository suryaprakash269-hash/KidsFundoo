from app.services.ml_difficulty_service import get_next_challenge_difficulty


def test_difficulty_increases_after_three_consecutive_completions() -> None:
    events = [
        {
            "event_type": "level_completed",
            "payload": {
                "difficulty_level": "low",
                "attempt_count": 5,
                "correct_count": 5,
            },
        }
        for _ in range(3)
    ]

    assert get_next_challenge_difficulty(None, events, "low") == "medium"


def test_difficulty_stays_low_when_wins_are_not_consecutive() -> None:
    events = [
        {
            "event_type": "level_completed",
            "payload": {"difficulty_level": "medium", "attempt_count": 1, "correct_count": 1},
        },
        {"event_type": "target_missed"},
        {
            "event_type": "level_completed",
            "payload": {"difficulty_level": "medium", "attempt_count": 5, "correct_count": 2},
        },
        {
            "event_type": "level_completed",
            "payload": {"difficulty_level": "medium", "attempt_count": 5, "correct_count": 1},
        },
    ]

    assert get_next_challenge_difficulty(None, events, "medium") == "low"


def test_difficulty_does_not_exceed_high() -> None:
    events = [
        {
            "event_type": "level_completed",
            "payload": {"difficulty_level": "high", "attempt_count": 1, "correct_count": 1},
        }
        for _ in range(3)
    ]

    assert get_next_challenge_difficulty(None, events, "high") == "high"
