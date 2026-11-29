from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Lesson
from ..schemas import LessonOut

router = APIRouter(prefix="/lessons", tags=["lessons"])


def lesson_out(lesson: Lesson) -> LessonOut:
    return LessonOut(
        slug=lesson.slug,
        title=lesson.title,
        description=lesson.description,
        position=lesson.position,
        signs=[ls.sign for ls in lesson.signs],
    )


@router.get("", response_model=list[LessonOut])
def list_lessons(db: Session = Depends(get_db)):
    return [lesson_out(l) for l in db.scalars(select(Lesson).order_by(Lesson.position))]


@router.get("/{slug}", response_model=LessonOut)
def get_lesson(slug: str, db: Session = Depends(get_db)):
    lesson = db.scalar(select(Lesson).where(Lesson.slug == slug))
    if lesson is None:
        raise HTTPException(404, "Lesson not found")
    return lesson_out(lesson)
