"""Progress rules: attempts, quizzes, learned/struggling signs and streaks."""
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from . import config
from .models import Attempt, Lesson, QuizResult
from .schemas import LessonProgress, ProgressOut, SignStat, UserOut
from .models import User


def as_utc(dt: datetime) -> datetime:
    # SQLite drops tzinfo on read; everything we store is UTC.
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def sign_stats(db: Session, user_id: int) -> list[SignStat]:
    rows = db.execute(
        select(
            Attempt.sign,
            func.count(),
            func.sum(case((Attempt.correct, 1), else_=0)),
        )
        .where(Attempt.user_id == user_id)
        .group_by(Attempt.sign)
        .order_by(Attempt.sign)
    ).all()
    return [
        SignStat(
            sign=sign,
            attempts=n,
            correct=int(c or 0),
            accuracy=round(int(c or 0) / n, 3),
            learned=int(c or 0) >= config.LEARNED_MIN_CORRECT,
        )
        for sign, n, c in rows
    ]


def struggling_signs(db: Session, user_id: int, limit: int = 5) -> list[SignStat]:
    weak = [
        s
        for s in sign_stats(db, user_id)
        if s.attempts >= config.STRUGGLE_MIN_ATTEMPTS and s.accuracy < config.STRUGGLE_MAX_ACCURACY
    ]
    return sorted(weak, key=lambda s: (s.accuracy, -s.attempts))[:limit]


def compute_streaks(days: set[date], today: date) -> tuple[int, int]:
    """Current streak stays alive through yesterday, so it doesn't reset before you practice today."""
    if not days:
        return 0, 0
    ordered = sorted(days)
    longest = run = 1
    for prev, cur in zip(ordered, ordered[1:]):
        run = run + 1 if (cur - prev).days == 1 else 1
        longest = max(longest, run)
    day = today if today in days else today - timedelta(days=1)
    current = 0
    while day in days:
        current += 1
        day -= timedelta(days=1)
    return current, longest


def build_progress(db: Session, user: User, tz: ZoneInfo) -> ProgressOut:
    stats = sign_stats(db, user.id)
    learned = {s.sign for s in stats if s.learned}
    total_attempts = sum(s.attempts for s in stats)
    total_correct = sum(s.correct for s in stats)

    stamps = list(db.scalars(select(Attempt.created_at).where(Attempt.user_id == user.id)))
    stamps += list(db.scalars(select(QuizResult.created_at).where(QuizResult.user_id == user.id)))
    days = {as_utc(t).astimezone(tz).date() for t in stamps}
    today = datetime.now(tz).date()
    current, longest = compute_streaks(days, today)

    quiz_by_lesson: dict[int, list[QuizResult]] = {}
    for q in db.scalars(select(QuizResult).where(QuizResult.user_id == user.id)):
        quiz_by_lesson.setdefault(q.lesson_id, []).append(q)

    lessons = []
    for lesson in db.scalars(select(Lesson).order_by(Lesson.position)):
        signs = [ls.sign for ls in lesson.signs]
        quizzes = quiz_by_lesson.get(lesson.id, [])
        lessons.append(
            LessonProgress(
                slug=lesson.slug,
                title=lesson.title,
                total_signs=len(signs),
                signs_learned=sum(1 for s in signs if s in learned),
                completed=any(q.passed for q in quizzes),
                best_score=round(max(q.score / q.total for q in quizzes), 3) if quizzes else None,
            )
        )

    return ProgressOut(
        user=UserOut(id=user.id, username=user.username, created_at=as_utc(user.created_at)),
        total_attempts=total_attempts,
        accuracy=round(total_correct / total_attempts, 3) if total_attempts else None,
        signs_learned=sorted(learned),
        current_streak=current,
        longest_streak=longest,
        practiced_today=today in days,
        lessons=lessons,
    )
