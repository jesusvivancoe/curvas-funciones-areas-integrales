"""Classical segmentation: propose a mask, never claim that it is right.

Three strategies, tried in this order when nothing is specified:

1. alpha       The file has transparency, so the author already cut the object out.
2. background  The image border has one or two uniform colours: threshold the
               distance to them (Otsu).
3. grabcut     Anything else: graph-cut with colour models (cv2.grabCut).

`rect` runs GrabCut inside a rectangle drawn by the person, `polygon` takes the
polygon literally.
"""

from __future__ import annotations

from dataclasses import dataclass, field

import cv2
import numpy as np

from app.errors import UserError
from app.vision.images import LoadedImage

MAX_REGIONS = 8


@dataclass
class Segmentation:
    mask: np.ndarray  # bool, H x W: the proposed region
    labels: np.ndarray  # int, H x W: 0 background, 1..n candidates by size
    method: str
    warnings: list[str] = field(default_factory=list)

    @property
    def regions(self) -> list[dict]:
        out = []
        for i in range(1, int(self.labels.max()) + 1):
            ys, xs = np.nonzero(self.labels == i)
            out.append(
                {
                    "id": i,
                    "pixels": int(xs.size),
                    "bbox": [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1],
                }
            )
        return out


def _border(a: np.ndarray, t: int) -> np.ndarray:
    return np.concatenate(
        [a[:t].reshape(-1, a.shape[2]), a[-t:].reshape(-1, a.shape[2]),
         a[t:-t, :t].reshape(-1, a.shape[2]), a[t:-t, -t:].reshape(-1, a.shape[2])]
    )


def _by_background(rgb: np.ndarray) -> np.ndarray | None:
    """Mask of what differs from the border colour, or None if that is unreliable."""
    blur = cv2.GaussianBlur(rgb, (0, 0), 1.2)
    lab = cv2.cvtColor(blur.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
    t = max(2, min(rgb.shape[:2]) // 50)
    border = _border(lab, t)
    centre = np.median(border, axis=0)
    dist_border = np.linalg.norm(border - centre, axis=1)
    # An object touching the frame is allowed to spoil up to a quarter of it.
    if np.percentile(dist_border, 75) > 9:
        return None
    dist = np.linalg.norm(lab - centre, axis=2)
    d8 = np.clip(dist * 2.5, 0, 255).astype(np.uint8)
    otsu, _ = cv2.threshold(d8, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    noise = float(np.percentile(dist_border, 70))
    threshold = max(min(otsu / 2.5, 22.0), noise * 2.0, 5.0)
    return dist > threshold


def _grabcut(rgb: np.ndarray, rect: tuple[int, int, int, int]) -> np.ndarray:
    h, w = rgb.shape[:2]
    # Graph-cut cost grows quickly with size, so solve on a smaller copy and
    # refine only by upsampling. 480 px keeps this around a second.
    f = min(1.0, 480 / max(h, w))
    small = cv2.resize(rgb, (max(8, round(w * f)), max(8, round(h * f))),
                       interpolation=cv2.INTER_AREA)
    sh, sw = small.shape[:2]
    x0, y0 = int(np.floor(rect[0] * f)), int(np.floor(rect[1] * f))
    x1, y1 = int(np.ceil(rect[2] * f)), int(np.ceil(rect[3] * f))
    x0, y0 = max(1, x0), max(1, y0)
    x1, y1 = min(sw - 1, x1), min(sh - 1, y1)
    if x1 - x0 < 4 or y1 - y0 < 4:
        raise UserError("selection_too_small", "El rectángulo es demasiado pequeño.", 422)
    gc = np.full((sh, sw), cv2.GC_BGD, np.uint8)
    gc[y0:y1, x0:x1] = cv2.GC_PR_FGD
    cv2.setRNGSeed(7)  # same image, same answer
    try:
        cv2.grabCut(cv2.cvtColor(small, cv2.COLOR_RGB2BGR), gc, None,
                    np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
    except cv2.error:
        return np.zeros((h, w), bool)
    fg = np.isin(gc, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.float32)
    if f < 1:
        fg = cv2.GaussianBlur(cv2.resize(fg, (w, h), interpolation=cv2.INTER_LINEAR), (0, 0), 1)
    return fg > 0.5


def _clean(mask: np.ndarray) -> np.ndarray:
    """Remove specks and pinholes without touching real holes or corners much."""
    m = mask.astype(np.uint8)
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, k)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k, iterations=2)
    # Holes below 0.5 % of the object are glare or texture, not geometry.
    total = int(m.sum())
    n, labels, stats, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
    h, w = m.shape
    for i in range(1, n):
        x, y, bw, bh, area = stats[i]
        if area < 0.005 * total and x > 0 and y > 0 and x + bw < w and y + bh < h:
            m[labels == i] = 1
    return m.astype(bool)


def _rank_regions(mask: np.ndarray) -> np.ndarray:
    """Label connected pieces 1..n from largest to smallest, dropping specks."""
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    out = np.zeros(mask.shape, np.int32)
    if n < 2:
        return out
    areas = stats[1:, cv2.CC_STAT_AREA]
    floor = max(30, 0.01 * areas.max())
    order = [i for i in np.argsort(-areas) if areas[i] >= floor][:MAX_REGIONS]
    for rank, i in enumerate(order, start=1):
        out[labels == i + 1] = rank
    return out


def segment(
    image: LoadedImage,
    rect: tuple[float, float, float, float] | None = None,
    polygon: list[tuple[float, float]] | None = None,
) -> Segmentation:
    """Propose a region. `rect` and `polygon` use fractions of width and height."""
    rgb = image.rgb
    h, w = rgb.shape[:2]
    warnings: list[str] = []

    if polygon:
        pts = np.array([[x * w, y * h] for x, y in polygon], np.float64)
        shift = 6
        raster = np.zeros((h, w), np.uint8)
        # fillPoly treats integer coordinates as pixel centres.
        cv2.fillPoly(raster, [np.round((pts - 0.5) * (1 << shift)).astype(np.int32)], 1,
                     shift=shift)
        raw, method = raster.astype(bool), "polygon"
    elif rect:
        x0, x1 = sorted((rect[0] * w, rect[2] * w))
        y0, y1 = sorted((rect[1] * h, rect[3] * h))
        raw, method = _grabcut(rgb, (x0, y0, x1, y1)), "grabcut_rect"
    elif image.alpha is not None:
        raw, method = image.alpha >= 128, "alpha"
    else:
        found = _by_background(rgb)
        method = "background"
        if found is not None:
            found = _clean(found)
            if not 0.002 < found.mean() < 0.95:
                found = None
        if found is None:
            m = 0.06
            found = _grabcut(rgb, (w * m, h * m, w * (1 - m), h * (1 - m)))
            method = "grabcut"
            warnings.append("complex_background")
        raw = found

    mask = raw if method in ("polygon", "alpha") else _clean(raw)
    labels = _rank_regions(mask)
    if labels.max() == 0:
        raise UserError(
            "nothing_found",
            "No se encontró ningún objeto. Dibuja un rectángulo o píntalo a mano.",
            422,
        )
    chosen = labels == 1
    if labels.max() > 1:
        warnings.append("several_regions")
    if chosen[0].any() or chosen[-1].any() or chosen[:, 0].any() or chosen[:, -1].any():
        warnings.append("touches_border")
    return Segmentation(chosen, labels, method, warnings)
