import { useEffect, useRef, useState } from "react";
import CameraView from "./CameraView.jsx";
import { useSignPredictor } from "../lib/useSignPredictor.js";
import { useStableSign } from "../lib/useStableSign.js";
import { getLessons, recordSignAttempt } from "../lib/api.js";

// Fallback if backend lessons haven't loaded yet
const FALLBACK_LETTERS = "ABCDEFGHIKLMNOPQRSTUVWXY".split("");

export default function Learn({ user }) {
  const [lessons, setLessons] = useState([]);
  const [lessonSlug, setLessonSlug] = useState(null);
  const [target, setTarget] = useState("A");
  const [result, setResult] = useState(null); // "correct" | "wrong" | null
  const [saveError, setSaveError] = useState("");
  const lastSubmittedRef = useRef(null);

  const { prediction, error, onHand } = useSignPredictor();

  // Fetch lessons from the backend on mount
  useEffect(() => {
    getLessons()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setLessons(data);
          setLessonSlug(data[0].slug);
          if (data[0].signs?.length > 0) {
            setTarget(data[0].signs[0]);
          }
        }
      })
      .catch((err) => console.error("Could not load lessons:", err));
  }, []);

  const currentLesson = lessons.find((l) => l.slug === lessonSlug);
  const signs = currentLesson?.signs?.length ? currentLesson.signs : FALLBACK_LETTERS;

  useStableSign(
    prediction,
    (label) => {
      const isCorrect = label === target;
      setResult(isCorrect ? "correct" : "wrong");

      // Only POST once per accepted sign when signed in
      if (!user?.id) return;
      const attemptKey = `${lessonSlug || "default"}-${target}-${label}`;
      if (lastSubmittedRef.current === attemptKey) return;
      lastSubmittedRef.current = attemptKey;

      setSaveError("");
      recordSignAttempt(user.id, {
        sign: target,
        correct: isCorrect,
        confidence: prediction?.confidence,
        mode: "learn",
        lesson_slug: lessonSlug || undefined,
      }).catch((err) => {
        console.error("Failed to record attempt:", err);
        setSaveError("Couldn't save progress.");
      });
    },
    {
      frames: 8,
      minConfidence: 0.8,
    }
  );

  const pick = (sign) => {
    setTarget(sign);
    setResult(null);
    setSaveError("");
    lastSubmittedRef.current = null;
  };

  const selectLesson = (slug) => {
    setLessonSlug(slug);
    const chosen = lessons.find((l) => l.slug === slug);
    pick(chosen?.signs?.[0] || "A");
  };

  return (
    <section className="layout">
      <CameraView onHand={onHand} />
      <div className="panel">
        {!user && (
          <p className="muted">Sign in above to save your progress and streak.</p>
        )}

        {lessons.length > 0 && (
          <div className="letters" role="group" aria-label="Choose a lesson">
            {lessons.map((l) => (
              <button
                key={l.slug}
                className={l.slug === lessonSlug ? "chip active" : "chip"}
                onClick={() => selectLesson(l.slug)}
              >
                {l.title || l.slug}
              </button>
            ))}
          </div>
        )}

        <h2>Sign: {target}</h2>
        <img
          className="reference"
          src={`/signs/${target}.png`}
          alt={`Reference for ${target}`}
          onError={(e) => (e.currentTarget.style.display = "none")}
        />
        {result === "correct" && <p className="ok">Correct!</p>}
        {result === "wrong" && <p className="warn">Not quite. Try again.</p>}
        {!result && <p className="muted">Hold the sign steady for a moment.</p>}
        {error && <p className="error">{error}</p>}
        {saveError && <p className="error">{saveError}</p>}

        {result === "correct" && (
          <button
            className="primary"
            onClick={() => pick(signs[(signs.indexOf(target) + 1) % signs.length])}
          >
            Next sign
          </button>
        )}

        <div className="letters" role="group" aria-label="Choose a sign">
          {signs.map((s) => (
            <button
              key={s}
              className={s === target ? "chip active" : "chip"}
              onClick={() => pick(s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}