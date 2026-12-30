from __future__ import annotations

import json
import threading
from typing import Annotated, Any, Literal

from fastapi import APIRouter, File, Form, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, TypeAdapter, ValidationError

from app import __version__
from app.api.schemas import (
    AnalyzeResponse,
    ErrorResponse,
    Example,
    Health,
    SegmentResponse,
)
from app.config import settings
from app.errors import UserError
from app.services import analysis, examples

router = APIRouter(prefix="/api")
_jobs = threading.BoundedSemaphore(settings.max_concurrent_jobs)

Fraction = Annotated[float, Field(ge=-0.01, le=1.01, allow_inf_nan=False)]


class ScaleIn(BaseModel):
    x0: Fraction
    y0: Fraction
    x1: Fraction
    y1: Fraction
    length: float = Field(gt=0, le=1e6, allow_inf_nan=False)
    unit: Literal["mm", "cm", "m", "in"]


RectIn = tuple[Fraction, Fraction, Fraction, Fraction]
PolygonIn = Annotated[list[tuple[Fraction, Fraction]], Field(min_length=3, max_length=2000)]


def _parse(name: str, raw: str | None, kind: Any) -> Any:
    if not raw:
        return None
    try:
        return TypeAdapter(kind).validate_python(json.loads(raw))
    except (ValueError, ValidationError, RecursionError) as exc:
        raise UserError("bad_parameter", f"The parameter '{name}' is not valid.", 422) from exc


def _read(upload: UploadFile) -> bytes:
    """Read the upload and drop its spooled temporary file right away."""
    try:
        return upload.file.read(settings.max_upload_bytes + 1)
    finally:
        upload.file.close()


class _Slot:
    """Bound the number of images processed at once, so memory stays bounded."""

    def __enter__(self):
        if not _jobs.acquire(timeout=20):
            raise UserError("busy", "The server is busy. Try again in a few seconds.", 503)

    def __exit__(self, *_):
        _jobs.release()


ERRORS: dict[int | str, dict[str, Any]] = {
    c: {"model": ErrorResponse} for c in (400, 413, 415, 422, 429, 503)
}
ImageFile = Annotated[UploadFile, File(description="PNG, JPG or WEBP")]
RectField = Annotated[
    str | None, Form(description="JSON [x0, y0, x1, y1], fractions of width/height, y down")
]
PolygonField = Annotated[
    str | None, Form(description="JSON [[x, y], ...], fractions of width/height, y down")
]


@router.get("/health", response_model=Health, tags=["status"])
def health() -> dict:
    """Used by the hosting platform to know that the service is up."""
    return {"status": "ok", "version": __version__}


@router.get("/examples", response_model=list[Example], tags=["examples"])
def get_examples() -> list[dict]:
    """Demo images, with their true area when it is known from the geometry."""
    return [{**e, "url": f"/api/examples/{e['id']}/image"} for e in examples.list_examples()]


@router.get("/examples/{example_id}/image", tags=["examples"], response_class=FileResponse,
            responses={404: {"model": ErrorResponse}})
def get_example_image(example_id: str) -> FileResponse:
    path = examples.example_path(example_id)
    if path is None or not path.is_file():
        raise UserError("not_found", "There is no such example.", 404)
    return FileResponse(path, headers={"Cache-Control": "public, max-age=86400"})


@router.post("/segment", response_model=SegmentResponse, responses=ERRORS, tags=["analysis"])
def post_segment(
    image: ImageFile, rect: RectField = None, polygon: PolygonField = None
) -> dict:
    """Propose an outline for a person to review and correct before measuring."""
    data = _read(image)
    r, p = _parse("rect", rect, RectIn), _parse("polygon", polygon, PolygonIn)
    with _Slot():
        return analysis.propose(data, r, p)


@router.post("/analyze", response_model=AnalyzeResponse, responses=ERRORS, tags=["analysis"])
def post_analyze(
    image: ImageFile,
    mask: Annotated[
        UploadFile | None, File(description="Reviewed selection (PNG, white = object)")
    ] = None,
    rect: RectField = None,
    polygon: PolygonField = None,
    strips: Annotated[int, Form(ge=1, le=500, description="Strips for the Riemann sum")] = 24,
    degree: Annotated[
        int | None, Form(ge=0, le=10, description="Force polynomials. Empty = automatic")
    ] = None,
    scale: Annotated[
        str | None,
        Form(description='JSON {"x0","y0","x1","y1","length","unit"}; unit: mm, cm, m or in'),
    ] = None,
    figure: Annotated[bool, Form(description="Include a PNG figure")] = False,
) -> dict:
    """Measure the area and build the integral.

    Without `mask` the outline is automatic and the result is marked as not verified.
    Physical units are returned only when `scale` is given.
    """
    data = _read(image)
    mask_data = _read(mask) if mask is not None else None
    r, p = _parse("rect", rect, RectIn), _parse("polygon", polygon, PolygonIn)
    sc = _parse("scale", scale, ScaleIn)
    with _Slot():
        return analysis.analyze(data, mask_data, r, p, strips, degree,
                                sc.model_dump() if sc else None, figure)
