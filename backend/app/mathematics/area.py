"""Area of a mask by several methods, in original-image pixels squared."""

from __future__ import annotations

import cv2
import numpy as np
from scipy.integrate import quad, simpson

from app.errors import UserError
from app.mathematics import symbolic
from app.mathematics.fitting import Curve, fit_edge
from app.mathematics.journey import analytic, classic
from app.mathematics.region import (
    Cell,
    boundary,
    decompose,
    oriented,
    signed_area,
    slice_lengths,
    slice_runs,
    smooth_for_curves,
)

MAX_PIECES = 12
MAX_DRAWN_CONTOURS = 400
STRIP_SERIES = (4, 8, 16, 32, 64, 128, 256)
CM_PER_UNIT = {"mm": 0.1, "cm": 1.0, "m": 100.0, "in": 2.54}


def strip_sum(h: np.ndarray, a: int, b: int, n: int) -> float:
    """Midpoint Riemann sum of h over [a, b] with n strips of equal width."""
    width = (b - a) / n
    mid = a + (np.arange(n) + 0.5) * width
    return float(width * h[np.floor(mid).astype(int)].sum())


def simpson_area(h: np.ndarray, a: int, b: int) -> tuple[float, int]:
    """Composite Simpson rule on h(x), read linearly between pixel centres."""
    nodes = max(3, (b - a) | 1)
    x = np.linspace(a, b, nodes)
    y = np.interp(x, np.arange(a, b) + 0.5, h[a:b])
    return float(simpson(y, x=x)), nodes


def _choose_cells(mask: np.ndarray) -> tuple[str, list[Cell]]:
    """Integrate along x if one pair of curves is enough, else along y, else
    along whichever direction needs fewer significant pieces."""
    total = float(mask.sum())
    options = []
    for axis in ("x", "y"):
        smallest = 0.003 * total
        cells = [c for c in decompose(oriented(mask, axis), smallest) if c.area >= smallest]
        if not cells:  # only specks: keep the largest ones, coverage will tell
            cells = decompose(oriented(mask, axis))
        cells.sort(key=lambda c: -c.area)
        cells = cells[:MAX_PIECES]
        lost = 1 - sum(c.area for c in cells) / total
        options.append((len(cells) + 40 * max(0.0, lost - 0.02), axis, cells))
    x, y = options
    _, axis, cells = y if y[0] < x[0] else x
    return axis, sorted(cells, key=lambda c: (c.t0, float(c.lo.mean())))


def _fit_piece(cell: Cell, s: float, degree: int | None, full_height: float) -> dict:
    a, b = cell.t0 * s, cell.t1 * s
    mid, half = (a + b) / 2, (b - a) / 2
    u = ((np.arange(cell.t0, cell.t1) + 0.5) * s - mid) / half
    hi: Curve = fit_edge(u, cell.hi * s, full_height * s, degree)
    lo: Curve = fit_edge(u, cell.lo * s, full_height * s, degree)
    exact = symbolic.integrate_curve(hi) - symbolic.integrate_curve(lo)
    value = float(exact) * half
    # Independent check of the symbolic result with adaptive quadrature.
    breaks = sorted({*hi.knots[1:-1].tolist(), *lo.knots[1:-1].tolist()})
    check = half * quad(lambda z: float(hi(z) - lo(z)), -1, 1, points=breaks or None,
                        limit=200)[0]
    mismatch = s * float(np.abs(hi(u) - cell.hi * s).sum() + np.abs(lo(u) - cell.lo * s).sum())
    grid = np.linspace(-1, 1, 161)
    return {
        "a": a,
        "b": b,
        "mid": mid,
        "half": half,
        "upper": _curve_payload(hi),
        "lower": _curve_payload(lo),
        "antiderivative_latex": symbolic.height_antiderivative_latex(hi, lo),
        "area": value,
        "area_quadrature": check,
        "measured_area": cell.area * s * s,
        "mismatch_area": mismatch,
        "samples": {
            "t": np.round(mid + half * grid, 2).tolist(),
            "upper": np.round(hi(grid), 2).tolist(),
            "lower": np.round(lo(grid), 2).tolist(),
        },
    }


def _curve_payload(c: Curve) -> dict:
    return {
        "kind": c.kind,
        "degree": c.degree,
        "segments": len(c.coef) if c.kind == "lines" else 1,
        "latex": symbolic.curve_latex(c),
        "rmse": c.rmse,
        "max_error": c.max_error,
    }


