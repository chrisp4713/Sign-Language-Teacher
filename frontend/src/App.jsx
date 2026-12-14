import { useEffect, useState } from "react";
import Translate from "./components/Translate.jsx";
import Learn from "./components/Learn.jsx";
import Quiz from "./components/Quiz.jsx";
import Progress from "./components/Progress.jsx";
import Collect from "./components/Collect.jsx";
import { getHealth, loginOrCreateUser } from "./lib/api.js";
import Hangman from "./components/Hangman.jsx";

const TABS = { Translate, Learn, Quiz, Hangman, Progress, Collect };


export default function App() {
  const [tab, setTab] = useState("Translate");
  const [practiceSign, setPracticeSign] = useState(null);
  const [health, setHealth] = useState(null);
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("slt_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [usernameInput, setUsernameInput] = useState("");
  const [loginError, setLoginError] = useState("");

  const Active = TABS[tab];

  useEffect(() => {
    getHealth().then(setHealth).catch(() => setHealth({ status: "down" }));
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    if (!usernameInput.trim()) return;
    setLoginError("");
    try {
      const loggedIn = await loginOrCreateUser(usernameInput);
      localStorage.setItem("slt_user", JSON.stringify(loggedIn));
      setUser(loggedIn);
      setUsernameInput("");
    } catch (err) {
      setLoginError("Login failed. Use 2–32 chars (a-z, 0-9, _ . -).");
      console.error(err);
    }
  }

  function handleLogout() {
    localStorage.removeItem("slt_user");
    setUser(null);
  }

  function handlePracticeSign(sign) {
    setPracticeSign(sign);
    setTab("Learn");
  }

  return (
    <main>
      <header>
        <div className="brand">
          <h1>Silence</h1>
          <p className="brand-sub">ASL Translator &amp; Tutor</p>
        </div>
        <nav aria-label="Mode">
          {Object.keys(TABS).map((t) => (
            <button
              key={t}
              className={t === tab ? "tab active" : "tab"}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </nav>

        <div className="user-bar">
          {user ? (
            <>
              <span>Signed in as <strong>{user.username}</strong></span>
              <button onClick={handleLogout}>Switch user</button>
            </>
          ) : (
            <form onSubmit={handleLogin} style={{ display: "flex", gap: "8px" }}>
              <input
                type="text"
                placeholder="Username to save progress"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
              />
              <button type="submit">Sign in</button>
            </form>
          )}
          {loginError && <p className="banner">{loginError}</p>}
        </div>
      </header>

      {health?.status === "down" && (
        <p className="banner">
          The backend isn't reachable. Start it with{" "}
          <code>uvicorn app.main:app --reload</code> in <code>backend/</code>.
        </p>
      )}
      {health?.status === "ok" && !health.model_loaded && (
        <p className="banner">
          No trained model yet. Run the extract and train scripts (see README),
          then restart the backend.
        </p>
      )}

      <Active
        user={user}
        initialSign={tab === "Learn" ? practiceSign : null}
        onClearInitialSign={() => setPracticeSign(null)}
        onPracticeSign={handlePracticeSign}
      />
    </main>
  );
}