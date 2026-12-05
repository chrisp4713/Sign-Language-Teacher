import { useEffect, useRef, useState } from "react";
import CameraView from "./CameraView.jsx";
import { useSignPredictor } from "../lib/useSignPredictor.js";
import { useStableSign } from "../lib/useStableSign.js";
import { getLessons, recordQuizScore, recordSignAttempt } from "../lib/api.js";

const FALLBACK_LESSONS = [
  { slug: "alphabet-1", title: "Alphabet 1", signs: ["A", "B", "C", "D", "E", "F", "G", "H"] },
];

const SUPPORTED_SLUGS = ["alphabet-1", "alphabet-2", "alphabet-3", "numbers"];

function isLessonLocked(lesson) {
  return !SUPPORTED_SLUGS.includes((lesson?.slug || "").toLowerCase());
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getLessonBadge(lesson) {
  const slug = (lesson?.slug || "").toLowerCase();
  const signs = lesson?.signs || [];

  if (slug.includes("greet")) {
    return (
      <svg
        width="28"
        height="28"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      </svg>
    );
  }
  if (slug.includes("number")) return "1 2 3";
  if (signs.length >= 2 && signs[0].length === 1 && signs[signs.length - 1].length === 1) {
    return `${signs[0]}–${signs[signs.length - 1]}`;
  }
  return "[ ]";
}

function getShortBadgeText(lesson) {
  const slug = (lesson?.slug || "").toLowerCase();
  const signs = lesson?.signs || [];
  if (slug.includes("greet")) return "HI";
  if (slug.includes("number")) return "123";
  if (signs.length >= 2 && signs[0].length === 1 && signs[signs.length - 1].length === 1) {
    return `${signs[0]}–${signs[signs.length - 1]}`;
  }
  return "ASL";
}

function ScoreMeter({ pct, showThreshold = true }) {
  const passed = pct >= 70;
  return (
    <div className="pass-meter">
      <div className="pass-meter-labels">
        <span className={passed ? "pass-label-ok" : ""}>
          {passed ? "Pass" : "Pass mark (70%)"}
        </span>
        <span className={passed ? "pass-label-ok" : ""}>{pct}%</span>
      </div>
      <div
        className="pass-track"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="pass-fill"
          style={{ width: `${pct}%`, borderRightWidth: pct > 0 && pct < 100 ? "1.5px" : "0px" }}
        />
        {showThreshold && <span className="pass-threshold" aria-hidden="true" />}
      </div>
    </div>
  );
}

export default function Quiz({ user }) {
  const [lessons, setLessons] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [phase, setPhase] = useState("select"); // "select" | "active" | "summary"
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [results, setResults] = useState([]);
  const [saveError, setSaveError] = useState("");
  const [quizSaved, setQuizSaved] = useState(false);
  const [lockedNotice, setLockedNotice] = useState("");

  const answeredRef = useRef(false);
  const { prediction, error, onHand } = useSignPredictor(selectedSlug === "numbers" ? "digits" : "alphabet");

  useEffect(() => {
    getLessons()
      .then((data) => {
        const list = Array.isArray(data) && data.length > 0 ? data : FALLBACK_LESSONS;
        const firstUnlocked = list.find((l) => !isLessonLocked(l)) || list[0];
        setLessons(list);
        setSelectedSlug(firstUnlocked.slug);
      })
      .catch(() => {
        setLessons(FALLBACK_LESSONS);
        setSelectedSlug(FALLBACK_LESSONS[0].slug);
      });
  }, []);

  const currentLesson = lessons.find((l) => l.slug === selectedSlug) || lessons[0];
  const targetSign = queue[index];

  function selectLesson(lesson) {
    if (isLessonLocked(lesson)) {
      setLockedNotice(
        `${lesson.title || lesson.slug} is planned for a future iteration.`
      );
      return;
    }
    setLockedNotice("");
    setSelectedSlug(lesson.slug);
  }

  function startQuiz() {
    if (!currentLesson?.signs?.length || isLessonLocked(currentLesson)) return;
    setQueue(shuffle(currentLesson.signs));
    setIndex(0);
    setFeedback(null);
    setResults([]);
    setSaveError("");
    setQuizSaved(false);
    answeredRef.current = false;
    setPhase("active");
  }

  function recordAnswer(detectedLabel, isCorrect, confidence) {
    answeredRef.current = true;
    setFeedback({ correct: isCorrect, detected: detectedLabel });
    setResults((prev) => [...prev, { sign: targetSign, detected: detectedLabel, correct: isCorrect }]);

    if (user?.id) {
      recordSignAttempt(user.id, {
        sign: targetSign,
        correct: isCorrect,
        confidence,
        mode: "quiz",
        lesson_slug: currentLesson.slug,
      }).catch((err) => {
        console.error("Failed to record quiz attempt:", err);
        setSaveError("Couldn't save individual sign attempt.");
      });
    }
  }

  useStableSign(
    prediction,
    (label) => {
      if (phase !== "active" || !targetSign || answeredRef.current) return;
      recordAnswer(label, label === targetSign, prediction?.confidence);
    },
    {
      frames: 8,
      minConfidence: 0.8,
    }
  );

  function handleSkip() {
    if (answeredRef.current) return;
    recordAnswer("Skipped", false, undefined);
  }

  async function handleNext() {
    const isLast = index + 1 >= queue.length;
    if (!isLast) {
      setIndex((i) => i + 1);
      setFeedback(null);
      answeredRef.current = false;
      return;
    }

    const finalScore = results.filter((r) => r.correct).length;
    setPhase("summary");

    if (user?.id && currentLesson?.slug) {
      try {
        await recordQuizScore(user.id, {
          lesson_slug: currentLesson.slug,
          score: finalScore,
          total: queue.length,
        });
        setQuizSaved(true);
      } catch (err) {
        console.error("Failed to record quiz score:", err);
        setSaveError("Couldn't save final quiz score.");
      }
    }
  }

  const score = results.filter((r) => r.correct).length;
  const pct = queue.length > 0 ? Math.round((score / queue.length) * 100) : 0;
  const passed = pct >= 70;

  return (
    <>
      <section className="layout">
        <CameraView onHand={onHand} />
        <div className="panel">
          {!user && (
            <p className="muted">Sign in above to save your quiz scores and lesson completion.</p>
          )}

          {phase === "select" && (
            <>
              <h2>Lesson Quiz</h2>
              <p className="muted">
                Signs are shuffled with no reference images. Score <strong>70% or higher</strong> to complete the lesson.
              </p>

              {currentLesson && (
                <div className="quiz-preview">
                  <div className="quiz-preview-badge">{getShortBadgeText(currentLesson)}</div>
                  <div>
                    <div className="quiz-preview-title">{currentLesson.title || currentLesson.slug}</div>
                    <div className="quiz-preview-sub">
                      {currentLesson.signs?.length || 0} signs · selected lesson
                    </div>
                  </div>
                </div>
              )}

              <div className="pass-meter">
                <div className="pass-meter-labels">
                  <span>Pass mark</span>
                  <span>70%</span>
                </div>
                <div className="pass-track" role="progressbar" aria-valuenow={70} aria-valuemin={0} aria-valuemax={100}>
                  <div className="pass-fill" />
                </div>
              </div>

              <button
                className="primary quiz-start-btn"
                onClick={startQuiz}
                disabled={!currentLesson || isLessonLocked(currentLesson)}
              >
                Start Quiz
              </button>
            </>
          )}

          {phase === "active" && (
            <>
              <p className="muted">
                Question {index + 1} of {queue.length} · Score: {score} / {queue.length}
              </p>

              <ScoreMeter pct={pct} />

              <h2>Sign: {targetSign}</h2>

              {!feedback && (
                <>
                  <p className="muted">Show the sign to the camera and hold steady.</p>
                  <button onClick={handleSkip}>Skip sign</button>
                </>
              )}

              {feedback?.correct && <p className="ok">Correct!</p>}
              {feedback && !feedback.correct && (
                <p className="warn">
                  {feedback.detected === "Skipped"
                    ? `Skipped (${targetSign}).`
                    : `Detected ${feedback.detected} — expected ${targetSign}.`}
                </p>
              )}

              {error && <p className="error">{error}</p>}
              {saveError && <p className="error">{saveError}</p>}

              {feedback && (
                <button className="primary quiz-start-btn" onClick={handleNext}>
                  {index + 1 >= queue.length ? "See Results" : "Next Question"}
                </button>
              )}
            </>
          )}

          {phase === "summary" && (
            <>
              <h2>Quiz Complete</h2>

              <ScoreMeter pct={pct} />

              <p className={passed ? "ok" : "warn"}>
                Score: {score} / {queue.length} ({pct}%) — {passed ? "Passed!" : "Need 70% to pass"}
              </p>
              {quizSaved && (
                <p className="muted">
                  {passed ? "Saved! Lesson marked as completed." : "Quiz score saved."}
                </p>
              )}
              {saveError && <p className="error">{saveError}</p>}

              <ul>
                {results.map((r, idx) => (
                  <li key={idx}>
                    <strong>{r.sign}</strong>:{" "}
                    {r.correct ? "Correct" : `Missed (${r.detected})`}
                  </li>
                ))}
              </ul>

              <div className="row" style={{ marginTop: "auto" }}>
                <button className="primary" onClick={startQuiz}>
                  Retake Quiz
                </button>
                <button onClick={() => setPhase("select")}>
                  Change Lesson
                </button>
              </div>
            </>
          )}
        </div>
      </section>

      {phase === "select" && lessons.length > 0 && (
        <section className="lesson-picker" aria-label="Choose a lesson">
          <div className="lesson-picker-header">
            <span className="lesson-picker-title">Choose a lesson</span>
            <span className="pill-badge small">Pick one to quiz yourself on</span>
          </div>

          <div className="lesson-grid">
            {lessons.map((l) => {
              const locked = isLessonLocked(l);
              const isSelected = !locked && l.slug === selectedSlug;

              return (
                <button
                  key={l.slug}
                  type="button"
                  className={`lesson-card${isSelected ? " selected" : ""}${locked ? " locked" : ""}`}
                  onClick={() => selectLesson(l)}
                  aria-disabled={locked}
                >
                  <div className="lesson-card-top">
                    <span className="lesson-card-icon">{getLessonBadge(l)}</span>
                    {locked ? (
                      <span className="lesson-lock" aria-hidden="true">🔒</span>
                    ) : (
                      isSelected && <span className="lesson-check" aria-hidden="true">✓</span>
                    )}
                  </div>
                  <div>
                    <div className="lesson-card-title">{l.title || l.slug}</div>
                    <div className="lesson-card-count">
                      {locked ? "Next iteration" : `${l.signs?.length || 0} signs`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {lockedNotice && (
            <div className="locked-notice" role="status">
              <span>🔒 {lockedNotice}</span>
              <button
                type="button"
                className="locked-notice-close"
                onClick={() => setLockedNotice("")}
                aria-label="Dismiss message"
              >
                ✕
              </button>
            </div>
          )}
        </section>
      )}
    </>
  );
}