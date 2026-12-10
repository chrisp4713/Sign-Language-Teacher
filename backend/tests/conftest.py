import os

# Must be set before the app is imported so tests never touch a real database file.
os.environ["DATABASE_URL"] = "sqlite:///:memory:"

import pytest
from fastapi.testclient import TestClient

from app.db import Base, engine
from app.main import app


@pytest.fixture()
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with TestClient(app) as c:  # entering the context runs the lifespan: seed lessons
        yield c


@pytest.fixture()
def user(client):
    return client.post("/users", json={"username": "Chris"}).json()
