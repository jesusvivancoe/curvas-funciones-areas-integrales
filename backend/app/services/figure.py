"""Static PNG of the result (Matplotlib), for downloads and lab reports."""

from __future__ import annotations

import io

import matplotlib

matplotlib.use("Agg")
import numpy as np  # noqa: E402
from matplotlib.figure import Figure  # noqa: E402  (no pyplot: it is not thread-safe)
from matplotlib.patches import PathPatch  # noqa: E402
from matplotlib.path import Path  # noqa: E402


def render_figure(rgb: np.ndarray, width: int, height: int, m: dict, latex: dict) -> bytes:
    fig = Figure(figsize=(9, 7), dpi=130, layout="constrained")
    ax = fig.add_subplot()
    ax.imshow(rgb, extent=(0, width, 0, height), alpha=0.35, interpolation="bilinear")

    verts, codes = [], []
    for c in m["contours"]:
        verts += c
        codes += [Path.MOVETO] + [Path.LINETO] * (len(c) - 2) + [Path.CLOSEPOLY]
    ax.add_patch(PathPatch(Path(verts, codes), facecolor="#f2c230", alpha=0.4, lw=0))
    ax.add_patch(PathPatch(Path(verts, codes), facecolor="none", edgecolor="#10294a", lw=0.8,
                           label="Measured outline"))

    axis = m["integral"]["axis"]
    for i, p in enumerate(m["integral"]["pieces"]):
        for key, color, name in (("upper", "#1f6fd6", "Upper curve" if axis == "x" else
                                  "Right curve"),
                                 ("lower", "#d1432f", "Lower curve" if axis == "x" else
                                  "Left curve")):
            t, v = p["samples"]["t"], p["samples"][key]
            ax.plot(*((t, v) if axis == "x" else (v, t)), color=color, lw=2,
                    label=name if i == 0 else None)
        for limit in (p["a"], p["b"]):
            (ax.axvline if axis == "x" else ax.axhline)(limit, color="#10294a", lw=0.8, ls="--")
    x0, x1 = m["region"]["x"]
    y0, y1 = m["region"]["y"]
    pad = 0.08 * max(x1 - x0, y1 - y0)
    ax.set_xlim(max(0, x0 - pad), min(width, x1 + pad))
    ax.set_ylim(max(0, y0 - pad), min(height, y1 + pad))
    ax.set_aspect("equal")
    ax.set_xlabel("x (px)")
    ax.set_ylabel("y (px)")
    ax.grid(alpha=0.25)
    ax.legend(loc="upper right", fontsize=8)
    simple = latex["general"].replace(r"\bigl", "").replace(r"\bigr", "")
    ax.set_title(f"${simple} \\approx {m['integral']['area']:,.0f}$ px²   "
                 f"(pixel count: {m['area_px2']:,.0f} px²)", fontsize=11)
    buf = io.BytesIO()
    fig.savefig(buf, format="png")
    return buf.getvalue()
