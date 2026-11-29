from datetime import date

from app.progress import compute_streaks


def attempt(client, uid, sign, correct, **extra):
    return client.post(f"/users/{uid}/attempts", json={"sign": sign, "correct": correct, **extra})


def test_create_and_lookup_user(client):
    r = client.post("/users", json={"username": " Chris "})
    assert r.status_code == 201 and r.json()["username"] == "chris"
    assert client.post("/users", json={"username": "CHRIS"}).status_code == 409
    assert client.get("/users/lookup", params={"username": "Chris"}).json()["id"] == r.json()["id"]
    assert client.get("/users/lookup", params={"username": "nobody"}).status_code == 404
    assert client.post("/users", json={"username": "a b"}).status_code == 422


def test_lessons_seeded(client):
    lessons = client.get("/lessons").json()
    assert [l["slug"] for l in lessons][:2] == ["alphabet-1", "alphabet-2"]
    assert client.get("/lessons/greetings").json()["signs"][1] == "THANK_YOU"
    assert client.get("/lessons/nope").status_code == 404


def test_attempt_validation(client, user):
    uid = user["id"]
    assert attempt(client, uid, "a", True, lesson_slug="alphabet-1").status_code == 201
    assert attempt(client, uid, "Z", True, lesson_slug="alphabet-1").status_code == 422  # not in lesson
    assert attempt(client, uid, "A", True, lesson_slug="missing").status_code == 404
    assert attempt(client, uid, "A", True, confidence=1.5).status_code == 422
    assert attempt(client, 999, "A", True).status_code == 404
    assert attempt(client, uid, "thank you", True).json()["sign"] == "THANK_YOU"


def test_learned_and_struggling(client, user):
    uid = user["id"]
    for _ in range(3):
        attempt(client, uid, "A", True)
    for _ in range(5):
        attempt(client, uid, "B", False)
    attempt(client, uid, "B", True)  # B: 1/6 correct

    progress = client.get(f"/users/{uid}/progress").json()
    assert progress["signs_learned"] == ["A"]
    assert progress["total_attempts"] == 9
    assert progress["accuracy"] == round(4 / 9, 3)
    assert progress["practiced_today"] is True
    assert progress["current_streak"] == 1
    lesson = next(l for l in progress["lessons"] if l["slug"] == "alphabet-1")
    assert lesson["signs_learned"] == 1 and lesson["completed"] is False

    weak = client.get(f"/users/{uid}/signs/struggling").json()
    assert [s["sign"] for s in weak] == ["B"]


def test_quiz_pass_and_fail(client, user):
    uid = user["id"]
    fail = client.post(f"/users/{uid}/quizzes", json={"lesson_slug": "alphabet-1", "score": 3, "total": 8}).json()
    assert fail["passed"] is False
    assert client.post(f"/users/{uid}/quizzes", json={"lesson_slug": "alphabet-1", "score": 9, "total": 8}).status_code == 422
    ok = client.post(f"/users/{uid}/quizzes", json={"lesson_slug": "alphabet-1", "score": 7, "total": 8}).json()
    assert ok["passed"] is True

    lesson = next(
        l for l in client.get(f"/users/{uid}/progress").json()["lessons"] if l["slug"] == "alphabet-1"
    )
    assert lesson["completed"] is True and lesson["best_score"] == 0.875


def test_bad_timezone(client, user):
    assert client.get(f"/users/{user['id']}/progress", params={"tz": "Mars/Base"}).status_code == 422
    assert client.get(f"/users/{user['id']}/progress", params={"tz": "America/New_York"}).status_code == 200


def test_streaks():
    d = lambda n: date(2026, 11, n)
    assert compute_streaks(set(), d(10)) == (0, 0)
    assert compute_streaks({d(8), d(9), d(10)}, d(10)) == (3, 3)
    assert compute_streaks({d(8), d(9)}, d(10)) == (2, 2)  # still alive until today ends
    assert compute_streaks({d(5), d(6)}, d(10)) == (0, 2)  # broken
    assert compute_streaks({d(1), d(2), d(3), d(6), d(7)}, d(7)) == (2, 3)
