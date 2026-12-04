import { useEffect, useRef, useState } from "react";
import CameraView from "./CameraView.jsx";
import { useSignPredictor } from "../lib/useSignPredictor.js";
import { useStableSign } from "../lib/useStableSign.js";
import { getLessons, recordQuizScore, recordSignAttempt } from "../lib/api.js";

const FALLBACK_LESSONS = [
  { slug: "alphabet-1", title: "Alphabet 1", signs: ["A", "B", "C", "D", "E", "F", "G", "H"] },
];

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function Quiz({ user }) {
  const [lessons, setLessons] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [phase, setPhase] = useState("select"); // "select" | "active" | "summary"
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState(null); // { correct: boolean, detected: string }
  const [results, setResults] = useState([]); // [{ sign, detected, correct }]
  const [saveError, setSaveError] = useState("");
  const [quizSaved, setQuizSaved] = useState(false);

  const answeredRef = useRef(false);
  const { prediction, error, onHand } = useSignPredictor();

  useEffect(() => {
    getLessons()
      .then((data) => {
        const list = Array.isArray(data) && data.length > 0 ? data : FALLBACK_LESSONS;
        setLessons(list);
        setSelectedSlug(list[0].slug);
      })
      .catch(() => {
        setLessons(FALLBACK_LESSONS);
        setSelectedSlug(FALLBACK_LESSONS[0].slug);
      });
  }, []);

  const currentLesson = lessons.find((l) => l.slug === selectedSlug) || lessons[0];
  const targetSign = queue[index];

  function startQuiz() {
    if (!currentLesson?.signs?.length) return;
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

    // Finished the quiz — submit overall score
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

            {lessons.length > 0 && (
              <div className="letters" role="group" aria-label="Choose a lesson to quiz">
                {lessons.map((l) => (
                  <button
                    key={l.slug}
                    className={l.slug === selectedSlug ? "chip active" : "chip"}
                    onClick={() => setSelectedSlug(l.slug)}
                  >
                    {l.title || l.slug}
                  </button>
                ))}
              </div>
            )}

            {currentLesson && (
              <p className="muted">
                <strong>{currentLesson.title || currentLesson.slug}</strong> — {currentLesson.signs?.length || 0} signs
              </p>
            )}

            <button className="primary" onClick={startQuiz} disabled={!currentLesson}>
              Start Quiz
            </button>
          </>
        )}

        {phase === "active" && (
          <>
            <p className="muted">
              Question {index + 1} of {queue.length} · Score: {score}
            </p>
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
              <button className="primary" onClick={handleNext}>
                {index + 1 >= queue.length ? "See Results" : "Next Question"}
              </button>
            )}
          </>
        )}

        {phase === "summary" && (
          <>
            <h2>Quiz Complete</h2>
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

            <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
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
  );
}