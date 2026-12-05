const BASE = "/api";

async function post(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || `Request failed (${res.status})`);
  }
  return res.json();
}

export const predictSign = (hand, vocabulary = "alphabet") =>
  post(vocabulary === "digits" ? "/predict?vocabulary=digits" : "/predict", hand);
export const collectSample = (label, hand) => post("/collect", { label, ...hand });
export const getHealth = () => fetch(`${BASE}/health`).then((r) => r.json());
// --- Progress, Users & Lessons API ---
const _API_BASE = BASE;

async function _request(path, options = {}) {
  const res = await fetch(`${_API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });

  if (!res.ok) {
    const errText = await res.text();
    const err = new Error(`API ${res.status}: ${errText}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export async function loginOrCreateUser(username) {
  const clean = username.trim().toLowerCase();
  try {
    return await _request(`/users/lookup?username=${encodeURIComponent(clean)}`);
  } catch (err) {
    if (err.status === 404) {
      return await _request("/users", {
        method: "POST",
        body: JSON.stringify({ username: clean }),
      });
    }
    throw err;
  }
}

export function getUser(userId) {
  return _request(`/users/${userId}`);
}

export function getLessons() {
  return _request("/lessons");
}

export function getLesson(slug) {
  return _request(`/lessons/${encodeURIComponent(slug)}`);
}

export function recordSignAttempt(
  userId,
  { sign, correct, confidence, mode = "learn", lesson_slug }
) {
  const body = { sign, correct, mode };
  if (confidence !== undefined) body.confidence = confidence;
  if (lesson_slug) body.lesson_slug = lesson_slug;

  return _request(`/users/${userId}/attempts`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function recordQuizScore(userId, { lesson_slug, score, total }) {
  return _request(`/users/${userId}/quizzes`, {
    method: "POST",
    body: JSON.stringify({ lesson_slug, score, total }),
  });
}

export function getUserProgress(userId, tz = "America/New_York") {
  return _request(`/users/${userId}/progress?tz=${encodeURIComponent(tz)}`);
}

export function getUserSigns(userId) {
  return _request(`/users/${userId}/signs`);
}

export function getStrugglingSigns(userId, limit = 5) {
  return _request(`/users/${userId}/signs/struggling?limit=${limit}`);
}