"""Train the number-lesson model on the pinned 2D ASL digit recordings."""
import argparse
import json
from pathlib import Path

import joblib
import numpy as np
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.neural_network import MLPClassifier

from app.features import landmarks_to_features, planar_features

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path, help="Directory containing 0.json through 9.json")
    parser.add_argument("--output", type=Path, default=ROOT / "models/asl_digits.joblib")
    args = parser.parse_args()
    train_x, train_y, test_x, test_y = [], [], [], []
    for digit in "0123456789":
        samples = json.loads((args.dataset / f"{digit}.json").read_text())
        # Deduplicate in capture order. Hold out the final fifth with a 10-frame gap.
        unique = list(dict.fromkeys(tuple(row) for row in samples))
        cutoff = int(len(unique) * 0.8)
        for subset, x, y in [(unique[:cutoff - 10], train_x, train_y),
                             (unique[cutoff:], test_x, test_y)]:
            for sample in subset:
                points = np.zeros((21, 3), dtype=np.float32)
                points[:, :2] = np.reshape(sample, (21, 2))
                for side in ("Left", "Right"):
                    x.append(planar_features(landmarks_to_features(points, side)))
                    y.append(digit)
    model = MLPClassifier(hidden_layer_sizes=(64, 32), max_iter=400, random_state=42)
    model.fit(np.asarray(train_x), train_y)
    predictions = model.predict(np.asarray(test_x))
    print(f"Source samples: {len(train_y)//2} train, {len(test_y)//2} test")
    print(classification_report(test_y, predictions, digits=4))
    print(confusion_matrix(test_y, predictions, labels=model.classes_))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"model": model, "classes": model.classes_}, args.output, compress=3)


if __name__ == "__main__":
    main()
