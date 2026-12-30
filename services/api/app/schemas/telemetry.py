from datetime import datetime, timedelta, timezone
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

EventType = Literal[
    "item_tapped",
    "item_dragged",
    "target_missed",
    "level_started",
    "answer_checked",
    "level_completed",
    "hesitation_duration_ms",
]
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
SkillArea = Literal["counting", "addition", "subtraction", "comparison", "ordering"]
SKILL_AREAS: tuple[SkillArea, ...] = ("counting", "addition", "subtraction", "comparison", "ordering")
GAME_SKILLS: dict[str, SkillArea] = {
    "bubble_pop_count": "counting",
    "feed_monster": "counting",
    "shape_number_match": "counting",
    "firefly_jar": "counting",
    "magic_blender": "addition",
    "train_car_connect": "addition",
    "rocket_fuel_pods": "addition",
    "dino_egg_nest": "addition",
    "hungry_monster_snack": "subtraction",
    "balloon_pop_away": "subtraction",
    "frog_pond_jump": "subtraction",
    "cookie_jar_thief": "subtraction",
    "jungle_seesaw": "comparison",
    "hot_air_balloon_race": "comparison",
    "treasure_chest_picker": "comparison",
    "hungry_alligator": "comparison",
    "rocket_stairs": "ordering",
    "rainbow_slide": "ordering",
    "caterpillar_body_builder": "ordering",
    "cloud_ladder_drop": "ordering",
}
LEGACY_GAME_SKILLS: dict[str, str] = {
    "bubbles": "counting",
    "monster": "counting",
    "matching": "counting",
    "addition": "addition",
    "subtraction": "subtraction",
    "big_small": "comparison",
    "ascending": "ordering",
    "descending": "ordering",
}
ADDITION_MODES = {"magic_blender", "train_car_connect", "rocket_fuel_pods", "dino_egg_nest"}
SUBTRACTION_MODES = {"hungry_monster_snack", "balloon_pop_away", "frog_pond_jump", "cookie_jar_thief"}
COMPARISON_MODES = {"jungle_seesaw", "hot_air_balloon_race", "treasure_chest_picker", "hungry_alligator"}
ORDERING_MODES = {"rocket_stairs", "rainbow_slide", "caterpillar_body_builder", "cloud_ladder_drop"}
COUNTING_MODES = {"bubble_pop_count", "feed_monster", "firefly_jar"}
DIFFICULTY_RANGES: dict[str, tuple[int, int, int]] = {
    "small": (1, 5, 5),
    "medium": (1, 9, 9),
    "difficult": (1, 20, 20),
    "hard": (10, 99, 99),
}
ALLOWED_PAYLOAD_FIELDS = {
    "game_mode",
    "skill_area",
    "round_id",
    "item_kind",
    "duration_ms",
    "attempt_count",
    "correct_count",
    "is_correct",
    "difficulty_level",
    "operands",
    "choices",
    "expected_order",
    "target_count",
    "answer",
    "attempt_duration_ms",
    "comparison",
}


class TelemetryEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event_id: UUID
    session_id: UUID
    event_type: EventType
    occurred_at: datetime
    payload: dict[str, object] = Field(max_length=16)

    @field_validator("occurred_at")
    @classmethod
    def validate_occurred_at(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("occurred_at must include a timezone")
        now = datetime.now(timezone.utc)
        if value > now + timedelta(minutes=5) or value < now - timedelta(days=90):
            raise ValueError("occurred_at is outside the accepted time range")
        return value

    @field_validator("payload")
    @classmethod
    def validate_payload(cls, payload: dict[str, object]) -> dict[str, object]:
        unknown_fields = set(payload) - ALLOWED_PAYLOAD_FIELDS
        if unknown_fields:
            raise ValueError(f"unsupported payload fields: {', '.join(sorted(unknown_fields))}")
        game_mode = payload.get("game_mode")
        if not isinstance(game_mode, str) or game_mode not in GAME_SKILLS | LEGACY_GAME_SKILLS:
            raise ValueError("game_mode is required and must be supported")
        if game_mode in GAME_SKILLS:
            if payload.get("skill_area") != GAME_SKILLS[game_mode]:
                raise ValueError("skill_area must match the selected game")
            if not isinstance(payload.get("round_id"), str):
                raise ValueError("round_id is required")
        elif "skill_area" in payload and payload["skill_area"] != LEGACY_GAME_SKILLS[game_mode]:
            raise ValueError("skill_area must match the selected game")
        if "round_id" in payload:
            try:
                UUID(payload["round_id"])
            except (ValueError, TypeError, AttributeError) as error:
                raise ValueError("round_id must be a UUID") from error
        if "item_kind" in payload and (
            not isinstance(payload["item_kind"], str) or len(payload["item_kind"]) > 64
        ):
            raise ValueError("item_kind must be a string of at most 64 characters")
        for name in ("duration_ms", "attempt_duration_ms", "attempt_count", "correct_count"):
            value = payload.get(name)
            if value is not None and (type(value) is not int or value < 0 or value > 3_600_000):
                raise ValueError(f"{name} must be an integer from 0 to 3600000")
        for name in ("operands", "choices", "expected_order"):
            if name not in payload:
                continue
            values = payload[name]
            if (
                not isinstance(values, list)
                or len(values) > 4
                or (name == "operands" and len(values) < 1)
                or any(type(value) is not int or value < 0 or value > 99 for value in values)
            ):
                raise ValueError(f"{name} must contain integers from 0 to 99")
        target_count = payload.get("target_count")
        if target_count is not None and (type(target_count) is not int or not 0 <= target_count <= 99):
            raise ValueError("target_count must be an integer from 0 to 99")
        answer = payload.get("answer")
        if answer is not None and (type(answer) is not int or not 0 <= answer <= 99):
            raise ValueError("answer must be an integer from 0 to 99")
        if "difficulty_level" in payload:
            accepted_levels = DIFFICULTY_RANGES if game_mode in GAME_SKILLS else {"low", "medium", "high"}
            if (
                not isinstance(payload["difficulty_level"], str)
                or payload["difficulty_level"] not in accepted_levels
            ):
                raise ValueError("difficulty_level is not supported for the selected game")
        if "is_correct" in payload and type(payload["is_correct"]) is not bool:
            raise ValueError("is_correct must be a boolean")
        return payload

    @model_validator(mode="after")
    def validate_challenge_contract(self) -> "TelemetryEvent":
        game_mode = self.payload["game_mode"]
        if game_mode in LEGACY_GAME_SKILLS:
            return self.validate_legacy_contract(game_mode)
        required = {"round_id", "skill_area", "difficulty_level", "operands", "attempt_duration_ms"}
        missing = required - self.payload.keys()
        if missing:
            raise ValueError(f"gameplay telemetry is missing: {', '.join(sorted(missing))}")
        operands = self.payload.get("operands")
        if not isinstance(operands, list):
            raise ValueError("operands must be a list")
        level = self.payload.get("difficulty_level")
        min_value, max_value, addition_cap = DIFFICULTY_RANGES.get(str(level), (0, 99, 99))
        if game_mode in COUNTING_MODES:
            target = self.payload.get("target_count", operands[0] if operands else None)
            if (
                len(operands) != 1
                or type(target) is not int
                or target != operands[0]
                or not min_value <= target <= max_value
            ):
                raise ValueError("counting target must be within the selected difficulty")
        elif game_mode == "shape_number_match":
            expected = self.payload.get("expected_order")
            choices = self.payload.get("choices")
            if (
                not 2 <= len(operands) <= 4
                or len(set(operands)) != len(operands)
                or not isinstance(expected, list)
                or not isinstance(choices, list)
                or set(expected) != set(operands)
                or set(choices) != set(operands)
                or any(value < min_value or value > max_value for value in operands)
            ):
                raise ValueError("matching values must be a unique in-tier set")
        elif game_mode in ADDITION_MODES:
            choices = self.payload.get("choices", [])
            if (
                len(operands) != 2
                or sum(operands) > addition_cap
                or self.payload.get("answer", sum(operands)) != sum(operands)
                or not isinstance(choices, list)
                or any(value < min_value or value > max_value for value in choices)
                or (level == "hard" and any(value < min_value for value in operands))
                or (level != "hard" and any(value < min_value or value > max_value for value in operands))
            ):
                raise ValueError("addition values must stay within the selected tier and 99 ceiling")
        elif game_mode in SUBTRACTION_MODES:
            if (
                len(operands) != 2
                or operands[1] > operands[0]
                or operands[1] > 9
                or self.payload.get("answer", operands[0] - operands[1]) != operands[0] - operands[1]
                or operands[0] < min_value
                or operands[0] > max_value
            ):
                raise ValueError("subtraction must have an in-tier start and non-negative result")
        elif game_mode in COMPARISON_MODES:
            comparison = self.payload.get("comparison")
            answer = self.payload.get("answer")
            if (
                len(operands) != 2
                or operands[0] == operands[1]
                or any(value < min_value or value > max_value for value in operands)
                or not isinstance(comparison, str)
                or comparison not in {"bigger", "smaller"}
                or answer != (max(operands) if comparison == "bigger" else min(operands))
            ):
                raise ValueError("comparison needs distinct values from the selected tier")
        elif game_mode in ORDERING_MODES:
            if (
                len(operands) not in {3, 4}
                or len(set(operands)) != len(operands)
                or any(value < min_value or value > max_value for value in operands)
            ):
                raise ValueError("ordering values must be three or four unique in-tier numbers")
            expected = self.payload.get("expected_order")
            choices = self.payload.get("choices")
            descending = game_mode in {"rainbow_slide", "cloud_ladder_drop"}
            if (
                not isinstance(choices, list)
                or set(choices) != set(operands)
                or expected != sorted(operands, reverse=descending)
            ):
                raise ValueError("expected_order must follow the game's direction")
        if self.event_type == "answer_checked":
            if type(self.payload.get("is_correct")) is not bool or type(self.payload.get("attempt_count")) is not int:
                raise ValueError("judged responses require is_correct and attempt_count")
        if self.event_type == "level_completed":
            attempts = self.payload.get("attempt_count")
            correct = self.payload.get("correct_count")
            if type(attempts) is not int or type(correct) is not int or correct > attempts:
                raise ValueError("completed rounds require valid attempt and correct counts")
        return self

    def validate_legacy_contract(self, game_mode: str) -> "TelemetryEvent":
        phase_two_modes = {"addition", "subtraction", "big_small", "ascending", "descending"}
        if game_mode not in phase_two_modes:
            return self
        required = {"difficulty_level", "operands", "attempt_duration_ms"}
        missing = required - self.payload.keys()
        if missing:
            raise ValueError(f"legacy gameplay telemetry is missing: {', '.join(sorted(missing))}")
        operands = self.payload["operands"]
        if not isinstance(operands, list) or len(operands) < 2:
            raise ValueError("legacy operands must contain at least two values")
        level = self.payload["difficulty_level"]
        low, high, addition_cap = {
            "low": (1, 9, 9),
            "medium": (10, 20, 20),
            "high": (10, 99, 99),
        }[level]
        if self.event_type == "level_completed":
            attempts = self.payload.get("attempt_count")
            correct = self.payload.get("correct_count")
            if type(attempts) is not int or type(correct) is not int or correct > attempts:
                raise ValueError("completed rounds require valid attempt and correct counts")
        if game_mode == "addition" and (
            len(operands) != 2
            or sum(operands) > addition_cap
            or any(value < low or value > high for value in operands)
        ):
            raise ValueError("addition operands must stay within the selected legacy tier")
        if game_mode == "subtraction" and (
            len(operands) != 2
            or operands[1] > operands[0]
            or operands[1] > 9
            or operands[0] < low
            or operands[0] > high
        ):
            raise ValueError("subtraction operands must leave a non-negative remainder")
        if game_mode == "big_small" and (
            len(operands) != 2 or operands[0] == operands[1]
        ):
            raise ValueError("comparison operands must be distinct")
        if game_mode in {"ascending", "descending"} and (
            len(operands) not in {3, 4} or len(set(operands)) != len(operands)
        ):
            raise ValueError("ordering events require three or four unique values")
        return self


class TelemetryBatch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    events: list[TelemetryEvent] = Field(min_length=1, max_length=100)


class TelemetryIngestResponse(BaseModel):
    accepted: int
    duplicates: int
    next_difficulty_level: DifficultyLevel | None = None


class SkillProgress(BaseModel):
    rounds_played: int = Field(ge=0)
    correct_answers: int = Field(ge=0)
    retry_attempts: int = Field(ge=0)
    accuracy: float = Field(ge=0, le=1)


class SessionProgress(BaseModel):
    session_id: UUID
    rounds_played: int = Field(ge=0)
    correct_answers: int = Field(ge=0)
    retry_attempts: int = Field(ge=0)
    accuracy: float = Field(ge=0, le=1)
    by_skill: dict[SkillArea, SkillProgress]
