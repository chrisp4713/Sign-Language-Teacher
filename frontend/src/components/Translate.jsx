import { useState } from "react";
import CameraView from "./CameraView.jsx";
import { useSignPredictor } from "../lib/useSignPredictor.js";
import { useStableSign } from "../lib/useStableSign.js";

export default function Translate() {
  const [vocabulary, setVocabulary] = useState("alphabet");
  const { prediction, error, onHand } = useSignPredictor(vocabulary);
  const [sentence, setSentence] = useState("");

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
            <option value="digits">Numbers (0–9)</option>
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
