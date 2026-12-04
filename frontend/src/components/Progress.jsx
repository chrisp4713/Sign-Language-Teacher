import { useEffect, useState } from "react";
import { getStrugglingSigns, getUserProgress, getUserSigns } from "../lib/api.js";

function toPercent(accuracy) {
  if (accuracy === undefined || accuracy === null) return 0;
  const raw = accuracy <= 1 ? accuracy * 100 : accuracy;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

function StreakIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2c.5 3.5-2 5.5-2 8.5a2 2 0 0 0 4 0c0-1.5-.8-2.8-1-3.5 2.5 1.5 5 4.2 5 8a6 6 0 0 1-12 0c0-4.2 3-7.5 6-13z" />
    </svg>
  );
}

function TrophyIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
  );
}

export default function Progress({ user, onPracticeSign }) {
  const [progress, setProgress] = useState(null);
  const [struggling, setStruggling] = useState([]);
  const [signs, setSigns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.id) {
      setProgress(null);
      setStruggling([]);
      setSigns([]);
      return;
    }

    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York";
    setLoading(true);
    setError("");

    Promise.all([
      getUserProgress(user.id, tz),
      getStrugglingSigns(user.id, 5).catch(() => []),
      getUserSigns(user.id).catch(() => []),
    ])
      .then(([progData, strugglingData, signsData]) => {
        setProgress(progData);
        setStruggling(Array.isArray(strugglingData) ? strugglingData : strugglingData?.signs || []);
        setSigns(Array.isArray(signsData) ? signsData : signsData?.signs || []);
      })
      .catch((err) => {
        console.error("Failed to load progress:", err);
        setError("Could not load your progress right now.");
      })
      .finally(() => setLoading(false));
  }, [user?.id]);

  if (!user) {
    return (
      <section className="panel">
        <h2>Your Progress</h2>
        <p className="muted">
          Sign in with your username at the top to view your streak, completed lessons, and sign accuracy.
        </p>
      </section>
    );
  }

  const streak = progress?.streak_days ?? progress?.current_streak ?? progress?.streak ?? 0;
  const longestStreak = progress?.longest_streak ?? progress?.best_streak;
  const learnedList = Array.isArray(progress?.learned_signs) ? progress.learned_signs : [];
  const learnedCount =
    progress?.learned_signs_count ??
    (Array.isArray(progress?.learned_signs) ? progress.learned_signs.length : progress?.learned_signs) ??
    progress?.signs_learned ??
    0;
  const completedLessons = Array.isArray(progress?.completed_lessons) ? progress.completed_lessons : [];
  const completedCount = progress?.lessons_completed ?? completedLessons.length;
  const totalLessons = progress?.total_lessons;

  return (
    <div>
      <h2 className="progress-heading">Progress for {user.username}</h2>

      {loading && <p className="muted">Loading stats...</p>}
      {error && <p className="error">{error}</p>}

      {progress && !loading && (
        <div className="progress-kpi-grid">
          {/* Card 1: Current Streak */}
          <div className="progress-kpi-card">
            <div className="kpi-icon-circle streak">
              <StreakIcon />
            </div>
            <div>
              <div className="kpi-value">
                {streak} day{streak === 1 ? "" : "s"}
              </div>
              <div className="kpi-label">Current streak</div>
              {longestStreak !== undefined && (
                <div className="kpi-sub">
                  Best: {longestStreak} day{longestStreak === 1 ? "" : "s"}
                </div>
              )}
            </div>
          </div>

          {/* Card 2: Signs Learned */}
          <div className="progress-kpi-card stacked">
            {learnedList.length > 0 ? (
              <div className="learned-pills-row">
                {learnedList.map((s) => (
                  <span key={s} className="learned-sign-pill">
                    {s}
                  </span>
                ))}
              </div>
            ) : (
              <div className="kpi-value">{learnedCount}</div>
            )}
            <div className="kpi-label">Signs learned</div>
          </div>

          {/* Card 3: Lessons Completed */}
          <div className="progress-kpi-card">
            <div className="kpi-icon-circle trophy">
              <TrophyIcon />
            </div>
            <div>
              <div className="kpi-value">
                {completedCount}
                {totalLessons !== undefined ? ` / ${totalLessons}` : ""}
              </div>
              <div className="kpi-label">Lessons completed</div>
              <div className="kpi-sub">Score 70% or higher in a quiz</div>
            </div>
          </div>
        </div>
      )}

      {!loading && (struggling.length > 0 || signs.length > 0) && (
        <div className="progress-main-grid">
          {/* Left Column: Needs Extra Practice */}
          <section className="progress-section-card">
            <h3 className="progress-pill-title">Needs extra practice</h3>

            {struggling.length > 0 ? (
              <div className="practice-list">
                {struggling.map((item) => {
                  const pct = toPercent(item.accuracy);
                  return (
                    <div key={item.sign} className="practice-row">
                      <div className="practice-sign-badge">{item.sign}</div>

                      <div className="practice-meta">
                        <div className="practice-stats">
                          <span>{pct}% accuracy</span>
                          {item.attempts !== undefined && (
                            <span>
                              {item.attempts} attempt{item.attempts === 1 ? "" : "s"}
                            </span>
                          )}
                        </div>
                        <div className="practice-bar-track">
                          <div className="practice-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>

                      <button
                        type="button"
                        className="practice-btn"
                        onClick={() => onPracticeSign?.(item.sign)}
                      >
                        Practice
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="muted">No struggling signs right now—nice work!</p>
            )}
          </section>

          {/* Right Column: All Practiced Signs */}
          <section className="progress-section-card">
            <h3 className="progress-pill-title">All practiced signs</h3>
            <p className="practiced-caption">Aqua tiles are at or above the 70% pass mark.</p>

            {signs.length > 0 ? (
              <div className="sign-tile-grid">
                {signs.map((item) => {
                  const pct = toPercent(item.accuracy);
                  const mastered = pct >= 70;
                  return (
                    <div
                      key={item.sign}
                      className={`sign-tile${mastered ? " mastered" : ""}`}
                    >
                      <div className="sign-tile-label">{item.sign}</div>
                      <div className="sign-tile-pct">{pct}%</div>
                      <div className="sign-tile-bar">
                        <div className="sign-tile-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="muted">No practiced signs recorded yet.</p>
            )}
          </section>
        </div>
      )}

      {!loading && !error && !progress && signs.length === 0 && (
        <section className="panel">
          <p className="muted">No practice data yet. Try a few signs in Learn or take a Quiz!</p>
        </section>
      )}
    </div>
  );
}