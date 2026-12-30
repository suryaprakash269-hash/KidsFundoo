from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator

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
ADDITION_MODES = {"magic_blender", "train_car_connect", "rocket_fuel_pods", "dino_egg_nest"}
SUBTRACTION_MODES = {"hungry_monster_snack", "balloon_pop_away", "frog_pond_jump", "cookie_jar_thief"}
COMPARISON_MODES = {"jungle_seesaw", "hot_air_balloon_race", "treasure_chest_picker", "hungry_alligator"}
ORDERING_MODES = {"rocket_stairs", "rainbow_slide", "caterpillar_body_builder", "cloud_ladder_drop"}
COUNTING_MODES = {"bubble_pop_count", "feed_monster", "firefly_jar"}
TIER_RANGES = {
    "small": (1, 5, 5),
    "medium": (1, 9, 9),
    "difficult": (1, 20, 20),
    "hard": (10, 99, 99),
}


class ChallengeState(BaseModel):
    model_config = ConfigDict(extra="forbid")

    game_mode: GameMode
    difficulty_level: DifficultyLevel
    challenge_id: UUID
    operands: list[StrictInt] = Field(min_length=1, max_length=4)
    answer: StrictInt | None = None
    choices: list[StrictInt] = Field(default_factory=list, max_length=4)
    expected_order: list[StrictInt] | None = Field(default=None, min_length=3, max_length=4)
    target_count: StrictInt | None = Field(default=None, ge=0, le=99)
    comparison: Literal["bigger", "smaller"] | None = None

    @field_validator("operands", "choices", "expected_order")
    @classmethod
    def validate_numbers(cls, values: list[int] | None) -> list[int] | None:
        if values is None:
            return None
        if any(type(value) is not int or value < 0 or value > 99 for value in values):
            raise ValueError("Every game value must be an integer from 0 to 99")
        return values

    @field_validator("answer")
    @classmethod
    def validate_answer(cls, value: int | None) -> int | None:
        if value is not None and (type(value) is not int or value < 0 or value > 99):
            raise ValueError("answer must be an integer from 0 to 99")
        return value

    @model_validator(mode="after")
    def validate_game_rules(self) -> "ChallengeState":
        low, high, addition_cap = TIER_RANGES[self.difficulty_level]
        if len(set(self.choices)) != len(self.choices):
            raise ValueError("choices must be unique")
        if any(value < low or value > high for value in self.operands):
            if self.game_mode not in SUBTRACTION_MODES and self.game_mode not in COUNTING_MODES:
                raise ValueError("operands must stay within the selected difficulty")
        if self.answer is not None and self.answer > 99:
            raise ValueError("answers cannot exceed 99")

        if self.game_mode in COUNTING_MODES:
            target = self.target_count if self.target_count is not None else self.operands[0]
            if len(self.operands) != 1 or target != self.operands[0] or not low <= target <= high:
                raise ValueError("counting target must be within the selected difficulty")
        elif self.game_mode == "shape_number_match":
            if (
                len(self.operands) < 2
                or len(set(self.operands)) != len(self.operands)
                or any(value < low or value > high for value in self.choices)
                or set(self.choices) != set(self.operands)
                or self.expected_order is None
                or set(self.expected_order) != set(self.operands)
            ):
                raise ValueError("matching values must be a unique, complete in-tier set")
        elif self.game_mode in ADDITION_MODES:
            if (
                len(self.operands) != 2
                or self.answer is None
                or self.answer != sum(self.operands)
                or self.answer > addition_cap
                or self.answer not in self.choices
                or any(value < low or value > high for value in self.choices)
            ):
                raise ValueError("addition must stay within the selected tier and 99 ceiling")
        elif self.game_mode in SUBTRACTION_MODES:
            if (
                len(self.operands) != 2
                or self.operands[1] < 1
                or self.operands[1] > 9
                or self.operands[1] > self.operands[0]
                or self.operands[0] < low
                or self.operands[0] > high
                or self.answer is None
                or self.answer != self.operands[0] - self.operands[1]
                or self.answer not in self.choices
                or any(value > high for value in self.choices)
            ):
                raise ValueError("subtraction must have an in-tier start and non-negative remainder")
        elif self.game_mode in COMPARISON_MODES:
            if (
                len(self.operands) != 2
                or self.operands[0] == self.operands[1]
                or self.answer not in self.operands
                or self.answer not in self.choices
                or set(self.choices) != set(self.operands)
                or self.comparison is None
            ):
                raise ValueError("comparison needs distinct in-tier values and a matching answer")
            expected = max(self.operands) if self.comparison == "bigger" else min(self.operands)
            if self.answer != expected:
                raise ValueError("comparison answer does not match the requested direction")
        elif self.game_mode in ORDERING_MODES:
            if (
                len(self.operands) not in (3, 4)
                or len(set(self.operands)) != len(self.operands)
                or self.expected_order is None
                or len(self.expected_order) != len(self.operands)
                or set(self.expected_order) != set(self.operands)
                or set(self.choices) != set(self.operands)
            ):
                raise ValueError("ordering challenge needs three or four unique in-tier values")
            descending = self.game_mode in {"rainbow_slide", "cloud_ladder_drop"}
            if self.expected_order != sorted(self.operands, reverse=descending):
                raise ValueError("expected_order does not match the game direction")
        return self
