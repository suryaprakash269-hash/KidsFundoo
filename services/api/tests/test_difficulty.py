from app.services.ml_difficulty_service import get_next_challenge_difficulty


def test_difficulty_increases_after_three_consecutive_completions() -> None:
    events = [{"event_type": "level_completed"} for _ in range(3)]

    assert get_next_challenge_difficulty(None, events) == 10


def test_difficulty_stays_low_when_wins_are_not_consecutive() -> None:
    events = [
        {"event_type": "level_completed"},
        {"event_type": "target_missed"},
        {"event_type": "level_completed"},
        {"event_type": "level_completed"},
    ]

    assert get_next_challenge_difficulty(None, events) == 5
