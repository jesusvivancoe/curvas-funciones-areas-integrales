"""Save the analysis of the leaf for the demonstration on the start page.

The page shows results of the real calculation without waiting for the server.
Run from the repository root: python backend/scripts/generate_demo.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.services.analysis import analyze  # noqa: E402

TARGET = ROOT / "frontend" / "src" / "demo.json"
KEYS = ("image", "area_px2", "mask_pixels", "edge_range_px2", "methods", "integral", "journey",
        "strip_series", "region", "slices", "contours", "latex")


def build() -> dict:
    result = analyze((ROOT / "examples" / "leaf.jpg").read_bytes())
    demo = {k: result[k] for k in KEYS}
    return {**demo, "id": "demo", "physical": None, "figure": None, "warnings": [],
            "explanations": {"math": [], "simple": []}}


if __name__ == "__main__":
    text = json.dumps(build(), separators=(",", ":"), ensure_ascii=False)
    TARGET.write_text(text + "\n", "utf-8")
    print(TARGET, TARGET.stat().st_size // 1024, "KB")
