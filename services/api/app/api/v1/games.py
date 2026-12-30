from typing import Literal

from fastapi import APIRouter

router = APIRouter(prefix="/games", tags=["games"])
GameMode = Literal["bubbles", "monster", "matching"]


@router.get("/{game_mode}/challenge")
async def get_challenge(game_mode: GameMode) -> dict[str, int | str]:
    """Return non-verbal play bounds; game presentation stays in the client."""
    number_max = 10 if game_mode == "bubbles" else 5
    return {"game_mode": game_mode, "number_min": 1, "number_max": number_max}
