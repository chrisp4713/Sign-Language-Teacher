from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import config, progress
from ..db import get_db
from ..models import Attempt, Lesson, QuizResult, User
from ..progress import as_utc
from ..schemas import (
    AttemptIn,
    AttemptOut,
    ProgressOut,
    QuizIn,
    QuizOut,
    SignStat,
    UserCreate,
    UserOut,
    normalize_username,
)

router = APIRouter(prefix="/users", tags=["users"])


def _user_out(u: User) -> UserOut:
    return UserOut(id=u.id, username=u.username, created_at=as_utc(u.created_at))


def get_user(user_id: int, db: Session = Depends(get_db)) -> User:
    """Swap this dependency for real auth later; every endpoint below goes through it."""
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(404, "User not found")
    return user


def _lesson_or_404(db: Session, slug: str) -> Lesson:
    lesson = db.scalar(select(Lesson).where(Lesson.slug == slug))
    if lesson is None:
        raise HTTPException(404, f"Lesson '{slug}' not found")
    return lesson


@router.post("", response_model=UserOut, status_code=201)
def create_user(payload: UserCreate, db: Session = Depends(get_db)):
    user = User(username=payload.username)
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Username already taken")
    return _user_out(user)


@router.get("/lookup", response_model=UserOut)
def lookup_user(username: str, db: Session = Depends(get_db)):
    """Find an existing user by username (simple 'log in' until real auth exists)."""
    try:
        name = normalize_username(username)  # same normalization as create
    except ValueError:
        raise HTTPException(404, "User not found")
    user = db.scalar(select(User).where(User.username == name))
    if user is None:
        raise HTTPException(404, "User not found")
    return _user_out(user)


@router.get("/{user_id}", response_model=UserOut)
def read_user(user: User = Depends(get_user)):
    return _user_out(user)


@router.post("/{user_id}/attempts", response_model=AttemptOut, status_code=201)
def record_attempt(payload: AttemptIn, user: User = Depends(get_user), db: Session = Depends(get_db)):
    lesson = None
    if payload.lesson_slug:
        lesson = _lesson_or_404(db, payload.lesson_slug)
        if payload.sign not in {ls.sign for ls in lesson.signs}:
            raise HTTPException(422, f"'{payload.sign}' is not part of lesson '{lesson.slug}'")
    attempt = Attempt(
        user_id=user.id,
        lesson_id=lesson.id if lesson else None,
        sign=payload.sign,
        correct=payload.correct,
        confidence=payload.confidence,
        mode=payload.mode,
    )
    db.add(attempt)
    db.commit()
    return AttemptOut(id=attempt.id, sign=attempt.sign, correct=attempt.correct, created_at=attempt.created_at)


@router.post("/{user_id}/quizzes", response_model=QuizOut, status_code=201)
def record_quiz(payload: QuizIn, user: User = Depends(get_user), db: Session = Depends(get_db)):
    if payload.score > payload.total:
        raise HTTPException(422, "score cannot exceed total")
    lesson = _lesson_or_404(db, payload.lesson_slug)
    passed = payload.score / payload.total >= config.PASS_RATIO
    db.add(
        QuizResult(user_id=user.id, lesson_id=lesson.id, score=payload.score, total=payload.total, passed=passed)
    )
    db.commit()
    return QuizOut(
        lesson_slug=lesson.slug,
        score=payload.score,
        total=payload.total,
        passed=passed,
        pass_ratio=config.PASS_RATIO,
    )


@router.get("/{user_id}/progress", response_model=ProgressOut)
def get_progress(
    tz: str = Query("UTC", description="IANA timezone for streak days, e.g. America/New_York"),
    user: User = Depends(get_user),
    db: Session = Depends(get_db),
):
    try:
        zone = ZoneInfo(tz)
    except (ZoneInfoNotFoundError, ValueError):
        raise HTTPException(422, f"Unknown timezone '{tz}'")
    return progress.build_progress(db, user, zone)


@router.get("/{user_id}/signs", response_model=list[SignStat])
def get_sign_stats(user: User = Depends(get_user), db: Session = Depends(get_db)):
    return progress.sign_stats(db, user.id)


@router.get("/{user_id}/signs/struggling", response_model=list[SignStat])
def get_struggling_signs(
    limit: int = Query(5, ge=1, le=50), user: User = Depends(get_user), db: Session = Depends(get_db)
):
    return progress.struggling_signs(db, user.id, limit)
