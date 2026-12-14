"""Rebuild the bundled static alphabet model from a pinned landmark export."""
import argparse
import hashlib
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier

from app.features import N_FEATURES, landmarks_to_features

ROOT = Path(__file__).resolve().parents[1]
SOURCE_SHA256 = "5041542e0dde814dd3a3e1aed34558e80526f667a331a5cbe2700c91a3c5a2a1"
WEBCAM_SHA256 = "58d87c8e124960ba3d62b6d132bcb493d19ac8a658a923738f44bca1767c0d44"
LETTERS = set("ABCDEFGHIKLMNOPQRSTUVWXY")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("webcam_csv", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "models/asl_letters.joblib")
    args = parser.parse_args()
    if hashlib.sha256(args.csv.read_bytes()).hexdigest() != SOURCE_SHA256:
        parser.error("Expected the pinned landmark CSV listed in docs/datasets.md")
    rows = pd.read_csv(args.csv)
    rows = rows[rows.label.isin(LETTERS)].drop_duplicates()
    coords = rows[[f"feature_{i}" for i in range(N_FEATURES)]].to_numpy()
    labels = rows.label.to_numpy()
    train, test = train_test_split(np.arange(len(labels)), stratify=labels,
                                   test_size=0.2, random_state=42)
    if hashlib.sha256(args.webcam_csv.read_bytes()).hexdigest() != WEBCAM_SHA256:
        parser.error("Expected the pinned webcam CSV listed in docs/datasets.md")
    webcam = pd.read_csv(args.webcam_csv, header=None).drop_duplicates()
    webcam = webcam[webcam[N_FEATURES].isin(LETTERS)]
    # Keep a contiguous tail per label for testing. Leave a gap at the boundary
    # and thin the training frames to limit the weight of nearly identical poses.
    webcam_train, webcam_test = [], []
    for _, group in webcam.groupby(N_FEATURES):
        cutoff = int(len(group) * 0.8)
        webcam_train.append(group.iloc[:cutoff - 30:4])
        webcam_test.append(group.iloc[cutoff:])
    train_rows = pd.concat(webcam_train)
    test_rows = pd.concat(webcam_test)

    def orientations(points):
        # Both sources omit handedness. Augment only after splitting.
        return np.stack([landmarks_to_features(row, side) for row in points
                         for side in ("Right", "Left")])

    model = MLPClassifier(hidden_layer_sizes=(96, 64), max_iter=450,
                          random_state=42, tol=0.0001)
    x_train = np.concatenate([coords[train], train_rows.iloc[:, :N_FEATURES]])
    y_train = np.concatenate([labels[train], train_rows[N_FEATURES]])
    model.fit(orientations(x_train), np.repeat(y_train, 2))
    print(f"Training source rows: {len(train)} alphabet, {len(train_rows)} webcam")
    for name, points, targets in [
        ("alphabet", coords[test], labels[test]),
        ("webcam", test_rows.iloc[:, :N_FEATURES].to_numpy(), test_rows[N_FEATURES]),
    ]:
        expected = np.repeat(np.asarray(targets), 2)
        predicted = model.predict(orientations(points))
        print(f"{name}: {len(points)} source rows; accuracy {accuracy_score(expected, predicted):.4f}")
        print(classification_report(expected, predicted, digits=3))
        counts = confusion_matrix(expected, predicted, labels=model.classes_)
        np.fill_diagonal(counts, 0)
        for index in np.argsort(counts, axis=None)[::-1][:5]:
            i, j = np.unravel_index(index, counts.shape)
            print(f"{model.classes_[i]} predicted as {model.classes_[j]}: {counts[i, j]}")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"model": model, "classes": model.classes_}, args.output, compress=3)


if __name__ == "__main__":
    main()
