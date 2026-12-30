"""Turn a pixel mask into something calculus can work with.

Coordinates: every pixel is a unit square, x grows to the right and y grows
UP from the bottom of the image, as in a textbook. A region is read as slices.
In the array `B[v, t]`, `t` is the variable of integration and `v` the slice
direction. For axis "x" slices are vertical; for axis "y" they are horizontal.
"""

from __future__ import annotations

from dataclasses import dataclass

import contourpy
import cv2
import numpy as np


def oriented(mask: np.ndarray, axis: str) -> np.ndarray:
    up = mask[::-1, :]
    return up if axis == "x" else up.T


def slice_runs(b: np.ndarray) -> list[np.ndarray]:
    """For each t, the intervals [v0, v1) that belong to the region."""
    pad = np.zeros((b.shape[0] + 2, b.shape[1]), np.int8)
    pad[1:-1] = b
    d = np.diff(pad, axis=0).T  # one row per t, so nonzero() is grouped by t
    t0, v0 = np.nonzero(d == 1)
    _, v1 = np.nonzero(d == -1)
    pairs = np.stack([v0, v1], axis=1)
    return np.split(pairs, np.searchsorted(t0, np.arange(1, b.shape[1])))


def slice_lengths(b: np.ndarray) -> np.ndarray:
    """h(t): how much of the slice at t lies inside the region."""
    return b.sum(axis=0).astype(float)


@dataclass
class Cell:
    """Part of the region bounded by lo(t) <= v <= hi(t) for t0 <= t <= t1."""

    t0: int
    t1: int
    lo: np.ndarray
    hi: np.ndarray

    @property
    def area(self) -> float:
        return float((self.hi - self.lo).sum())


def _tidy(runs: np.ndarray, gap: int) -> np.ndarray:
    """Close slits and drop slivers, only in slices that have several runs."""
    if len(runs) < 2:
        return runs
    merged = [list(runs[0])]
    for lo, hi in runs[1:]:
        if lo - merged[-1][1] <= gap:
            merged[-1][1] = hi
        else:
            merged.append([lo, hi])
    if len(merged) > 1:
        longest = max(hi - lo for lo, hi in merged)
        merged = [r for r in merged if r[1] - r[0] > gap or r[1] - r[0] == longest]
    return np.array(merged)


def _jumps(values: np.ndarray, height: float) -> np.ndarray:
    """Positions i where the edge jumps between slice i-1 and slice i.

    A jump must stand out from its neighbours, so the steep but continuous ends
    of a circle are not cut.
    """
    d = np.abs(np.diff(values))
    out = []
    for i in np.nonzero(d > max(3.0, 0.08 * height))[0]:
        near = np.concatenate([d[max(0, i - 4): i], d[i + 1: i + 5]])
        if near.size == 0 or d[i] > 5 * max(np.median(near), 0.5):
            out.append(i + 1)
    return np.array(out, int)


def smooth_for_curves(mask: np.ndarray, limit: float = 8.0) -> np.ndarray:
    """Merge grain when slices cross the region many times.

    Lace, foliage or noise would produce thousands of pieces that no formula can
    summarise. The median filter grows only until slices are manageable. The
    caller reports how much of the region changed.
    """
    out = mask
    for size in (0, 5, 9, 15, 25, 41):
        if size:
            m = mask.astype(np.uint8)
            out = cv2.medianBlur(m, size).astype(bool)
            if out.sum() < 0.7 * mask.sum():  # sparse dots: join them instead of erasing them
                k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size))
                out = cv2.morphologyEx(m, cv2.MORPH_CLOSE, k).astype(bool)
        starts = [
            np.count_nonzero(np.diff(oriented(out, a).astype(np.int8), axis=0, prepend=0) == 1)
            / max(1, np.count_nonzero(oriented(out, a).any(axis=0)))
            for a in "xy"
        ]
        if max(starts) <= limit:
            break
    return out


def decompose(b: np.ndarray, min_area: float = 0.0) -> list[Cell]:
    """Split the region into pieces that are each bounded by two functions.

    Sweeps the slices from left to right. A piece continues while its interval
    overlaps exactly one interval of the next slice, and that one overlaps only
    it. Where the region splits, merges, starts or ends, new pieces begin. A
    piece is also cut where an edge jumps (the corner of an L). Pieces smaller
    than `min_area` are dropped.
    """
    v = np.nonzero(b.any(axis=1))[0]
    if v.size == 0:
        return []
    height = float(v[-1] - v[0] + 1)
    gap = max(1, int(round(0.006 * height)))
    open_cells: list[dict] = []
    done: list[dict] = []
    for t, raw in enumerate(slice_runs(b)):
        runs = _tidy(raw, gap)
        hits = [
            [j for j, (lo, hi) in enumerate(runs) if lo < c["hi"][-1] and hi > c["lo"][-1]]
            for c in open_cells
        ]
        used = np.zeros(len(runs), int)
        for h in hits:
            for j in h:
                used[j] += 1
        still: list[dict | None] = [None] * len(runs)
        for c, h in zip(open_cells, hits, strict=True):
            if len(h) == 1 and used[h[0]] == 1:
                c["lo"].append(runs[h[0]][0])
                c["hi"].append(runs[h[0]][1])
                still[h[0]] = c
            else:
                done.append(c)
        for j, (lo, hi) in enumerate(runs):
            if still[j] is None:
                still[j] = {"t0": t, "lo": [lo], "hi": [hi]}
        open_cells = [c for c in still if c is not None]
    done += open_cells

    cells: list[Cell] = []
    for c in done:
        lo, hi = np.array(c["lo"], float), np.array(c["hi"], float)
        if (hi - lo).sum() < min_area:
            continue
        cuts = sorted({*_jumps(lo, height).tolist(), *_jumps(hi, height).tolist()})
        for i, j in zip([0, *cuts], [*cuts, lo.size], strict=True):
            cells.append(Cell(c["t0"] + i, c["t0"] + j, lo[i:j], hi[i:j]))
    return cells


def boundary(mask: np.ndarray) -> list[np.ndarray]:
    """Closed boundary curves (marching squares), as x, y-up points.

    Outer curves and holes come out with opposite orientation, which is what
    Green's theorem needs.
    """
    h, w = mask.shape
    pad = np.zeros((h + 2, w + 2))
    pad[1:-1, 1:-1] = mask[::-1]
    lines = contourpy.contour_generator(z=pad, line_type="Separate").lines(0.5)
    # Index i of the padded array is the centre of pixel i-1, at i - 0.5.
    return [np.asarray(line) - 0.5 for line in lines if len(line) > 3]


def signed_area(p: np.ndarray) -> float:
    """Green's theorem on a polygon: 1/2 closed integral of x dy - y dx."""
    x, y = p[:, 0] - p[0, 0], p[:, 1] - p[0, 1]
    return float(0.5 * np.sum(x[:-1] * y[1:] - x[1:] * y[:-1]))
