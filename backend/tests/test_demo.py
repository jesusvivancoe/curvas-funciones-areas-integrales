import json

import pytest

from scripts.generate_demo import TARGET, build


def test_the_demo_on_the_start_page_is_the_current_calculation():
    """If this fails after changing the maths, run scripts/generate_demo.py."""
    saved, now = json.loads(TARGET.read_text("utf-8")), build()
    assert saved["area_px2"] == pytest.approx(now["area_px2"], rel=1e-3)
    assert saved["integral"]["area"] == pytest.approx(now["integral"]["area"], rel=1e-3)
    for level in ("classic", "analytic"):
        assert saved["journey"][level]["area"] == pytest.approx(
            now["journey"][level]["area"], rel=5e-3)
