import pytest
from fastapi import FastAPI, Request
from fastapi.testclient import TestClient

from app.api import limits


def build(**mw):
    app = FastAPI()

    @app.post("/x")
    async def x(request: Request):
        return {"n": len(await request.body())}

    @app.get("/x")
    def g():
        return {}

    if "size" in mw:
        app.add_middleware(limits.BodyLimit, max_bytes=mw["size"])
    if "rate" in mw:
        app.add_middleware(limits.RateLimit, per_minute=mw["rate"])
    return TestClient(app)


def test_body_limit_with_length():
    c = build(size=100)
    assert c.post("/x", content=b"a" * 100).json() == {"n": 100}
    assert c.post("/x", content=b"a" * 101).status_code == 413


def test_body_limit_without_length():
    c = build(size=100)
    r = c.post("/x", content=(b"a" * 40 for _ in range(5)))
    assert r.status_code == 413
    assert r.json()["error"]["code"] == "file_too_large"


def test_rate_limit_only_counts_posts():
    c = build(rate=2)
    assert [c.post("/x").status_code for _ in range(3)] == [200, 200, 429]
    r = c.post("/x")
    assert 1 <= int(r.headers["retry-after"]) <= 61
    assert c.get("/x").status_code == 200


@pytest.mark.parametrize("trusted, header, expected", [
    (0, "1.1.1.1", "9.9.9.9"),  # ignored by default: clients can forge it
    (1, "6.6.6.6, 1.1.1.1", "1.1.1.1"),
    (2, "6.6.6.6, 1.1.1.1, 2.2.2.2", "1.1.1.1"),
])
def test_client_address(monkeypatch, trusted, header, expected):
    monkeypatch.setattr(limits, "settings", type("S", (), {"trusted_proxies": trusted}))
    scope = {"headers": [(b"x-forwarded-for", header.encode())], "client": ("9.9.9.9", 1)}
    assert limits.RateLimit.client(scope) == expected
