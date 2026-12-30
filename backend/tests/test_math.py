"""Areas against geometry. The expected values come from formulas, not from the code."""

import math
import time

import numpy as np
import pytest
from scipy.integrate import quad

from app.errors import UserError
from app.explanations.explain import explain, integral_latex
from app.mathematics.area import measure, to_physical
from app.mathematics.fitting import fit_edge
from app.mathematics.region import decompose, oriented
from app.mathematics.symbolic import integrate_curve
from tests.conftest import H, W, X, Y, disc


def rotated_rectangle(angle: float) -> np.ndarray:
    c, s = math.cos(angle), math.sin(angle)
    u, v = (X - 400) * c + (Y - 300) * s, -(X - 400) * s + (Y - 300) * c
    return (abs(u) < 200) & (abs(v) < 80)


def half_plane(p, q):
    return (q[0] - p[0]) * (Y - p[1]) - (q[1] - p[1]) * (X - p[0]) >= 0


TRI = [(100, 500), (300, 120), (700, 460)]
TRI_AREA = abs(
    (TRI[1][0] - TRI[0][0]) * (TRI[2][1] - TRI[0][1])
    - (TRI[2][0] - TRI[0][0]) * (TRI[1][1] - TRI[0][1])
) / 2
theta = np.arctan2(Y - 300, X - 400)

# name: (mask, true area). For r = R + k sin(n t), the area is pi (R^2 + k^2 / 2).
SHAPES = {
    "circle": (disc(), math.pi * 200**2),
    "small_circle": (disc(r=25), math.pi * 25**2),
    "rectangle": ((X > 100) & (X < 500) & (Y > 100) & (Y < 300), 400 * 200),
    "rotated_rectangle": (rotated_rectangle(0.4), 400 * 160),
    "triangle": (
        half_plane(TRI[0], TRI[1]) & half_plane(TRI[1], TRI[2]) & half_plane(TRI[2], TRI[0]),
        TRI_AREA,
    ),
    "ellipse": (((X - 400) / 300) ** 2 + ((Y - 300) / 120) ** 2 < 1, math.pi * 300 * 120),
    "tall_ellipse": (((X - 400) / 90) ** 2 + ((Y - 300) / 260) ** 2 < 1, math.pi * 90 * 260),
    "flower": (
        np.hypot(X - 400, Y - 300) < 150 + 30 * np.sin(5 * theta), math.pi * (150**2 + 450)
    ),
    "ring": (disc() & ~disc(r=90), math.pi * (200**2 - 90**2)),
    "l_shape": (
        (X > 100) & (X < 500) & (Y > 100) & (Y < 500) & ~((X > 250) & (Y < 350)),
        400 * 400 - 250 * 250,
    ),
    "two_discs": (disc(200, 300, 90) | disc(550, 300, 140), math.pi * (90**2 + 140**2)),
    "u_shape": (
        (X > 200) & (X < 600) & (Y > 100) & (Y < 500) & ~((X > 300) & (X < 500) & (Y < 400)),
        400 * 400 - 200 * 300,
    ),
}


@pytest.fixture(scope="module", params=SHAPES, ids=str)
def case(request):
    mask, true = SHAPES[request.param]
    return request.param, true, measure(mask, strips=64)


def test_every_method_matches_geometry(case):
    name, true, m = case
    tolerance = {"pixels": 0.005, "simpson": 0.006, "green": 0.005, "strips": 0.02, "curves": 0.01}
    if name == "small_circle":  # 25 px radius: the pixel grid itself is 0.6 % off
        tolerance = dict.fromkeys(tolerance, 0.015)
    for method in m["methods"]:
        assert method["area"] == pytest.approx(true, rel=tolerance[method["id"]]), method["id"]


def test_symbolic_result_agrees_with_quadrature(case):
    for p in case[2]["integral"]["pieces"]:
        assert p["area"] == pytest.approx(p["area_quadrature"], rel=1e-6, abs=1e-3)


def test_fitted_edges_follow_the_measured_edges(case):
    assert case[2]["integral"]["mismatch_percent"] < 3.5
    assert case[2]["integral"]["coverage"] > 0.98


def test_strip_sum_converges(case):
    _, _, m = case
    errors = [abs(p["area"] - m["area_px2"]) for p in m["strip_series"]]
    assert min(errors[-2:]) <= min(errors[:2]) + 1e-9
    assert errors[-1] < 0.01 * m["area_px2"]


@pytest.mark.parametrize("name, pieces, axis", [
    ("circle", 1, "x"), ("rectangle", 1, "x"), ("triangle", 1, "x"),
    ("l_shape", 2, None), ("ring", 4, "x"), ("two_discs", 2, None), ("u_shape", 3, None),
])
def test_region_is_split_only_when_needed(name, pieces, axis):
    integral = measure(SHAPES[name][0])["integral"]
    assert len(integral["pieces"]) == pieces
    if axis:
        assert integral["axis"] == axis


def test_c_shape_open_to_the_right_uses_the_better_axis():
    """Vertical slices cross a sideways V twice, horizontal ones only once."""
    v = (abs(Y - 300) < (X - 150) * 0.6) & (abs(Y - 300) > (X - 250) * 0.6) & (X < 550)
    integral = measure(v)["integral"]
    assert integral["axis"] == "y"
    assert integral["area"] == pytest.approx(v.sum(), rel=0.01)


def test_holes_and_components():
    assert measure(SHAPES["ring"][0])["region"]["holes"] == 1
    r = measure(SHAPES["two_discs"][0])["region"]
    assert (r["holes"], r["components"]) == (0, 2)