def measure(
    mask: np.ndarray, s: float = 1.0, strips: int = 24, degree: int | None = None
) -> dict:
    """Run every method on a boolean mask. `s` = original pixels per mask pixel."""
    n_pixels = int(mask.sum())
    if n_pixels < 25:
        raise UserError(
            "selection_too_small", "La selección es demasiado pequeña para medirla.", 422
        )
    s2 = s * s
    h_img = mask.shape[0]

    b = oriented(mask, "x")
    h = slice_lengths(b)
    cols = np.nonzero(h)[0]
    a0, b0 = int(cols[0]), int(cols[-1]) + 1
    strips = int(min(strips, b0 - a0))

    simpson_value, nodes = simpson_area(h, a0, b0)
    curves = boundary(mask)
    signed = np.array([signed_area(c) for c in curves])
    green = abs(float(signed.sum()))
    outer_sign = np.sign(signed[np.argmax(np.abs(signed))])
    holes = int((signed * outer_sign < 0).sum())

    shape = smooth_for_curves(mask)
    smoothed = float((shape ^ mask).sum())
    axis, cells = _choose_cells(shape)
    ob = oriented(shape, axis)
    v = np.nonzero(ob.any(axis=1))[0]
    pieces = [_fit_piece(c, s, degree, float(v[-1] - v[0] + 1)) for c in cells]
    fitted = sum(p["area"] for p in pieces)
    coverage = min(1.0, sum(c.area for c in cells) / float(shape.sum()))

    m8 = mask.astype(np.uint8)
    cross = cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))
    inner = int(cv2.erode(m8, cross, borderType=cv2.BORDER_CONSTANT, borderValue=0).sum())
    outer = int(cv2.dilate(m8, cross).sum())

    reference = n_pixels * s2
    methods = [
        {"id": "pixels", "area": reference, "detail": {"count": n_pixels}},
        {"id": "strips", "area": strip_sum(h, a0, b0, strips) * s2, "detail": {"n": strips}},
        {"id": "simpson", "area": simpson_value * s2, "detail": {"nodes": nodes}},
        {"id": "green", "area": green * s2, "detail": {"points": sum(len(c) for c in curves)}},
        {"id": "curves", "area": fitted, "detail": {"pieces": len(pieces)}},
    ]
    for m in methods:
        m["difference_percent"] = 100 * (m["area"] - reference) / reference

    runs = slice_runs(b)[a0:b0]
    rows = np.nonzero(mask.any(axis=1))[0]
    return {
        "area_px2": reference,
        "mask_pixels": n_pixels,
        "edge_range_px2": [inner * s2, outer * s2],
        "methods": methods,
        "integral": {
            "axis": axis,
            "kind": "single" if len(pieces) == 1 else "pieces",
            "area": fitted,
            "pieces": pieces,
            "coverage": coverage,
            "mismatch_percent": 100
            * (sum(p["mismatch_area"] for p in pieces) + smoothed * s2) / reference,
            "smoothed": smoothed > 0,
            "degree": degree,
        },
        "journey": {"classic": classic(mask, curves, s), "analytic": analytic(curves, s)},
        "strip_series": [
            {"n": n, "area": strip_sum(h, a0, b0, n) * s2}
            for n in STRIP_SERIES if n <= b0 - a0
        ],
        "region": {
            "x": [a0 * s, b0 * s],
            "y": [(h_img - 1 - int(rows[-1])) * s, (h_img - int(rows[0])) * s],
            "holes": holes,
            "components": len(curves) - holes,
            "widest_slice": float(h.max()) * s,
        },
        "slices": {
            "x0": a0 * s,
            "dx": s,
            "runs": [
                [[round(float(p) * s, 3), round(float(q) * s, 3)] for p, q in r] for r in runs
            ],
        },
        "contours": [
            np.round(_simplify(curves[i]) * s, 1).tolist()
            for i in np.argsort(-np.abs(signed))[:MAX_DRAWN_CONTOURS]
        ],
    }


def _simplify(c: np.ndarray) -> np.ndarray:
    """Fewer points for drawing only. Areas use the full curve."""
    p = cv2.approxPolyDP(c.astype(np.float32).reshape(-1, 1, 2), 0.4, True).reshape(-1, 2)
    return np.vstack([p, p[:1]]).astype(float)


def to_physical(
    area_px2: float,
    fitted_px2: float,
    edge_range: list[float],
    reference_px: float,
    length: float,
    unit: str,
    s: float,
) -> dict:
    """Convert with a reference of known length. Error bounds are worst case:
    edge off by one working pixel and each end of the reference off by 1.5."""
    per_px = length / reference_px
    slack = 3.0 * s
    low = length / (reference_px + slack)
    high = length / max(reference_px - slack, 0.5 * reference_px)
    return {
        "unit": unit,
        "area": area_px2 * per_px**2,
        "integral_area": fitted_px2 * per_px**2,
        "low": edge_range[0] * low**2,
        "high": edge_range[1] * high**2,
        "area_cm2": area_px2 * (per_px * CM_PER_UNIT[unit]) ** 2,
        "pixels_per_unit": 1 / per_px,
        "reference_px": reference_px,
        "reference_length": length,
    }
