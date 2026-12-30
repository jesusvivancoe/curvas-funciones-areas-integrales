"""Response models. They drive the OpenAPI documentation."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class Warning(BaseModel):
    code: str
    text: str


class ImageInfo(BaseModel):
    width: int
    height: int
    format: str
    working_width: int
    working_height: int


class Region(BaseModel):
    id: int
    pixels: int
    bbox: list[int] = Field(description="x0, y0, x1, y1 in working pixels, y down")
    mask: str


class SegmentResponse(BaseModel):
    method: str
    image: ImageInfo
    width: int
    height: int
    mask: str = Field(description="PNG data URL, white = object")
    regions: list[Region]
    warnings: list[Warning]


class Method(BaseModel):
    id: Literal["pixels", "strips", "simpson", "green", "curves"]
    area: float = Field(description="Square pixels of the original image")
    difference_percent: float = Field(description="Relative to the pixel count")
    detail: dict[str, Any]


class Curve(BaseModel):
    kind: Literal["poly", "arc", "lines"]
    degree: int
    segments: int
    latex: str
    rmse: float
    max_error: float


class Samples(BaseModel):
    t: list[float]
    upper: list[float]
    lower: list[float]


class Piece(BaseModel):
    a: float
    b: float
    mid: float
    half: float
    upper: Curve
    lower: Curve
    antiderivative_latex: str | None
    area: float
    area_quadrature: float
    measured_area: float
    mismatch_area: float
    samples: Samples


class Integral(BaseModel):
    axis: Literal["x", "y"]
    kind: Literal["single", "pieces"]
    area: float
    pieces: list[Piece]
    coverage: float
    mismatch_percent: float
    smoothed: bool
    degree: int | None


class Classic(BaseModel):
    shape: Literal["rectangle", "circle", "ellipse", "triangle"]
    area: float
    latex: str
    overlap_percent: float = Field(description="Intersection over union with the selection")
    points: list[list[float]]


class Analytic(BaseModel):
    area: float
    vertices: int
    polygons: list[list[list[float]]]


class Journey(BaseModel):
    classic: Classic
    analytic: Analytic


class StripPoint(BaseModel):
    n: int
    area: float


class RegionInfo(BaseModel):
    x: list[float]
    y: list[float]
    holes: int
    components: int
    widest_slice: float


class Slices(BaseModel):
    x0: float
    dx: float
    runs: list[list[list[float]]] = Field(
        description="For each column, the [low, high] intervals inside the region, y up"
    )


class Physical(BaseModel):
    unit: str
    area: float
    integral_area: float
    low: float
    high: float
    area_cm2: float
    pixels_per_unit: float
    reference_px: float
    reference_length: float


class PieceLatex(BaseModel):
    upper: str
    lower: str
    limits: str
    substitution: str
    integral: str
    evaluation: str


class Latex(BaseModel):
    general: str
    with_result: str
    pieces: list[PieceLatex]


class Step(BaseModel):
    title: str
    text: str = Field(description="Plain text. LaTeX between dollar signs")
    latex: list[str]


class Explanations(BaseModel):
    math: list[Step]
    simple: list[Step]


class AnalyzeResponse(BaseModel):
    id: str
    image: ImageInfo
    segmentation_method: str
    selection_verified: bool = Field(
        description="True only if the client sent a mask that a person could review"
    )
    mask: str
    area_px2: float
    mask_pixels: int
    edge_range_px2: list[float] = Field(description="Area if the edge moved one pixel in or out")
    methods: list[Method]
    integral: Integral
    journey: Journey
    strip_series: list[StripPoint]
    region: RegionInfo
    slices: Slices
    contours: list[list[list[float]]]
    physical: Physical | None
    latex: Latex
    explanations: Explanations
    warnings: list[Warning]
    figure: str | None


class Reference(BaseModel):
    x0: float
    y0: float
    x1: float
    y1: float
    length: float
    unit: str


class Example(BaseModel):
    id: str
    title: str
    note: str
    url: str
    width: int
    height: int
    true_area_px2: float
    scale: Reference | None = None


class Health(BaseModel):
    status: Literal["ok"]
    version: str


class ErrorBody(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorBody
