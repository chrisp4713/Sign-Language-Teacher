import { useEffect, useState } from "react";
import { getStrugglingSigns, getUserProgress, getUserSigns } from "../lib/api.js";

export default function Progress({ user }) {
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
        <p className="muted">Sign in with your username at the top to view your streak, completed lessons, and sign accuracy.</p>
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
    <section className="panel">
      <h2>Progress for {user.username}</h2>
      {loading && <p className="muted">Loading stats...</p>}
      {error && <p className="error">{error}</p>}

      {progress && !loading && (
        <>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "16px" }}>
            <div className="chip" style={{ padding: "12px 16px", cursor: "default" }}>
              <strong>{streak} day{streak === 1 ? "" : "s"}</strong>
              <div className="muted">Current streak</div>
              {longestStreak !== undefined && (
                <div className="muted" style={{ fontSize: "0.8rem" }}>Best: {longestStreak}d</div>
              )}
            </div>

            <div className="chip" style={{ padding: "12px 16px", cursor: "default" }}>
              <strong>{learnedCount}</strong>
              <div className="muted">Signs learned</div>
            </div>

            <div className="chip" style={{ padding: "12px 16px", cursor: "default" }}>
              <strong>
                {completedCount}
                {totalLessons !== undefined ? ` / ${totalLessons}` : ""}
              </strong>
              <div className="muted">Lessons completed</div>
            </div>
          </div>

          {completedLessons.length > 0 && (
            <div style={{ marginBottom: "16px" }}>
              <h3>Completed Lessons</h3>
              <div className="letters">
                {completedLessons.map((lesson, idx) => (
                  <span key={idx} className="chip active" style={{ cursor: "default" }}>
                    {typeof lesson === "string" ? lesson : lesson.title || lesson.slug}
                  </span>
                ))}
              </div>
            </div>
          )}

          {learnedList.length > 0 && (
            <div style={{ marginBottom: "16px" }}>
              <h3>Learned Signs</h3>
              <div className="letters">
                {learnedList.map((s) => (
                  <span key={s} className="chip" style={{ cursor: "default" }}>
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {struggling.length > 0 && (
        <div style={{ marginBottom: "16px" }}>
          <h3>Needs Extra Practice</h3>
          <ul>
            {struggling.map((item) => {
              const acc =
                item.accuracy !== undefined
                  ? `${Math.round(item.accuracy * (item.accuracy <= 1 ? 100 : 1))}%`
                  : null;
              return (
                <li key={item.sign}>
                  <strong>{item.sign}</strong>
                  {acc ? ` — ${acc} accuracy` : ""}
                  {item.attempts !== undefined ? ` (${item.attempts} attempts)` : ""}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {signs.length > 0 && (
        <div>
          <h3>All Practiced Signs</h3>
          <div className="letters">
            {signs.map((item) => {
              const acc =
                item.accuracy !== undefined
                  ? `${Math.round(item.accuracy * (item.accuracy <= 1 ? 100 : 1))}%`
                  : "";
              return (
                <span key={item.sign} className="chip" style={{ cursor: "default" }}>
                  <strong>{item.sign}</strong> {acc && `· ${acc}`}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {!loading && !error && !progress && signs.length === 0 && (
        <p className="muted">No practice data yet. Try a few signs in Learn or take a Quiz!</p>
      )}
    </section>
  );
}