"""Fit simple formulas to a measured edge.

An edge is sampled once per slice and fitted in the normalised variable
u = (t - m) / L, with u in [-1, 1]. Three families are tried:

* poly : c0 + c1 u + ... + cd u^d
* arc  : c0 + c1 u + c2 sqrt(1 - u^2)   (circles and ellipses)
* lines: continuous straight segments   (polygons)

The simplest candidate whose RMS error is within the tolerance wins. These are
descriptions of the measured edge. They are never the exact outline.

All coefficients are rounded to 0.01 px *before* anything is computed with them,
so the formula on screen is the formula that was integrated.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

MAX_DEGREE = 10
DECIMALS = 2


@dataclass
class Curve:
    kind: str  # "poly" | "arc" | "lines"
    coef: np.ndarray  # poly: c0..cd; arc: c0, c1, c2; lines: rows [a, b] for a + b u
    knots: np.ndarray  # lines only: segment limits from -1 to 1
    rmse: float = 0.0
    max_error: float = 0.0

    @property
    def degree(self) -> int:
        return len(self.coef) - 1 if self.kind == "poly" else 0

    @property
    def parameters(self) -> int:
        if self.kind == "lines":
            return 2 * len(self.coef)  # values at the knots plus inner knots
        return len(self.coef)

    def __call__(self, u: np.ndarray) -> np.ndarray:
        u = np.asarray(u, float)
        if self.kind == "poly":
            return np.polynomial.polynomial.polyval(u, self.coef)
        if self.kind == "arc":
            c = self.coef
            return c[0] + c[1] * u + c[2] * np.sqrt(np.clip(1 - u * u, 0, None))
        i = np.clip(np.searchsorted(self.knots, u, side="right") - 1, 0, len(self.coef) - 1)
        return self.coef[i, 0] + self.coef[i, 1] * u


def _finish(curve: Curve, u: np.ndarray, y: np.ndarray) -> Curve:
    r = curve(u) - y
    curve.rmse = float(np.sqrt(np.mean(r * r)))
    curve.max_error = float(np.abs(r).max())
    return curve


def fit_poly(u: np.ndarray, y: np.ndarray, degree: int) -> Curve:
    degree = min(degree, len(u) - 1)
    c, *_ = np.linalg.lstsq(np.vander(u, degree + 1, increasing=True), y, rcond=None)
    return _finish(Curve("poly", np.round(c, DECIMALS), np.array([-1.0, 1.0])), u, y)


def fit_arc(u: np.ndarray, y: np.ndarray) -> Curve:
    m = np.stack([np.ones_like(u), u, np.sqrt(np.clip(1 - u * u, 0, None))], axis=1)
    c, *_ = np.linalg.lstsq(m, y, rcond=None)
    return _finish(Curve("arc", np.round(c, DECIMALS), np.array([-1.0, 1.0])), u, y)


def _hat_fit(u: np.ndarray, y: np.ndarray, knots: np.ndarray) -> tuple[np.ndarray, float]:
    basis = np.stack([np.interp(u, knots, e) for e in np.eye(len(knots))], axis=1)
    v, *_ = np.linalg.lstsq(basis, y, rcond=None)
    r = basis @ v - y
    return v, float(r @ r)


def _refine(u: np.ndarray, y: np.ndarray, knots: np.ndarray) -> np.ndarray:
    """Move the inner knots one at a time while that lowers the error."""
    best = _hat_fit(u, y, knots)[1]
    step, tiny = 0.1, 2.0 / len(u)
    while step > tiny / 4:
        moved = False
        for i in range(1, len(knots) - 1):
            for s in (-step, step):
                k = knots.copy()
                k[i] += s
                if k[i] - k[i - 1] < 2 * tiny or k[i + 1] - k[i] < 2 * tiny:
                    continue
                e = _hat_fit(u, y, k)[1]
                if e < best * (1 - 1e-6):
                    knots, best, moved = k, e, True
        if not moved:
            step /= 2
    return knots


def fit_lines(u: np.ndarray, y: np.ndarray, max_segments: int, tol: float) -> list[Curve]:
    out: list[Curve] = []
    knots = np.array([-1.0, 1.0])
    for _ in range(2, max_segments + 1):
        v, _ = _hat_fit(u, y, knots)
        err = np.abs(np.interp(u, knots, v) - y)
        if out:
            err[np.min(np.abs(u[:, None] - knots[None]), axis=1) < 6 / len(u)] = 0
        else:  # first knot: farthest point from the chord finds a corner best
            err = np.abs(np.interp(u, [u[0], u[-1]], [y[0], y[-1]]) - y)
        new = float(u[int(np.argmax(err))])
        if min(abs(new - knots)) < 4 / len(u):
            break
        knots = _refine(u, y, np.sort(np.append(knots, new)))
        v, _ = _hat_fit(u, y, knots)
        k = np.round(knots, 4)
        b = np.diff(v) / np.diff(k)
        a = v[:-1] - b * k[:-1]
        coef = np.round(np.stack([a, b], axis=1), DECIMALS)
        out.append(_finish(Curve("lines", coef, k), u, y))
        if out[-1].rmse <= tol:
            break
    return out


def fit_edge(u: np.ndarray, y: np.ndarray, height: float, degree: int | None = None) -> Curve:
    """`degree=None` chooses the family; a number forces a polynomial."""
    if degree is not None:
        return fit_poly(u, y, degree)
    if len(u) < 8:
        return fit_poly(u, y, 1)
    tol = max(0.7, 0.005 * height)
    candidates = [fit_poly(u, y, 0), fit_poly(u, y, 1), fit_arc(u, y), fit_poly(u, y, 2)]
    if min(c.rmse for c in candidates) > tol and len(u) >= 16:
        candidates += [fit_poly(u, y, d) for d in range(3, min(MAX_DEGREE, len(u) // 4) + 1)]
        candidates += fit_lines(u, y, 6, tol)
    good = [c for c in candidates if c.rmse <= tol]
    if good:
        return min(good, key=lambda c: (c.parameters, c.rmse))
    return min(candidates, key=lambda c: c.rmse * (1 + 0.02 * c.parameters))
