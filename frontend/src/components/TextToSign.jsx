import { useEffect, useRef, useState } from "react";
import "./TextToSign.css";

export default function TextToSign({ text, setText }) {
  const words = text.normalize("NFKD").replace(/\p{M}/gu, "").toUpperCase().match(/[A-Z0-9]+/g) || [];
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState("");
  const mic = useRef(null);
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  useEffect(() => () => {
    if (!mic.current) return;
    mic.current.onresult = mic.current.onerror = mic.current.onend = null;
    mic.current.abort();
  }, []);

  function dictate() {
    if (mic.current) {
      mic.current.stop();
      return;
    }
    const recognition = new Speech();
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setText((previous) => [previous.trim(), transcript].filter(Boolean).join(" "));
    };
    recognition.onerror = (event) => setMessage(event.error === "not-allowed"
      ? "Microphone access was blocked. You can type your text below."
      : "Dictation stopped. Try again or type your text.");
    recognition.onend = () => {
      mic.current = null;
      setListening(false);
    };
    try {
      recognition.start();
      mic.current = recognition;
      setListening(true);
      setMessage("");
    } catch {
      setMessage("Could not start the microphone. You can still type.");
    }
  }

  return (
    <section className="layout sign-pictures">
      <div className="panel">
        <label htmlFor="sign-text">English text</label>
        <textarea id="sign-text" rows="4" value={text} disabled={listening}
          placeholder="Hello, my name is Raz" onChange={(e) => setText(e.target.value)} />
        {Speech && <button type="button" onClick={dictate}>
          {listening ? "Finish dictation" : "Dictate"}
        </button>}
        <p role="status">{listening ? "Listening…" : message}</p>
      </div>
      <section className="panel" aria-label="ASL fingerspelling">
        <h2>Fingerspelling</h2>
        {words.length === 0 && <p className="muted">Enter letters or digits to see their hand signs.</p>}
        {words.map((word, i) => (
          <div className="sign-word" key={i} aria-label={word}>
            {[...word].map((letter, j) => (
              <figure key={j}>
                <div className="learn-ref-hand" role="img" aria-label={`ASL sign for ${letter}`}
                  style={{ "--sign-url": `url("/signs/${letter}.png")` }} />
                <figcaption>{letter}</figcaption>
              </figure>
            ))}
          </div>
        ))}
      </section>
    </section>
  );
}
