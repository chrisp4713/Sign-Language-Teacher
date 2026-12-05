import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { predictSign } from "./api.js";

const MIN_INTERVAL_MS = 100; // ~10 predictions per second is plenty

/** Throttled calls to /predict. Feed it every frame via `onHand` (null = no hand). */
export function useSignPredictor(vocabulary = "alphabet") {
  const [prediction, setPrediction] = useState(null);
  const [error, setError] = useState(null);
  const busy = useRef(false);
  const lastCall = useRef(0);

  const generation = useRef(0);
  useLayoutEffect(() => {
    setPrediction(null);
    setError(null);
    return () => { generation.current += 1; };
  }, [vocabulary]);

  const onHand = useCallback(async (hand) => {
    if (!hand) {
      generation.current += 1;
      setPrediction(null);
      return;
    }
    const now = performance.now();
    if (busy.current || now - lastCall.current < MIN_INTERVAL_MS) return;
    busy.current = true;
    lastCall.current = now;
    const requestGeneration = generation.current;
    try {
      const result = await predictSign(hand, vocabulary);
      if (requestGeneration !== generation.current) return;
      setPrediction(result);
      setError(null);
    } catch (e) {
      if (requestGeneration === generation.current) setError(e.message);
    } finally {
      busy.current = false;
    }
  }, [vocabulary]);

  return { prediction, error, onHand };
}
