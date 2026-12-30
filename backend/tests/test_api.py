import json
import math

import numpy as np
import pytest

from app.vision.images import encode_mask
from tests.conftest import disc, paint, png

IMG = png(paint(disc()))


def post(client, path="/api/analyze", data=IMG, name="x.png", files=None, **form):
    return client.post(path, files={"image": (name, data), **(files or {})}, data=form)


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_openapi_documents_every_endpoint(client):
    assert client.get("/api/docs").status_code == 200
    paths = client.get("/api/openapi.json").json()["paths"]
    assert {"/api/analyze", "/api/segment", "/api/health", "/api/examples"} <= set(paths)


def test_examples_and_their_images(client):
    items = client.get("/api/examples").json()
    assert len(items) >= 5
    for e in items:
        r = client.get(e["url"])
        assert r.status_code == 200
        assert r.headers["content-type"] == "image/jpeg"


@pytest.mark.parametrize("bad", ["nope", "..%2F..%2Fbackend%2Fapp%2Fmain.py", "index.json"])
def test_example_ids_cannot_escape_the_folder(client, bad):
    assert client.get(f"/api/examples/{bad}/image").status_code == 404


def test_analyze_circle(client):
    r = post(client)
    assert r.status_code == 200
    d = r.json()
    assert d["area_px2"] == pytest.approx(math.pi * 200**2, rel=0.01)
    assert d["integral"]["area"] == pytest.approx(math.pi * 200**2, rel=0.01)
    assert d["selection_verified"] is False
    codes = [w["code"] for w in d["warnings"]]
    assert "unverified_selection" in codes and "no_scale" in codes
    assert d["physical"] is None
    assert d["mask"].startswith("data:image/png;base64,")
    assert d["explanations"]["math"] and d["explanations"]["simple"]
    assert r.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("fmt", ["PNG", "JPEG", "WEBP"])
def test_accepted_formats_with_a_misleading_name(client, fmt):
    r = post(client, data=png(paint(disc()), fmt), name="../../etc/passwd.exe")
    assert r.status_code == 200
    assert r.json()["image"]["format"] == fmt


def test_two_step_flow_with_a_corrected_mask(client):
    seg = post(client, "/api/segment").json()
    assert (seg["width"], seg["height"]) == (800, 600)
    corrected = disc() & ~disc(r=100)
    r = post(client, files={"mask": ("m.png", encode_mask(corrected))})
    d = r.json()
    assert d["mask_pixels"] == corrected.sum()
    assert d["selection_verified"] is True
    assert "unverified_selection" not in [w["code"] for w in d["warnings"]]
    assert d["region"]["holes"] == 1


def test_scale(client):
    scale = {"x0": 0.1, "y0": 0.5, "x1": 0.6, "y1": 0.5, "length": 10, "unit": "cm"}
    d = post(client, scale=json.dumps(scale)).json()  # 400 px = 10 cm, so r = 5 cm
    assert d["physical"]["area"] == pytest.approx(math.pi * 25, rel=0.01)
    assert d["physical"]["low"] < d["physical"]["area"] < d["physical"]["high"]
    assert "no_scale" not in [w["code"] for w in d["warnings"]]


def test_figure_is_a_png(client):
    assert post(client).json()["figure"] is None
    assert post(client, figure="true").json()["figure"].startswith("data:image/png;base64,iVBOR")


@pytest.mark.parametrize("form", [
    {"rect": "[1,2"}, {"rect": "[0,0,5,5]"}, {"polygon": "[[0,0],[1,1]]"}, {"scale": "{}"},
    {"scale": '{"x0":0,"y0":0,"x1":1,"y1":0,"length":-1,"unit":"cm"}'},
    {"scale": '{"x0":0,"y0":0,"x1":1,"y1":0,"length":NaN,"unit":"cm"}'},
    {"scale": '{"x0":0,"y0":0,"x1":1,"y1":0,"length":1,"unit":"parsec"}'},
    {"strips": "0"}, {"strips": "abc"}, {"degree": "99"}, {"rect": "[" * 100000},
])
def test_bad_parameters(client, form):
    r = post(client, **form)
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "bad_parameter"


@pytest.mark.parametrize("data, status, code", [
    (b"hello", 415, "unsupported_format"),
    (b"", 400, "empty_file"),
    (b"\xff" * (10 * 1024 * 1024 + 1), 413, "file_too_large"),
])
def test_bad_files(client, data, status, code):
    r = post(client, data=data)
    assert (r.status_code, r.json()["error"]["code"]) == (status, code)


def test_empty_mask(client):
    r = post(client, files={"mask": ("m.png", encode_mask(disc() & False))})
    assert (r.status_code, r.json()["error"]["code"]) == (422, "empty_selection")


def test_missing_image(client):
    r = client.post("/api/analyze")
    assert r.status_code == 422
    assert "image" in r.json()["error"]["message"]


def test_wrong_method(client):
    assert client.get("/api/analyze").status_code == 405


def test_unexpected_errors_do_not_leak(monkeypatch, caplog):
    from fastapi.testclient import TestClient

    from app.api import routes
    from app.main import app

    def boom(*_a, **_k):
        raise RuntimeError("secret-content")

    monkeypatch.setattr(routes.analysis, "analyze", boom)
    with TestClient(app, raise_server_exceptions=False) as c:
        r = post(c)
    assert r.status_code == 500
    assert "secret" not in r.text
    assert "secret-content" not in " ".join(
        x.getMessage() for x in caplog.records if x.name == "curvas-funciones-areas-integrales")


def test_cors(client):
    ok = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    assert ok.headers["access-control-allow-origin"] == "http://localhost:5173"
    other = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in other.headers


@pytest.mark.parametrize("keep", [0.0003, 0.02, 0.5])
def test_specks_still_get_a_complete_answer(client, keep):
    m = disc() & (np.random.default_rng(3).random((600, 800)) < keep)
    d = post(client, files={"mask": ("m.png", encode_mask(m))}).json()
    assert d["mask_pixels"] == m.sum()
    assert d["integral"]["pieces"]
    assert {"partial_coverage", "smoothed"} & {w["code"] for w in d["warnings"]}
