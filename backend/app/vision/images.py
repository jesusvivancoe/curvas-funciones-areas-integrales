"""Decode untrusted image bytes safely."""

from __future__ import annotations

import io
import warnings
from dataclasses import dataclass

import cv2
import numpy as np
from PIL import Image, ImageOps

from app.config import settings
from app.errors import UserError

ALLOWED_FORMATS = ("PNG", "JPEG", "WEBP")
MIN_SIDE = 16


@dataclass
class LoadedImage:
    """An image at working resolution, plus how it relates to the original."""

    rgb: np.ndarray  # H x W x 3, uint8
    alpha: np.ndarray | None  # H x W uint8, only if the file has real transparency
    original_width: int
    original_height: int
    format: str

    @property
    def scale(self) -> float:
        """Original pixels per working pixel (>= 1)."""
        return self.original_width / self.rgb.shape[1]


def _open(data: bytes) -> Image.Image:
    if not data:
        raise UserError("empty_file", "El archivo está vacío.", 400)
    if len(data) > settings.max_upload_bytes:
        raise UserError(
            "file_too_large",
            f"El archivo pesa más de {settings.max_upload_bytes // 1024 // 1024} MB.",
            413,
        )
    try:
        # `formats` limits Pillow to these decoders. The content decides the
        # format: file names and Content-Type headers are never trusted.
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", Image.DecompressionBombWarning)
            img = Image.open(io.BytesIO(data), formats=ALLOWED_FORMATS)
    except Image.DecompressionBombError as exc:
        raise UserError("image_too_large", "La imagen tiene demasiados píxeles.", 413) from exc
    except Exception as exc:
        raise UserError(
            "unsupported_format", "El archivo no es una imagen PNG, JPG o WEBP legible.", 415
        ) from exc

    # Only the header has been read so far, so this check runs before decoding.
    # WEBP cannot be decoded in parts and needs about twice the memory per pixel.
    limit = settings.max_image_pixels // (2 if img.format == "WEBP" else 1)
    if img.width * img.height > limit:
        raise UserError(
            "image_too_large",
            f"La imagen mide {img.width} x {img.height}. "
            f"El límite es de {limit // 1_000_000} megapíxeles.",
            413,
        )
    if min(img.width, img.height) < MIN_SIDE:
        raise UserError(
            "image_too_small", f"Cada lado debe tener al menos {MIN_SIDE} píxeles.", 422
        )
    return img


def load_image(data: bytes) -> LoadedImage:
    img = _open(data)
    fmt = img.format or ""
    width, height = img.size
    try:
        if img.getexif().get(0x0112, 1) >= 5:  # stored sideways
            width, height = height, width
        # JPEG can be decoded at 1/2, 1/4 or 1/8 size, which saves most of the memory.
        img.draft("RGB", (2 * settings.working_side, 2 * settings.working_side))
        has_alpha = "A" in img.getbands() or "transparency" in img.info
        img = img.convert("RGBA" if has_alpha else "RGB")
        # Shrink by a whole factor before anything else makes a copy.
        factor = max(img.size) // (2 * settings.working_side)
        if factor > 1:
            img = img.reduce(factor)
        img = ImageOps.exif_transpose(img)  # match what browsers display
    except Exception as exc:
        raise UserError(
            "corrupt_image", "La imagen está dañada y no se pudo leer.", 422
        ) from exc

    longest = max(width, height)
    arr = np.asarray(img)
    if longest > settings.working_side:
        f = settings.working_side / longest
        size = (max(1, round(width * f)), max(1, round(height * f)))
        arr = cv2.resize(arr, size, interpolation=cv2.INTER_AREA)

    alpha = None
    if has_alpha:
        a = arr[:, :, 3]
        if (a < 128).mean() > 0.005:
            alpha = a.copy()
        # Composite over white so hidden colours cannot mislead the segmentation.
        af = a[:, :, None].astype(np.float32) / 255
        rgb = (arr[:, :, :3] * af + 255 * (1 - af)).round().astype(np.uint8)
    else:
        rgb = arr.copy()
    return LoadedImage(rgb, alpha, width, height, fmt)


def load_mask(data: bytes, shape: tuple[int, int]) -> np.ndarray:
    """Read a mask sent by the client (white = object) at working resolution."""
    img = _open(data)
    try:
        arr = np.asarray(img.convert("L"))
    except Exception as exc:
        raise UserError("corrupt_mask", "No se pudo leer la selección.", 422) from exc
    h, w = shape
    if arr.shape != (h, w):
        if abs(arr.shape[1] / arr.shape[0] - w / h) > 0.02 * (w / h):
            raise UserError(
                "mask_mismatch", "La selección no tiene las proporciones de la imagen.", 422
            )
        arr = cv2.resize(arr, (w, h), interpolation=cv2.INTER_AREA)
    return arr >= 128


def encode_mask(mask: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", mask.astype(np.uint8) * 255)
    if not ok:  # pragma: no cover
        raise RuntimeError("PNG encoding failed")
    return buf.tobytes()
