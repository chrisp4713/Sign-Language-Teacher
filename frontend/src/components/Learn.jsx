import { useEffect, useRef, useState } from "react";
import CameraView from "./CameraView.jsx";
import { useSignPredictor } from "../lib/useSignPredictor.js";
import { useStableSign } from "../lib/useStableSign.js";
import { getLessons, recordSignAttempt } from "../lib/api.js";

const FALLBACK_LESSONS = [
  { slug: "alphabet-1", title: "Alphabet 1", signs: ["A", "B", "C", "D", "E", "F", "G", "H"] },
];

const SUPPORTED_SLUGS = ["alphabet-1", "alphabet-2", "alphabet-3", "numbers"];

function isLessonLocked(lesson) {
  return !SUPPORTED_SLUGS.includes((lesson?.slug || "").toLowerCase());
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

function SignHandGraphic({ sign }) {
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setAttempt(0);
  }, [sign]);

  const raw = String(sign || "");
  const lower = raw.toLowerCase();
  const slugged = lower.replace(/\s+/g, "-");

  const sources = [
    `/signs/${raw}.png`,
    `/signs/${raw}.PNG`,
    `/signs/${lower}.png`,
    `/signs/${slugged}.png`,
  ];

  if (!raw || attempt >= sources.length) {
    return <span className="learn-ref-fallback">{raw}</span>;
  }

  const currentSrc = sources[attempt];

  return (
    <>
      <img
        key={currentSrc}
        src={currentSrc}
        alt=""
        style={{ display: "none" }}
        onError={() => setAttempt((a) => a + 1)}
      />
      <div
        className="learn-ref-hand"
        role="img"
        aria-label={`ASL sign for ${sign}`}
        style={{ "--sign-url": `url("${currentSrc}")` }}
      />
    </>
  );
}

export default function Learn({ user }) {
  const [lessons, setLessons] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [signIndex, setSignIndex] = useState(0);
  const [matched, setMatched] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [lockedNotice, setLockedNotice] = useState("");

  const recordedRef = useRef(false);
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
  const signs = currentLesson?.signs || [];
  const targetSign = signs[signIndex] || "";

  function selectLesson(lesson) {
    if (isLessonLocked(lesson)) {
      setLockedNotice(
        `${lesson.title || lesson.slug} is planned for a future iteration.`
      );
      return;
    }

    setLockedNotice("");
    setSelectedSlug(lesson.slug);
    setSignIndex(0);
    setMatched(false);
    setSaveError("");
    recordedRef.current = false;
  }

  function selectSign(idx) {
    setSignIndex(idx);
    setMatched(false);
    setSaveError("");
    recordedRef.current = false;
  }

  useStableSign(
    prediction,
    (label) => {
      if (!targetSign || label !== targetSign) return;
      setMatched(true);

      if (user?.id && !recordedRef.current) {
        recordedRef.current = true;
        recordSignAttempt(user.id, {
          sign: targetSign,
          correct: true,
          confidence: prediction?.confidence,
          mode: "learn",
          lesson_slug: currentLesson?.slug,
        }).catch((err) => {
          console.error("Failed to record learn attempt:", err);
          setSaveError("Couldn't save progress.");
        });
      }
    },
    {
      frames: 8,
      minConfidence: 0.8,
    }
  );

  return (
    <>
      <section className="layout">
        <CameraView onHand={onHand} />

        <div className="panel">
          {!user && (
            <p className="muted">Sign in above to save your practiced signs.</p>
          )}

          {currentLesson && (
            <p className="muted">
              {currentLesson.title || currentLesson.slug} · {signs.length} signs
            </p>
          )}

          <h2 className="learn-sign-title">{targetSign}</h2>

          <div className="learn-ref-card">
            <SignHandGraphic sign={targetSign} />
            <div className="learn-ref-caption">Reference sign</div>
          </div>

          <p className="muted">Hold the sign steady for a moment.</p>

          {matched && <p className="ok">Correct!</p>}
          {error && <p className="error">{error}</p>}
          {saveError && <p className="error">{saveError}</p>}

          <div className="letters">
            {signs.map((s, idx) => (
              <button
                key={s}
                type="button"
                className={idx === signIndex ? "chip active" : "chip"}
                onClick={() => selectSign(idx)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </section>

      {lessons.length > 0 && (
        <section className="lesson-picker" aria-label="Choose a lesson">
          <div className="lesson-picker-header">
            <h2 className="lesson-picker-title">Choose a lesson</h2>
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