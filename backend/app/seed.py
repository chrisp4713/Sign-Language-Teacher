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

        desired_signs = list(dict.fromkeys(s.strip().upper() for s in item["signs"]))
        desired_set = set(desired_signs)
        existing_by_sign = {row.sign: row for row in lesson.signs}

        # Remove signs that are no longer in lessons_seed.json
        for row in list(lesson.signs):
            if row.sign not in desired_set:
                lesson.signs.remove(row)
                db.delete(row)

        # Update positions in place for existing signs and insert only new ones
        for i, sign in enumerate(desired_signs):
            if sign in existing_by_sign:
                existing_by_sign[sign].position = i
            else:
                lesson.signs.append(LessonSign(sign=sign, position=i))

    db.commit()

    