"""Bundled demo images. Names come from an index, never from the request path."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

from app.config import settings


def examples_dir() -> Path:
    if settings.examples_dir:
        return Path(settings.examples_dir)
    return Path(__file__).resolve().parents[3] / "examples"


@lru_cache
def list_examples() -> list[dict]:
    index = examples_dir() / "index.json"
    return json.loads(index.read_text("utf-8")) if index.is_file() else []


def example_path(example_id: str) -> Path | None:
    for e in list_examples():
        if e["id"] == example_id:
            return examples_dir() / e["file"]
    return None
