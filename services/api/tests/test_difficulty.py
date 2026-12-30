from app.services.ml_difficulty_service import get_next_challenge_difficulty


def test_difficulty_increases_after_three_consecutive_completions() -> None:
    events = [
        {
            "event_type": "level_completed",
            "payload": {
                "difficulty_level": "small",
                "attempt_count": 5,
                "correct_count": 5,
            },
        }
        for _ in range(3)
    ]

    assert get_next_challenge_difficulty(None, events, "small") == "medium"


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

    assert get_next_challenge_difficulty(None, events, "medium") == "small"


def test_difficulty_moves_to_difficult_after_medium_streak() -> None:
    events = [
        {
            "event_type": "level_completed",
            "payload": {"difficulty_level": "medium", "attempt_count": 5, "correct_count": 5},
        }
        for _ in range(3)
    ]

    assert get_next_challenge_difficulty(None, events, "medium") == "difficult"


def test_difficulty_does_not_exceed_high() -> None:
    events = [
        {
            "event_type": "level_completed",
            "payload": {"difficulty_level": "hard", "attempt_count": 1, "correct_count": 1},
        }
        for _ in range(3)
    ]

    assert get_next_challenge_difficulty(None, events, "hard") == "hard"
