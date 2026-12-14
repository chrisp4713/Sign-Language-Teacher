import numpy as np
import pytest

from app.features import landmarks_to_features, planar_features


def test_digit_projection_ignores_depth():
    points = np.random.default_rng(42).random((21, 3))
    before = planar_features(landmarks_to_features(points, "Left"))
    points[:, 2] *= 5
    after = planar_features(landmarks_to_features(points, "Left"))
    np.testing.assert_allclose(before, after, atol=1e-6)


@pytest.mark.parametrize("query,field,expected", [
    ("", "classes", "ABCDEFGHIKLMNOPQRSTUVWXY"),
    ("?vocabulary=digits", "digit_classes", "0123456789"),
])
def test_bundled_model_contract(client, query, field, expected):
    assert client.get("/health").json()[field] == list(expected)
    payload = {"landmarks": np.random.default_rng(42).random((21, 3)).tolist()}
    response = client.post("/predict" + query, json=payload)
    assert response.status_code == 200
    result = response.json()
    assert len(result["top"]) == 3
    assert result["top"][0] == {"label": result["label"], "confidence": result["confidence"]}
    assert all(item["label"] in list(expected) for item in result["top"])
