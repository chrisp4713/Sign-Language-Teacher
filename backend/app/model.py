import os
from functools import lru_cache
from pathlib import Path

import joblib
import numpy as np

from .features import planar_features

ROOT = Path(__file__).resolve().parent.parent
MODEL_PATH = Path(os.getenv("MODEL_PATH", ROOT / "models" / "asl_letters.joblib"))

DIGIT_MODEL_PATH = Path(os.getenv("DIGIT_MODEL_PATH", ROOT / "models" / "asl_digits.joblib"))


@lru_cache(maxsize=2)
def _load(path: Path):
    return joblib.load(path)


def load_bundle(vocabulary: str = "alphabet"):
    path = DIGIT_MODEL_PATH if vocabulary == "digits" else MODEL_PATH
    return _load(path) if path.is_file() else None


def predict(features: np.ndarray, top_k: int = 3, vocabulary: str = "alphabet"):
    bundle = load_bundle(vocabulary)
    if vocabulary == "digits":
        features = planar_features(features)
    if bundle is None:
        return None
    probs = bundle["model"].predict_proba(features.reshape(1, -1))[0]
    classes = bundle["classes"]
    order = np.argsort(probs)[::-1][:top_k]
    top = [{"label": str(classes[i]), "confidence": float(probs[i])} for i in order]
    return {"label": top[0]["label"], "confidence": top[0]["confidence"], "top": top}
