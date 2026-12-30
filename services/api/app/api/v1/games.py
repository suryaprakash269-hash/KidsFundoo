from typing import Literal

from fastapi import APIRouter, Query

router = APIRouter(prefix="/games", tags=["games"])
GameMode = Literal[
    "bubble_pop_count",
    "feed_monster",
    "shape_number_match",
    "firefly_jar",
    "magic_blender",
    "train_car_connect",
    "rocket_fuel_pods",
    "dino_egg_nest",
    "hungry_monster_snack",
    "balloon_pop_away",
    "frog_pond_jump",
    "cookie_jar_thief",
    "jungle_seesaw",
    "hot_air_balloon_race",
    "treasure_chest_picker",
    "hungry_alligator",
    "rocket_stairs",
    "rainbow_slide",
    "caterpillar_body_builder",
    "cloud_ladder_drop",
]
DifficultyLevel = Literal["small", "medium", "difficult", "hard"]
TIER_BOUNDS: dict[DifficultyLevel, tuple[int, int, int]] = {
    "small": (1, 5, 5),
    "medium": (1, 9, 9),
    "difficult": (1, 20, 20),
    "hard": (10, 99, 99),
}
ADDITION_MODES = {"magic_blender", "train_car_connect", "rocket_fuel_pods", "dino_egg_nest"}


@router.get("/{game_mode}/challenge")
async def get_challenge(
    game_mode: GameMode,
    difficulty_level: DifficultyLevel = Query(default="small"),
) -> dict[str, int | str]:
    """Return age-tier bounds for the client-side playful challenge generator."""
    number_min, number_max, max_addition_total = TIER_BOUNDS[difficulty_level]
    return {
        "game_mode": game_mode,
        "difficulty_level": difficulty_level,
        "number_min": number_min,
        "number_max": number_max,
        "max_addition_total": max_addition_total if game_mode in ADDITION_MODES else 99,
        "number_ceiling": 99,
    }
