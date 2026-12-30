import os

os.environ.setdefault("RATE_LIMIT_PER_MINUTE", "0")  # tested on its own in test_limits.py

import io

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app

W, H = 800, 600
Y, X = np.mgrid[0:H, 0:W] + 0.5  # y down, pixel centres


def png(arr: np.ndarray, fmt: str = "PNG", **kw) -> bytes:
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, fmt, **kw)
    return buf.getvalue()


def paint(mask: np.ndarray, fg=(30, 90, 160), bg=(255, 255, 255)) -> np.ndarray:
    img = np.empty((*mask.shape, 3), np.uint8)
    img[:] = bg
    img[mask] = fg
    return img


def disc(cx=400, cy=300, r=200) -> np.ndarray:
    return (X - cx) ** 2 + (Y - cy) ** 2 < r * r


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c
