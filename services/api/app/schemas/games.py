from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator

PhaseTwoMode = Literal["addition", "subtraction", "big_small", "ascending", "descending"]
DifficultyLevel = Literal["low", "medium", "high"]


class ChallengeState(BaseModel):
    model_config = ConfigDict(extra="forbid")

    game_mode: PhaseTwoMode
    difficulty_level: DifficultyLevel
    challenge_id: UUID
    operands: list[StrictInt] = Field(min_length=2, max_length=4)
    answer: StrictInt | None = None
    choices: list[StrictInt] = Field(min_length=2, max_length=4)
    expected_order: list[StrictInt] | None = Field(default=None, min_length=3, max_length=4)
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
        if len(set(self.choices)) != len(self.choices):
            raise ValueError("choices must be unique")
        low, high = {
            "low": (1, 9),
            "medium": (10, 20),
            "high": (10, 99),
        }[self.difficulty_level]
        if self.game_mode == "addition":
            if (
                len(self.operands) != 2
                or self.answer is None
                or self.answer != sum(self.operands)
                or self.answer > 99
                or self.answer not in self.choices
            ):
                raise ValueError("addition operands and answer must agree within 0..99")
            first, second = self.operands
            if self.difficulty_level == "low" and not (1 <= first <= 9 and 1 <= second <= 9 and self.answer <= 9):
                raise ValueError("low addition values must remain single digit")
            if self.difficulty_level == "medium" and not (first <= 19 and second <= 19 and 10 <= self.answer <= 20):
                raise ValueError("medium addition answers must bridge 10..20")
            if self.difficulty_level == "high" and not (first >= 10 and second >= 10):
                raise ValueError("high addition operands must be two digit")
        elif self.game_mode == "subtraction":
            if (
                len(self.operands) != 2
                or self.answer is None
                or self.operands[1] > self.operands[0]
                or self.answer != self.operands[0] - self.operands[1]
                or self.answer not in self.choices
            ):
                raise ValueError("subtraction must have a non-negative, matching remainder")
            if self.operands[1] > 9:
                raise ValueError("the snack request is limited to nine items")
            if self.difficulty_level == "low" and self.operands[0] > 9:
                raise ValueError("low subtraction starts with a single-digit amount")
            if self.difficulty_level == "medium" and not 10 <= self.operands[0] <= 20:
                raise ValueError("medium subtraction starts between 10 and 20")
            if self.difficulty_level == "high" and self.operands[0] < 10:
                raise ValueError("high subtraction starts with a two-digit amount")
        elif self.game_mode == "big_small":
            if (
                len(self.operands) != 2
                or self.operands[0] == self.operands[1]
                or self.answer not in self.operands
                or self.answer not in self.choices
                or self.comparison is None
                or any(value < low or value > high for value in self.operands)
            ):
                raise ValueError("comparison needs two distinct in-tier values and a matching answer")
            expected = max(self.operands) if self.comparison == "bigger" else min(self.operands)
            if self.answer != expected:
                raise ValueError("comparison answer does not match the requested direction")
        else:
            if (
                len(self.operands) not in (3, 4)
                or len(set(self.operands)) != len(self.operands)
                or self.expected_order is None
                or len(self.expected_order) != len(self.operands)
                or set(self.expected_order) != set(self.operands)
                or any(value < low or value > high for value in self.operands)
            ):
                raise ValueError("ordering challenge needs three or four unique in-tier values")
            expected = sorted(self.operands, reverse=self.game_mode == "descending")
            if self.expected_order != expected:
                raise ValueError("expected_order does not match the game mode")
        return self
