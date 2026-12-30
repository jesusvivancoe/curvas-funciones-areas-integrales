import json
import math

import cv2
import numpy as np
import pytest
from PIL import Image

from app.errors import UserError
from app.services.examples import examples_dir
from app.vision import images
from app.vision.images import encode_mask, load_image, load_mask
from app.vision.segmentation import segment
from tests.conftest import H, W, X, Y, disc, paint, png


def iou(a, b):
    return (a & b).sum() / (a | b).sum()


def textured(seed: int, base, spread: float) -> np.ndarray:
    n = np.random.default_rng(seed).standard_normal((H, W, 3)).astype(np.float32)
    coarse = cv2.GaussianBlur(n, (0, 0), 14)
    coarse /= coarse.std()
    return np.clip(np.array(base) + spread * coarse + 6 * n, 0, 255).astype(np.uint8)


def test_white_background():
    truth = disc()
    s = segment(load_image(png(paint(truth))))
    assert s.method == "background"
    assert iou(s.mask, truth) > 0.985


def test_white_background_with_jpeg_and_noise():
    truth = disc()
    noisy = paint(truth, bg=(245, 245, 245)) + np.random.default_rng(0).normal(0, 6, (H, W, 3))
    data = png(np.clip(noisy, 0, 255).astype(np.uint8), "JPEG", quality=70)
    assert iou(segment(load_image(data)).mask, truth) > 0.97


def test_complex_background_warns_and_still_finds_the_object():
    truth = disc()
    img = np.where(truth[..., None], textured(1, (40, 60, 170), 8), textured(2, (130, 140, 80), 28))
    s = segment(load_image(png(img)))
    assert s.method == "grabcut"
    assert "complex_background" in s.warnings
    assert iou(s.mask, truth) > 0.9


def test_irregular_outline():
    truth = np.hypot(X - 400, Y - 300) < 160 + 35 * np.sin(7 * np.arctan2(Y - 300, X - 400))
    assert iou(segment(load_image(png(paint(truth)))).mask, truth) > 0.98


def test_hole_is_kept():
    truth = disc() & ~disc(r=80)
    s = segment(load_image(png(paint(truth))))
    assert not s.mask[300, 400]
    assert iou(s.mask, truth) > 0.97


def test_several_regions_largest_first():
    s = segment(load_image(png(paint(disc(200, 300, 80) | disc(550, 300, 140)))))
    assert "several_regions" in s.warnings
    assert [r["id"] for r in s.regions] == [1, 2]
    assert s.mask[300, 550] and not s.mask[300, 200]


def test_transparency_is_used():
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[disc()] = (200, 30, 30, 255)
    s = segment(load_image(png(rgba)))
    assert s.method == "alpha"
    assert (s.mask == disc()).all()


def test_rectangle_selects_the_object_inside_it():
    truth = disc(200, 300, 80)
    s = segment(load_image(png(paint(truth | disc(550, 300, 140)))),
                rect=(0.1, 0.3, 0.4, 0.7))
    assert iou(s.mask, truth) > 0.93


def test_polygon_is_taken_literally():
    s = segment(load_image(png(paint(disc()))), polygon=[(0.25, 0.25), (0.75, 0.25), (0.75, 0.75),
                                                         (0.25, 0.75)])
    assert s.mask.sum() == pytest.approx(0.25 * W * H, rel=0.01)


def test_blank_image_reports_nothing_found():
    with pytest.raises(UserError) as e:
        segment(load_image(png(np.full((H, W, 3), 255, np.uint8))))
    assert e.value.code == "nothing_found"


def test_object_touching_the_frame_is_flagged():
    s = segment(load_image(png(paint(disc(cx=700, r=180)))))
    assert "touches_border" in s.warnings


@pytest.mark.parametrize("data", [b"not an image", b"<svg xmlns='x'/>", b"GIF89a" + b"0" * 50,
                                  b"\x89PNG\r\n\x1a\n" + b"0" * 50])
def test_invalid_files(data):
    with pytest.raises(UserError) as e:
        load_image(data)
    assert e.value.code == "unsupported_format"


def test_other_image_formats_are_refused_by_content():
    with pytest.raises(UserError):
        load_image(png(paint(disc()), "BMP"))


def test_truncated_file():
    with pytest.raises(UserError) as e:
        load_image(png(textured(1, (99, 99, 99), 20))[:20000])
    assert e.value.code == "corrupt_image"


def test_too_many_pixels_is_refused_before_decoding(monkeypatch):
    bomb = png(np.zeros((9000, 9000), np.uint8))
    assert len(bomb) < 200_000
    monkeypatch.setattr(Image.Image, "load", lambda *_: pytest.fail("the image was decoded"))
    with pytest.raises(UserError) as e:
        load_image(bomb)
    assert e.value.code == "image_too_large"


def test_webp_has_half_the_pixel_limit():
    grey = np.zeros((4600, 4600), np.uint8)  # 21 megapixels
    assert load_image(png(grey)).original_width == 4600
    with pytest.raises(UserError) as e:
        load_image(png(grey, "WEBP"))
    assert e.value.code == "image_too_large"


def test_large_photo_is_reduced_and_keeps_its_scale():
    img = load_image(png(np.zeros((1500, 3000, 3), np.uint8)))
    assert img.rgb.shape[1] == images.settings.working_side
    assert img.scale == 3000 / images.settings.working_side


def test_exif_rotation_is_applied():
    im = Image.fromarray(paint(disc()))
    exif = im.getexif()
    exif[0x0112] = 6
    img = load_image(png(paint(disc()), "JPEG", exif=exif))
    assert (img.original_width, img.original_height) == (H, W)


def test_large_sideways_jpeg_keeps_the_original_size():
    big = np.zeros((2400, 4000, 3), np.uint8)
    big[600:1200, 800:1600] = 255  # 480 000 px²
    exif = Image.new("RGB", (1, 1)).getexif()
    exif[0x0112] = 6
    img = load_image(png(big, "JPEG", exif=exif))
    assert (img.original_width, img.original_height) == (2400, 4000)
    assert img.rgb.shape[:2] == (1000, 600)
    white = (img.rgb[:, :, 0] > 127).sum() * img.scale**2
    assert white == pytest.approx(480_000, rel=0.01)


def test_mask_round_trip_and_mismatch():
    m = disc()
    assert (load_mask(encode_mask(m), (H, W)) == m).all()
    with pytest.raises(UserError) as e:
        load_mask(encode_mask(m), (W, H))
    assert e.value.code == "mask_mismatch"


@pytest.mark.parametrize("name, limit", [("leaf", 0.015), ("coin", 0.015), ("toast", 0.015),
                                         ("washer", 0.015), ("lake", 0.08)])
def test_bundled_examples_against_their_true_area(name, limit):
    index = {e["id"]: e for e in json.loads((examples_dir() / "index.json").read_text("utf-8"))}
    e = index[name]
    s = segment(load_image((examples_dir() / e["file"]).read_bytes()))
    assert math.isclose(s.mask.sum(), e["true_area_px2"], rel_tol=limit)
