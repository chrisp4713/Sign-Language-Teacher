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
        # Reuse existing rows so a restart never re-inserts a (lesson_id, sign) pair.
        existing = {ls.sign: ls for ls in lesson.signs}
        signs = []
        for i, raw in enumerate(item["signs"]):
            key = raw.strip().upper()
            row = existing.get(key) or LessonSign(sign=key)
            row.position = i
            signs.append(row)
        lesson.signs = signs
    db.commit()