def test_circle_is_recognised_as_an_arc():
    p = measure(disc())["integral"]["pieces"][0]
    assert p["upper"]["kind"] == p["lower"]["kind"] == "arc"
    assert p["half"] == 200


def test_coordinates_point_up():
    m = (X > 10) & (X < 60) & (Y > 500) & (Y < 580)  # near the bottom of the image
    r = measure(m)["region"]
    assert r["x"] == [10, 60]
    assert r["y"] == [20, 100]
    p = measure(m)["integral"]["pieces"][0]
    assert p["upper"]["latex"] == "100"
    assert p["lower"]["latex"] == "20"


def test_scale_factor_is_quadratic():
    a, b = measure(disc()), measure(disc(), s=3.0)
    assert b["area_px2"] == pytest.approx(9 * a["area_px2"])
    assert b["integral"]["area"] == pytest.approx(9 * a["integral"]["area"], rel=1e-3)


def test_forced_polynomial_degree_is_used_and_a_bad_fit_is_visible():
    good, bad = measure(disc()), measure(disc(), degree=2)
    p = bad["integral"]["pieces"][0]
    assert (p["upper"]["kind"], p["upper"]["degree"]) == ("poly", 2)
    # The total stays close because least squares cancels errors. The mismatch does not.
    assert abs(bad["integral"]["area"] / bad["area_px2"] - 1) < 0.01
    assert bad["integral"]["mismatch_percent"] > 5 * good["integral"]["mismatch_percent"]


def test_decomposition_partitions_the_region():
    rng = np.random.default_rng(1)
    for _ in range(5):
        m = np.zeros((H, W), bool)
        for _ in range(6):
            m |= disc(rng.integers(150, 650), rng.integers(150, 450), rng.integers(30, 120))
        for axis in "xy":
            assert sum(c.area for c in decompose(oriented(m, axis))) == pytest.approx(
                m.sum(), rel=0.01
            )


@pytest.mark.parametrize("f", [
    lambda u: 50 + 20 * u - 30 * u**2 + 12 * u**3,
    lambda u: 80 + 70 * np.sqrt(1 - u * u),
    lambda u: np.where(u < 0.3, 100 + 50 * u, 130 - 50 * u),
])
def test_exact_integral_of_a_fitted_curve(f):
    u = np.linspace(-0.995, 0.995, 200)
    curve = fit_edge(u, f(u), 200)
    assert curve.rmse < 1
    numeric = quad(lambda z: float(curve(z)), -1, 1, points=curve.knots[1:-1].tolist() or None)[0]
    assert float(integrate_curve(curve)) == pytest.approx(numeric, abs=1e-4)


def test_tiny_selection_is_rejected():
    m = np.zeros((H, W), bool)
    m[5:8, 5:8] = True
    with pytest.raises(UserError) as e:
        measure(m)
    assert e.value.code == "selection_too_small"


@pytest.mark.parametrize("keep", [0.65, 0.5, 0.1])
def test_grainy_selection_is_measured_quickly_and_flagged(keep):
    rng = np.random.default_rng(0)
    m = disc() & (rng.random((H, W)) < keep)
    start = time.perf_counter()
    r = measure(m)
    assert time.perf_counter() - start < 10  # a hostile mask must not tie up a worker
    assert r["area_px2"] == m.sum()
    assert r["integral"]["smoothed"] is True
    assert r["integral"]["mismatch_percent"] > 10
    assert math.isfinite(r["integral"]["area"])


def test_ordinary_shapes_are_not_smoothed():
    assert not any(measure(mask)["integral"]["smoothed"] for mask, _ in SHAPES.values())


def test_physical_units():
    """A disc of diameter 400 px next to a 100 px = 2 cm reference has radius 4 cm."""
    m = measure(disc())
    p = to_physical(m["area_px2"], m["integral"]["area"], m["edge_range_px2"], 100, 2, "cm", 1)
    assert p["area"] == pytest.approx(math.pi * 16, rel=0.002)
    assert p["low"] < math.pi * 16 < p["high"]
    mm = to_physical(m["area_px2"], m["integral"]["area"], m["edge_range_px2"], 100, 20, "mm", 1)
    assert mm["area_cm2"] == pytest.approx(p["area_cm2"])


@pytest.mark.parametrize("name", SHAPES)
def test_explanations_quote_the_calculation(name):
    m = measure(SHAPES[name][0], strips=30)
    latex = integral_latex(m["integral"])
    e = explain(m, W, H, latex, None)
    strips = next(x for x in m["methods"] if x["id"] == "strips")
    for mode in ("math", "simple"):
        text = " ".join(s["text"] for s in e[mode])
        for area in (m["area_px2"], strips["area"], m["integral"]["area"]):
            assert f"{area:,.0f}".replace(",", r"\,") in text
        assert "nan" not in text
        assert all(s["text"].count("$") % 2 == 0 for s in e[mode])
    assert len(latex["pieces"]) == len(m["integral"]["pieces"])
    for t in [latex["general"], *(v for p in latex["pieces"] for v in p.values())]:
        assert t.count("{") == t.count("}")


def test_long_formulas_are_broken_into_lines():
    m = measure(disc(), degree=10)
    p = integral_latex(m["integral"])["pieces"][0]
    for t in (p["upper"], p["evaluation"]):
        assert r"\\ &" in t
        assert t.count(r"\begin{aligned}") == t.count(r"\end{aligned}") == 1
        assert max(line.count("u^") for line in t.split(r"\\")) <= 5
    short = integral_latex(measure(disc())["integral"])["pieces"][0]
    assert "aligned" not in short["upper"]
