import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Lesson, LessonSign

SEED_FILE = Path(__file__).resolve().parent / "lessons_seed.json"


def seed_lessons(db: Session) -> None:
    """Sync lessons_seed.json into the DB (idempotent; runs on every startup).

    Edit the JSON to change lessons. Lessons are matched by slug, so renaming a slug
    creates a new lesson. Existing user history is never deleted.
    """
    for position, item in enumerate(json.loads(SEED_FILE.read_text())):
        lesson = db.scalar(select(Lesson).where(Lesson.slug == item["slug"]))
        if lesson is None:
            lesson = Lesson(slug=item["slug"])
            db.add(lesson)
        lesson.title = item["title"]
        lesson.description = item.get("description", "")
        lesson.position = position
        lesson.signs = [
            LessonSign(sign=sign.strip().upper(), position=i) for i, sign in enumerate(item["signs"])
        ]
    db.commit()
