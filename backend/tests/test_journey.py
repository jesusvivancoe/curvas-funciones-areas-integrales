import math

import numpy as np
import pytest

from app.mathematics.area import measure
from tests.conftest import X, Y, disc
from tests.test_math import SHAPES, TRI_AREA, rotated_rectangle


@pytest.mark.parametrize("mask, shape, area", [
    (disc(), "circle", math.pi * 200**2),
    (((X - 400) / 300) ** 2 + ((Y - 300) / 120) ** 2 < 1, "ellipse", math.pi * 300 * 120),
    ((X > 100) & (X < 500) & (Y > 100) & (Y < 300), "rectangle", 80_000),
    (rotated_rectangle(0.4), "rectangle", 64_000),
    (SHAPES["triangle"][0], "triangle", TRI_AREA),
])
def test_classic_formulas_are_right_for_their_own_figure(mask, shape, area):
    c = measure(mask)["journey"]["classic"]
    assert c["shape"] == shape
    assert c["area"] == pytest.approx(area, rel=0.015)
    assert c["overlap_percent"] > 97


def test_classic_formula_fails_honestly_on_an_irregular_shape():
    m = measure(SHAPES["u_shape"][0])
    c = m["journey"]["classic"]
    assert abs(c["area"] / m["area_px2"] - 1) > 0.1
    assert c["overlap_percent"] < 90


@pytest.mark.parametrize("name", SHAPES)
def test_analytic_polygon(name):
    mask, true = SHAPES[name]
    a = measure(mask)["journey"]["analytic"]
    assert a["area"] == pytest.approx(true, rel=0.08)
    assert all(4 <= len(p) <= 17 and p[0] == p[-1] for p in a["polygons"])


def test_analytic_polygon_follows_straight_edges():
    assert measure(SHAPES["l_shape"][0])["journey"]["analytic"]["area"] == pytest.approx(
        97_500, rel=0.005)  # marching squares trims the corners


def test_journey_scales_with_the_photo():
    a, b = (measure(disc(), s=s)["journey"] for s in (1.0, 2.0))
    assert b["classic"]["area"] == pytest.approx(4 * a["classic"]["area"], rel=0.005)
    assert b["analytic"]["area"] == pytest.approx(4 * a["analytic"]["area"], rel=0.005)


def test_noise_has_a_journey_too():
    m = disc() & (np.random.default_rng(0).random(X.shape) < 0.4)
    assert math.isfinite(measure(m)["journey"]["analytic"]["area"])
