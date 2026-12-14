import { useState } from "react";
import CameraView from "./CameraView.jsx";
import { useSignPredictor } from "../lib/useSignPredictor.js";
import { useStableSign } from "../lib/useStableSign.js";

import TextToSign from "./TextToSign.jsx";

export default function Translate() {
  const [direction, setDirection] = useState("camera");
  const [sentence, setSentence] = useState("");
  const [text, setText] = useState("");
  const [vocabulary, setVocabulary] = useState("alphabet");

  return (
    <>
      <div className="row" role="group" aria-label="Translation direction">
        {[["camera", "ASL to Text"], ["text", "Text to ASL"]].map(([id, label]) => (
          <button key={id} type="button" aria-pressed={direction === id}
            className={direction === id ? "primary" : ""} onClick={() => setDirection(id)}>
            {label}
          </button>
        ))}
      </div>
      {direction === "text"
        ? <TextToSign text={text} setText={setText} />
        : <CameraToText {...{ sentence, setSentence, vocabulary, setVocabulary }} />}
    </>
  );
}

function CameraToText({ sentence, setSentence, vocabulary, setVocabulary }) {
  const { prediction, error, onHand } = useSignPredictor(vocabulary);

  useStableSign(prediction, (label) => setSentence((s) => s + label));

  const speak = () => {
    if (sentence.trim()) window.speechSynthesis.speak(new SpeechSynthesisUtterance(sentence));
  };

  return (
    <section className="layout">
      <CameraView onHand={onHand} />
      <div className="panel">
        <label>
          Recognize{" "}
          <select value={vocabulary} onChange={(event) => setVocabulary(event.target.value)}>
            <option value="alphabet">Letters</option>
            <option value="digits">Digits (0–9)</option>
          </select>
        </label>
        <h2>Detected sign</h2>
        <p className="big-letter" aria-live="polite">
          {prediction ? prediction.label : "–"}
        </p>
        <p className="muted">
          {prediction ? `${Math.round(prediction.confidence * 100)}% confident` : "Show a hand to the camera"}
        </p>
        {error && <p className="error">{error}</p>}

        <h2>Sentence</h2>
        <p className="sentence">{sentence || "Hold a sign steady to add it."}</p>
        <div className="row sentence-actions">
          <button type="button" onClick={() => setSentence((s) => s + " ")}>Space</button>
          <button type="button" onClick={() => setSentence("")}>Clear</button>
          <button type="button" onClick={speak}>Speak</button>
          <button type="button" className="delete" onClick={() => setSentence((s) => s.slice(0, -1))}>Delete</button>
        </div>
      </div>
    </section>
  );
}
