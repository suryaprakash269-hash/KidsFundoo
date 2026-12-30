from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator

from app.schemas.telemetry import GAME_SKILLS, DifficultyLevel, GameMode, SkillArea

EventType = Literal[
    "item_tapped",
    "item_dragged",
    "target_missed",
    "level_started",
    "answer_checked",
    "level_completed",
]


class CompanionTelemetryEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")

    event_type: EventType
    game_mode: GameMode
    skill_area: SkillArea
    round_id: UUID
    difficulty_level: DifficultyLevel
    operands: list[StrictInt] = Field(min_length=1, max_length=4)
    attempt_duration_ms: StrictInt = Field(ge=0, le=3_600_000)
    target_count: StrictInt | None = Field(default=None, ge=0, le=99)
    attempt_count: StrictInt | None = Field(default=None, ge=0, le=3_600_000)
    correct_count: StrictInt | None = Field(default=None, ge=0, le=3_600_000)
    is_correct: bool | None = None

    @field_validator("operands")
    @classmethod
    def validate_operands(cls, values: list[int]) -> list[int]:
        if any(value < 0 or value > 99 for value in values):
            raise ValueError("operands must be from 0 to 99")
        return values

    @model_validator(mode="after")
    def validate_skill_and_accuracy(self) -> "CompanionTelemetryEvent":
        if GAME_SKILLS[self.game_mode] != self.skill_area:
            raise ValueError("skill_area must match the game mode")
        if self.target_count is not None and self.target_count != self.operands[0]:
            raise ValueError("target_count must match the counting operand")
        if (
            self.correct_count is not None
            and self.attempt_count is not None
            and self.correct_count > self.attempt_count
        ):
            raise ValueError("correct_count cannot exceed attempt_count")
        return self


class SkillAreaSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    skill_area: SkillArea
    observed_max: StrictInt = Field(ge=0, le=99)
    completed_rounds: StrictInt = Field(ge=0, le=100_000)
    recent_accuracy: float = Field(ge=0, le=1)
    confidence: float = Field(ge=0, le=1)


class ParentProgressSummary(BaseModel):
    model_config = ConfigDict(extra="forbid")

    skills: list[SkillAreaSummary] = Field(max_length=5)
    suggested_practice_area: SkillArea | None = None


async def on_telemetry_event(event: CompanionTelemetryEvent) -> None:
    """Async extension point for future moderated, privacy-aware companion work."""
    del event
