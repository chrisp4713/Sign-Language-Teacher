import { useEffect, useRef, useState } from "react";
import CameraView from "./CameraView.jsx";
import { useSignPredictor } from "../lib/useSignPredictor.js";
import { useStableSign } from "../lib/useStableSign.js";
import { recordSignAttempt } from "../lib/api.js";

const SUPPORTED_LETTERS = [
  "A", "B", "C", "D", "E", "F", "G", "H", "I",
  "K", "L", "M", "N", "O", "P", "Q", "R", "S",
  "T", "U", "V", "W", "X", "Y",
];

// Curated daily word list using strictly A-I and K-Y (no J or Z)
const DAILY_PUZZLES = [
{ word: "SILENCE", hint: "The absence of sound" },
{ word: "HANDS", hint: "You can communicate without words using these" },
{ word: "BRIDGE", hint: "Something that brings two sides together" },
{ word: "LEARN", hint: "Gain knowledge or develop a new skill" },
{ word: "SPEAK", hint: "Express yourself through words" },
{ word: "FRIEND", hint: "Someone you can count on" },
{ word: "CAMERA", hint: "Captures more than just memories" },
{ word: "BRIGHT", hint: "The opposite of dim" },
{ word: "THANK", hint: "Show someone your appreciation" },
{ word: "QUIET", hint: "A library's favorite condition" },
{ word: "PYTHON", hint: "A programming language named after a comedy group" },
{ word: "VOICE", hint: "A unique way to express yourself" },
{ word: "PRACTICE", hint: "The secret to mastering a skill" },
{ word: "VICTORY", hint: "What you celebrate after a win" },
{ word: "HELLO", hint: "The beginning of many conversations" },
{ word: "FUTURE", hint: "Something that hasn't happened yet" },
{ word: "COLLEGE", hint: "A place to pursue higher education" },
{ word: "MOTION", hint: "The opposite of remaining still" },
{ word: "FINGER", hint: "One of the five digits on your hand" },
{ word: "LISTEN", hint: "Give someone your full attention" },
{ word: "SIGN", hint: "A gesture that carries meaning" },
{ word: "WORDLE", hint: "A popular five-letter guessing game" },
{ word: "THINK", hint: "What you do before solving a problem" },
{ word: "HEART", hint: "A universal symbol of love" },
{ word: "SMILE", hint: "An expression that can brighten someone's day" },
{ word: "SHARE", hint: "Let others have a part of something" },
{ word: "DREAM", hint: "Something you experience asleep or pursue while awake" },
{ word: "LIGHT", hint: "What makes things visible in the dark" },
{ word: "FOCUS", hint: "Direct your attention toward one thing" },
{ word: "SMART", hint: "Quick to understand and solve problems" },
];

const MAX_WRONG = 6;
// Puzzle #1 starts Dec 1, 2026 (local midnight)
const EPOCH_DATE = new Date(2026, 11, 1);

