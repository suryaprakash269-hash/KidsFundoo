import asyncio
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.api.v1.games import get_challenge
from app.main import app
from app.schemas.games import ChallengeState


def challenge_data(**overrides: object) -> dict[str, object]:
    challenge: dict[str, object] = {
        "game_mode": "magic_blender",
        "difficulty_level": "hard",
        "challenge_id": uuid4(),
        "operands": [24, 15],
        "answer": 39,
        "choices": [39, 40, 38, 50],
    }
    challenge.update(overrides)
    return challenge


def test_accepts_valid_two_digit_addition() -> None:
    assert ChallengeState.model_validate(challenge_data()).answer == 39


@pytest.mark.parametrize(
    "overrides",
    [
        {"operands": [50, 50], "answer": 100, "choices": [100, 2]},
        {"operands": [-1, 2], "answer": 1, "choices": [1, 2]},
        {"operands": [50, 50], "answer": 99, "choices": [99, 1]},
    ],
)
def test_rejects_invalid_or_overflowing_addition(overrides: dict[str, object]) -> None:
    with pytest.raises(ValidationError):
        ChallengeState.model_validate(challenge_data(**overrides))


def test_rejects_negative_subtraction_result() -> None:
    with pytest.raises(ValidationError, match="subtraction"):
        ChallengeState.model_validate(
            challenge_data(
                game_mode="hungry_monster_snack",
                operands=[12, 15],
                answer=0,
                choices=[0, 1],
            )
        )


def test_rejects_misordered_slide_values() -> None:
    with pytest.raises(ValidationError, match="expected_order"):
        ChallengeState.model_validate(
            challenge_data(
                game_mode="rainbow_slide",
                difficulty_level="difficult",
                operands=[12, 19, 15],
                answer=None,
                choices=[12, 19, 15],
                expected_order=[12, 15, 19],
            )
        )


def test_accepts_small_count_at_tier_boundary() -> None:
    challenge = ChallengeState.model_validate(
        challenge_data(
            game_mode="firefly_jar",
            difficulty_level="small",
            operands=[5],
            target_count=5,
            answer=None,
            choices=[],
        )
    )

    assert challenge.target_count == 5


def test_rejects_small_count_above_tier_boundary() -> None:
    with pytest.raises(ValidationError, match="counting target"):
        ChallengeState.model_validate(
            challenge_data(
                game_mode="bubble_pop_count",
                difficulty_level="small",
                operands=[6],
                target_count=6,
                answer=None,
                choices=[],
            )
        )


def test_high_challenge_route_exposes_the_99_ceiling() -> None:
    result = asyncio.run(get_challenge("magic_blender", "hard"))

    assert result["number_min"] == 10
    assert result["number_max"] == 99
    assert result["number_ceiling"] == 99


def test_openapi_contains_phase_three_routes() -> None:
    schema = app.openapi()

    assert "/api/v1/telemetry" in schema["paths"]
    assert "/api/v1/stats/{session_id}" in schema["paths"]
    assert "/api/v1/games/{game_mode}/challenge" in schema["paths"]
