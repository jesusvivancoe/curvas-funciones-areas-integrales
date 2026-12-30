"""The area as it was found before calculus, on the person's own shape.

classic   One figure with a known formula, measured as with a ruler.
analytic  A polygon given by coordinates, with the shoelace formula.

Both are real approximations: their error is reported, never hidden.
"""

from __future__ import annotations

import math

import cv2
import numpy as np

from app.mathematics.region import signed_area
from app.mathematics.symbolic import num

MAX_VERTICES = 16


def _raster(points: np.ndarray, shape: tuple[int, int]) -> np.ndarray:
    out = np.zeros(shape, np.uint8)
    p = np.round((points - 0.5) * 64).astype(np.int32)
    cv2.fillPoly(out, [p.reshape(-1, 1, 2)], 1, shift=6)
    return out.astype(bool)


def classic(mask: np.ndarray, curves: list[np.ndarray], s: float) -> dict:
    """The rectangle, ellipse, circle or triangle that overlaps the shape best.

    Dimensions come from the figure drawn around the shape, rounded to 0.1 px
    before the formula is applied so that the text shows what was calculated.
    """
    up = mask[::-1]
    points = np.vstack(curves).astype(np.float32).reshape(-1, 1, 2)
    box = cv2.minAreaRect(points)
    (cx, cy), (w, h), angle = box
    t = np.linspace(0, 2 * np.pi, 73)
    c, d = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    x, y = w / 2 * np.cos(t), h / 2 * np.sin(t)
    oval = np.stack([cx + x * c - y * d, cy + x * d + y * c], axis=1)

    b, a = (round(max(w, h) * s, 1), round(min(w, h) * s, 1))
    options = [("rectangle", cv2.boxPoints(box), b * a,
                rf"A = b \cdot h = {num(b, 1)} \cdot {num(a, 1)}")]
    if a > 0.97 * b:
        r = round((a + b) / 4, 1)
        options.append(("circle", oval, math.pi * r * r, rf"A = \pi r^2 = \pi \cdot {num(r, 1)}^2"))
    else:
        p, q = round(b / 2, 1), round(a / 2, 1)
        options.append(("ellipse", oval, math.pi * p * q,
                        rf"A = \pi a b = \pi \cdot {num(p, 1)} \cdot {num(q, 1)}"))
    area3, tri = cv2.minEnclosingTriangle(points)
    if tri is not None and area3 > 0:
        tri = tri.reshape(3, 2)
        base = round(max(float(np.linalg.norm(tri[i] - tri[i - 1])) for i in range(3)) * s, 1)
        height = round(2 * area3 * s * s / base, 1)
        options.append(("triangle", tri, base * height / 2,
                        rf"A = \frac{{b \cdot h}}{{2}} = "
                        rf"\frac{{{num(base, 1)} \cdot {num(height, 1)}}}{{2}}"))

    def overlap(pts: np.ndarray) -> float:
        r = _raster(np.asarray(pts, float), up.shape)
        return float((r & up).sum() / (r | up).sum())

    kind, pts, area, latex = max(options, key=lambda o: overlap(o[1]))
    pts = np.asarray(pts, float)
    return {
        "shape": kind,
        "area": area,
        "latex": latex,
        "overlap_percent": 100 * overlap(pts),
        "points": np.round(np.vstack([pts, pts[:1]]) * s, 1).tolist(),
    }


def analytic(curves: list[np.ndarray], s: float) -> dict:
    """Few vertices joined by straight lines, and half the sum of determinants."""
    sizes = np.array([abs(signed_area(c)) for c in curves])
    keep = [curves[i] for i in np.argsort(-sizes) if sizes[i] >= 0.005 * sizes.max()][:6]
    polygons, total, count = [], 0.0, 0
    for c in keep:
        ring = c[:-1].astype(np.float32).reshape(-1, 1, 2)
        eps = 1.0
        p = cv2.approxPolyDP(ring, eps, True)
        while len(p) > MAX_VERTICES:
            eps *= 1.25
            p = cv2.approxPolyDP(ring, eps, True)
        if len(p) < 3:
            continue
        q = np.round(p.reshape(-1, 2).astype(float) * s, 1)
        q = np.vstack([q, q[:1]])
        total += signed_area(q)
        count += len(p)
        polygons.append(q.tolist())
    return {"area": abs(total), "vertices": count, "polygons": polygons}