function toLocalMidnight(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function getDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatShortDate(date) {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getTodayIndex() {
  const today = toLocalMidnight(new Date());
  const diffDays = Math.round((today - EPOCH_DATE) / 86400000);
  return Math.max(0, diffDays);
}

function getPuzzleForIndex(index) {
  const date = new Date(EPOCH_DATE.getFullYear(), EPOCH_DATE.getMonth(), EPOCH_DATE.getDate() + index);
  const entry = DAILY_PUZZLES[index % DAILY_PUZZLES.length];
  return {
    index,
    number: index + 1,
    dateKey: getDateKey(date),
    dateLabel: formatShortDate(date),
    word: entry.word,
    hint: entry.hint,
  };
}

function getStorageKey(username) {
  return `slt_hangman_v1_${(username || "guest").toLowerCase()}`;
}

function loadHistory(username) {
  try {
    const raw = localStorage.getItem(getStorageKey(username));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function HangmanFigure({ wrongCount }) {
  return (
    <svg
      className="hangman-svg"
      viewBox="0 0 180 160"
      role="img"
      aria-label={`Hangman figure: ${wrongCount} of ${MAX_WRONG} wrong guesses`}
    >
      <line x1="20" y1="145" x2="110" y2="145" />
      <line x1="50" y1="145" x2="50" y2="18" />
      <line x1="50" y1="18" x2="122" y2="18" />
      <line x1="122" y1="18" x2="122" y2="36" />

      {wrongCount >= 1 && <circle cx="122" cy="50" r="14" className="hangman-part" />}
      {wrongCount >= 2 && <line x1="122" y1="64" x2="122" y2="104" className="hangman-part" />}
      {wrongCount >= 3 && <line x1="122" y1="76" x2="100" y2="94" className="hangman-part" />}
      {wrongCount >= 4 && <line x1="122" y1="76" x2="144" y2="94" className="hangman-part" />}
      {wrongCount >= 5 && <line x1="122" y1="104" x2="104" y2="130" className="hangman-part" />}
      {wrongCount >= 6 && <line x1="122" y1="104" x2="140" y2="130" className="hangman-part" />}
    </svg>
  );
}

export default function Hangman({ user }) {
  const todayIndex = getTodayIndex();
  const [selectedIndex, setSelectedIndex] = useState(todayIndex);
  const [history, setHistory] = useState(() => loadHistory(user?.username));
  const [feedback, setFeedback] = useState(null);

  const { prediction, error, onHand } = useSignPredictor();

  useEffect(() => {
    setHistory(loadHistory(user?.username));
    setFeedback(null);
  }, [user?.username]);

  const puzzle = getPuzzleForIndex(selectedIndex);
  const isToday = selectedIndex === todayIndex;
  const savedRecord = history[puzzle.dateKey] || { guessed: [] };
  const guessed = Array.isArray(savedRecord.guessed) ? savedRecord.guessed : [];

  const word = puzzle.word;
  const uniqueLetters = [...new Set(word.split(""))];
  const wrongGuesses = guessed.filter((letter) => !word.includes(letter));
  const isWon = uniqueLetters.every((letter) => guessed.includes(letter));
  const isLost = wrongGuesses.length >= MAX_WRONG;
  const isOver = isWon || isLost;

  const latestRef = useRef({});
  latestRef.current = {
    puzzle,
    guessed,
    isOver,
    user,
    prediction,
  };

  function persistPuzzle(targetPuzzle, nextGuessed) {
    const targetUnique = [...new Set(targetPuzzle.word.split(""))];
    const targetWrong = nextGuessed.filter((l) => !targetPuzzle.word.includes(l));
    const won = targetUnique.every((l) => nextGuessed.includes(l));
    const lost = targetWrong.length >= MAX_WRONG;

    setHistory((prev) => {
      const updated = {
        ...prev,
        [targetPuzzle.dateKey]: {
          guessed: nextGuessed,
          wrongCount: targetWrong.length,
          status: won ? "won" : lost ? "lost" : "in_progress",
        },
      };

      try {
        localStorage.setItem(getStorageKey(user?.username), JSON.stringify(updated));
      } catch (e) {
        console.error("Failed to save Hangman history:", e);
      }
      return updated;
    });
  }

  function submitGuess(rawLetter) {
    const {
      puzzle: activePuzzle,
      guessed: activeGuessed,
      isOver: activeOver,
      user: activeUser,
      prediction: activePred,
    } = latestRef.current;

    if (activeOver) return;
    const letter = String(rawLetter || "").toUpperCase();
    if (!SUPPORTED_LETTERS.includes(letter)) return;

    if (activeGuessed.includes(letter)) {
      setFeedback({ type: "muted", text: `Already guessed ${letter}.` });
      return;
    }

    const nextGuessed = [...activeGuessed, letter];
    persistPuzzle(activePuzzle, nextGuessed);

    if (activePuzzle.word.includes(letter)) {
      setFeedback({ type: "ok", text: `Nice! "${letter}" is in the word.` });
      if (activeUser?.id) {
        recordSignAttempt(activeUser.id, {
          sign: letter,
          correct: true,
          confidence: activePred?.confidence,
          mode: "hangman",
        }).catch(() => {});
      }
    } else {
      setFeedback({ type: "warn", text: `No "${letter}" in this word.` });
    }
  }

  useStableSign(
    prediction,
    (label) => {
      submitGuess(label);
    },
    {
      frames: 8,
      minConfidence: 0.8,
    }
  );

  function goToPuzzle(idx) {
    if (idx < 0 || idx > todayIndex) return;
    setSelectedIndex(idx);
    setFeedback(null);
  }

  const totalSolved = Object.values(history).filter((r) => r?.status === "won").length;
  const hasPrev = selectedIndex > 0;
  const hasNext = selectedIndex < todayIndex;

  return (
    <>
      <section className="layout">
        <CameraView onHand={onHand} />

        <div className="panel">
          <div className="hangman-top">
            <div className="hangman-badges">
              <span className="pill-badge small">
                {isToday ? `Daily #${puzzle.number}` : `Puzzle #${puzzle.number} · ${puzzle.dateLabel}`}
              </span>
              <span className="pill-badge small">Solved: {totalSolved}</span>
            </div>
            <h2 style={{ marginTop: "0.45rem" }}>ASL Hangman</h2>
            <p className="muted">
              Hint: <strong>{puzzle.hint}</strong> · Lives left:{" "}
              <strong>{Math.max(0, MAX_WRONG - wrongGuesses.length)}</strong> / {MAX_WRONG}
            </p>
          </div>

          {/* Secret Word Slots */}
          <div className="hangman-word" aria-label="Secret word">
            {word.split("").map((char, idx) => {
              const revealed = guessed.includes(char) || isLost;
              const missedReveal = isLost && !guessed.includes(char);
              return (
                <span
                  key={`${puzzle.dateKey}-${idx}`}
                  className={`hangman-slot${revealed ? " revealed" : ""}${missedReveal ? " missed" : ""}`}
                >
                  {revealed ? char : ""}
                </span>
              );
            })}
          </div>

          {!isOver && (
            <p className="muted">
              Sign a letter to the camera and hold steady (or click a letter below).
            </p>
          )}
          {isWon && (
            <p className="ok">
              Solved #{puzzle.number}! The word was <strong>{word}</strong>.
            </p>
          )}
          {isLost && (
            <p className="warn">
              Out of tries! The word was <strong>{word}</strong>.
            </p>
          )}
          {!isOver && feedback && <p className={feedback.type}>{feedback.text}</p>}
          {error && <p className="error">{error}</p>}

          {/* Stick Figure Center Stage */}
          <div className="hangman-stage">
            <HangmanFigure wrongCount={wrongGuesses.length} />
          </div>

          {/* Past / Next Puzzle Navigation */}
          <div className="hangman-nav">
            {hasPrev ? (
              <button
                type="button"
                onClick={() => goToPuzzle(selectedIndex - 1)}
              >
                ← Puzzle #{puzzle.number - 1}
              </button>
            ) : (
              <span />
            )}

            {hasNext && (
              <button
                type="button"
                className="primary"
                onClick={() => goToPuzzle(selectedIndex + 1)}
              >
                Puzzle #{puzzle.number + 1} →
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Full-Width 24-Letter Board at the Bottom */}
      <section className="lesson-picker" aria-label="Available ASL letters">
        <div className="lesson-picker-header">
          <h2 className="lesson-picker-title">Letters</h2>
          <span className="pill-badge small">A–I, K–Y · Sign or click to guess</span>
        </div>

        <div className="hangman-board">
          {SUPPORTED_LETTERS.map((letter) => {
            const isGuessed = guessed.includes(letter);
            const isHit = isGuessed && word.includes(letter);
            const isMiss = isGuessed && !word.includes(letter);

            return (
              <button
                key={letter}
                type="button"
                className={`hangman-key${isHit ? " hit" : ""}${isMiss ? " miss" : ""}`}
                onClick={() => submitGuess(letter)}
                disabled={isGuessed || isOver}
              >
                {letter}
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}