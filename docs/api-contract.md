# Backend API contract

Interactive docs while the server runs: http://localhost:8000/docs

Sign keys are uppercase strings that match the classifier labels: `A`, `7`, `THANK_YOU`.
Input is normalized, so `"thank you"` is stored as `THANK_YOU`.

## Prediction (existing)
| Method | Path | Body | Returns |
|---|---|---|---|
| POST | `/predict` | `{landmarks: [[x,y,z] x21], handedness}` | `{label, confidence, top: [{label, confidence}]}` |
| POST | `/collect` | same + `label` | `{saved: true}` |
| GET | `/health` | | `{status, model_loaded, classes}` |

## Users (no real auth yet)
| Method | Path | Notes |
|---|---|---|
| POST | `/users` | `{username}` -> 201 `{id, username, created_at}`; 409 if taken. Usernames are lowercased, 2-32 chars (`a-z 0-9 _ . -`) |
| GET | `/users/lookup?username=` | Find an existing user (simple "log in"); 404 if none |
| GET | `/users/{id}` | |

## Lessons
| Method | Path | Returns |
|---|---|---|
| GET | `/lessons` | `[{slug, title, description, position, signs: [...]}]` in order |
| GET | `/lessons/{slug}` | one lesson |

Lessons come from `backend/app/lessons_seed.json` and sync into the DB on every startup.

## Progress
| Method | Path | Body / query | Notes |
|---|---|---|---|
| POST | `/users/{id}/attempts` | `{sign, correct, confidence?, mode: "learn" or "quiz", lesson_slug?}` | Send once per accepted sign (after the stability buffer), not per frame. 422 if `sign` isn't in `lesson_slug` |
| POST | `/users/{id}/quizzes` | `{lesson_slug, score, total}` | Returns `{passed, pass_ratio, ...}`. Passing marks the lesson completed |
| GET | `/users/{id}/progress?tz=America/New_York` | | Summary: accuracy, learned signs, streaks, per-lesson progress. `tz` decides what counts as "a day" |
| GET | `/users/{id}/signs` | | Per-sign `{sign, attempts, correct, accuracy, learned}` |
| GET | `/users/{id}/signs/struggling?limit=5` | | Weakest signs, for personalized practice |

## Rules (tunable in `app/config.py` or env vars)
- **Learned**: 3+ correct attempts (`LEARNED_MIN_CORRECT`)
- **Struggling**: 5+ attempts and under 60% accuracy (`STRUGGLE_MIN_ATTEMPTS`, `STRUGGLE_MAX_ACCURACY`)
- **Quiz passed**: score/total >= 0.7 (`PASS_RATIO`)
- **Streak**: consecutive days with any attempt or quiz; stays alive through yesterday

### Selecting a recognition vocabulary

Send the usual 21 XYZ landmarks and handedness to `POST /predict` for letters.
For a number lesson, send the same payload to `POST /predict?vocabulary=digits`.
The response in either mode contains `label`, `confidence` and `top`.
Digit labels are strings, including `"0"`. Check `GET /health` for `classes`
(alphabet) and `digit_classes`. The mode comes from the active lesson because
some letters and numbers share a handshape. Word lessons need a sequence model.
