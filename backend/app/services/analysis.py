"""The full pipeline. Everything stays in memory: no upload is written to disk
by this module, and nothing outlives the request."""

from __future__ import annotations

import base64
import math
import uuid

import numpy as np

from app.errors import UserError
from app.explanations.explain import explain, integral_latex
from app.explanations.messages import describe
from app.mathematics.area import CM_PER_UNIT, measure, to_physical
from app.vision.images import LoadedImage, encode_mask, load_image, load_mask
from app.vision.segmentation import Segmentation, segment


def data_url(png: bytes) -> str:
    return "data:image/png;base64," + base64.b64encode(png).decode()


def propose(data: bytes, rect=None, polygon=None) -> dict:
    """Segmentation only, for the person to check before calculating."""
    image = load_image(data)
    seg = segment(image, rect, polygon)
    h, w = seg.mask.shape
    codes = list(seg.warnings)
    if rect is None and polygon is None:
        codes.insert(0, "unverified_selection")
    return {
        "method": seg.method,
        "image": _image_info(image),
        "width": w,
        "height": h,
        "mask": data_url(encode_mask(seg.mask)),
        "regions": [
            {**r, "mask": data_url(encode_mask(seg.labels == r["id"]))} for r in seg.regions
        ],
        "warnings": describe(codes),
    }


def _image_info(image: LoadedImage) -> dict:
    return {
        "width": image.original_width,
        "height": image.original_height,
        "format": image.format,
        "working_width": image.rgb.shape[1],
        "working_height": image.rgb.shape[0],
    }


def analyze(
    data: bytes,
    mask_data: bytes | None = None,
    rect=None,
    polygon=None,
    strips: int = 24,
    degree: int | None = None,
    scale: dict | None = None,
    figure: bool = False,
) -> dict:
    image = load_image(data)
    codes: list[str] = []
    if mask_data is not None:
        mask, method = load_mask(mask_data, image.rgb.shape[:2]), "provided_mask"
        if not mask.any():
            raise UserError("empty_selection", "La selección está vacía.", 422)
        if mask[0].any() or mask[-1].any() or mask[:, 0].any() or mask[:, -1].any():
            codes.append("touches_border")
    else:
        seg: Segmentation = segment(image, rect, polygon)
        mask, method = seg.mask, seg.method
        codes += ["unverified_selection", *seg.warnings]

    s = image.scale
    m = measure(np.asarray(mask), s, strips, degree)
    integral = m["integral"]
    latex = integral_latex(integral)

    physical = None
    if scale:
        dx = (scale["x1"] - scale["x0"]) * image.original_width
        dy = (scale["y1"] - scale["y0"]) * image.original_height
        ref = math.hypot(dx, dy)
        if ref < 8 * s:
            raise UserError(
                "reference_too_short",
                "La referencia es demasiado corta. Dibuja una línea más larga.",
                422,
            )
        if scale["unit"] not in CM_PER_UNIT:
            raise UserError("bad_unit", "Unidad desconocida.", 422)
        physical = to_physical(m["area_px2"], integral["area"], m["edge_range_px2"], ref,
                               scale["length"], scale["unit"], s)
        codes.append("scale_perspective")
        if ref / s < 60:
            codes.append("short_reference")
    else:
        codes.append("no_scale")

    lo, hi = m["edge_range_px2"]
    if (hi - lo) / 2 > 0.05 * m["area_px2"]:
        codes.append("small_object")
    if integral["coverage"] < 0.97:
        codes.append("partial_coverage")
    elif integral["mismatch_percent"] > 4:
        codes.append("poor_fit")
    if integral["smoothed"]:
        codes.append("smoothed")
    if s > 1:
        codes.append("downscaled")

    w0, h0 = image.original_width, image.original_height
    return {
        "id": str(uuid.uuid4()),
        "image": _image_info(image),
        "segmentation_method": method,
        "selection_verified": mask_data is not None,
        "mask": data_url(encode_mask(mask)),
        **m,
        "physical": physical,
        "latex": latex,
        "explanations": explain(m, w0, h0, latex, physical),
        "warnings": describe(codes),
        "figure": _figure(image, m, latex) if figure else None,
    }


def _figure(image: LoadedImage, m: dict, latex: dict) -> str:
    from app.services.figure import render_figure  # imported only when it is needed

    return data_url(render_figure(image.rgb, image.original_width, image.original_height, m,
                                  latex))
