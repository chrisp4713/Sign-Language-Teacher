import re
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, Field


def normalize_sign(v):
    """'thank you' / 'Thank_You' -> 'THANK_YOU'. Must match the classifier's labels."""
    if not isinstance(v, str):
        raise ValueError("sign must be a string")
    v = re.sub(r"\s+", "_", v.strip().upper())
    if not re.fullmatch(r"[A-Z0-9_]{1,32}", v):
        raise ValueError("sign may only contain letters, digits and underscores (max 32)")
    return v


def normalize_username(v):
    if not isinstance(v, str):
        raise ValueError("username must be a string")
    v = v.strip().lower()
    if not re.fullmatch(r"[a-z0-9_.-]{2,32}", v):
        raise ValueError("username must be 2-32 characters: letters, digits, _ . -")
    return v


Sign = Annotated[str, BeforeValidator(normalize_sign)]
Username = Annotated[str, BeforeValidator(normalize_username)]


class UserCreate(BaseModel):
    username: Username


class UserOut(BaseModel):
    id: int
    username: str
    created_at: datetime


class LessonOut(BaseModel):
    slug: str
    title: str
    description: str
    position: int
    signs: list[str]


class AttemptIn(BaseModel):
    sign: Sign
    correct: bool
    confidence: float | None = Field(default=None, ge=0, le=1)
    mode: Literal["learn", "quiz"] = "learn"
    lesson_slug: str | None = None


class AttemptOut(BaseModel):
    id: int
    sign: str
    correct: bool
    created_at: datetime


class QuizIn(BaseModel):
    lesson_slug: str
    score: int = Field(ge=0)
    total: int = Field(ge=1)


class QuizOut(BaseModel):
    lesson_slug: str
    score: int
    total: int
    passed: bool
    pass_ratio: float


class SignStat(BaseModel):
    sign: str
    attempts: int
    correct: int
    accuracy: float
    learned: bool


class LessonProgress(BaseModel):
    slug: str
    title: str
    total_signs: int
    signs_learned: int
    completed: bool
    best_score: float | None  # best quiz score as a 0-1 ratio, null if never taken


class ProgressOut(BaseModel):
    user: UserOut
    total_attempts: int
    accuracy: float | None
    signs_learned: list[str]
    current_streak: int
    longest_streak: int
    practiced_today: bool
    lessons: list[LessonProgress]
