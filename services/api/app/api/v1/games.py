from typing import Literal

from fastapi import APIRouter, Query

router = APIRouter(prefix="/games", tags=["games"])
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


@router.get("/{game_mode}/challenge")
async def get_challenge(
    game_mode: GameMode,
    difficulty_level: DifficultyLevel = Query(default="low"),
) -> dict[str, int | str]:
    """Return non-verbal play bounds; game presentation stays in the client."""
    if game_mode in PHASE_TWO_MODES:
        number_min, number_max = {
            "low": (1, 9),
            "medium": (10, 20),
            "high": (10, 99),
        }[difficulty_level]
        return {
            "game_mode": game_mode,
            "difficulty_level": difficulty_level,
            "number_min": number_min,
            "number_max": number_max,
            "number_ceiling": 99,
        }

    number_max = 10 if game_mode == "bubbles" else 5
    return {"game_mode": game_mode, "number_min": 1, "number_max": number_max}
