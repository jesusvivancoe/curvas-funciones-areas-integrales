"""Draw the demo images. They are synthetic, so their true area is known.

Run from the repository root: python backend/scripts/generate_examples.py
"""

from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np

OUT = Path(__file__).resolve().parents[2] / "examples"
W, H, SS = 1000, 750, 3
Y, X = (np.mgrid[0 : H * SS, 0 : W * SS] + 0.5) / SS


def noise(sigma: float, seed: int) -> np.ndarray:
    r = np.random.default_rng(seed)
    n = cv2.GaussianBlur(r.standard_normal((H, W)).astype(np.float32), (0, 0), sigma)
    n = (n - n.mean()) / n.std()
    return cv2.resize(n, (W * SS, H * SS), interpolation=cv2.INTER_LINEAR)


def flat(rgb) -> np.ndarray:
    return np.ones((H * SS, W * SS, 3), np.float32) * np.array(rgb, np.float32)


def shade(img: np.ndarray, amount: np.ndarray) -> np.ndarray:
    return img + amount[..., None]


def over(base: np.ndarray, top: np.ndarray, m: np.ndarray) -> np.ndarray:
    return np.where(m[..., None], top, base)


def shadow(img: np.ndarray, m: np.ndarray, dx: int, dy: int, sigma: float, k: float) -> np.ndarray:
    s = np.roll(m.astype(np.float32), (dy * SS, dx * SS), (0, 1))
    s = cv2.GaussianBlur(s, (0, 0), sigma * SS)
    return img * (1 - k * s[..., None])


def paper(rgb, seed: int) -> np.ndarray:
    return shade(flat(rgb), 1.6 * noise(1.2, seed) + 1.5 * noise(140, seed + 1))


def save(name: str, img: np.ndarray, m: np.ndarray, quality: int = 88) -> tuple[str, float]:
    small = cv2.resize(np.clip(img, 0, 255).astype(np.uint8), (W, H), interpolation=cv2.INTER_AREA)
    file = f"{name}.jpg"
    cv2.imwrite(str(OUT / file), cv2.cvtColor(small, cv2.COLOR_RGB2BGR),
                [cv2.IMWRITE_JPEG_QUALITY, quality])
    # Coverage of a 3x supersampled grid: within about 0.01 % of the geometry.
    return file, round(float(m.sum()) / SS**2, 1)


def ruler(img: np.ndarray, x: float, y: float, px_per_cm: float, cms: int) -> np.ndarray:
    m = (X > x - 12) & (X < x + cms * px_per_cm + 12) & (Y > y) & (Y < y + 58)
    img = over(shadow(img, m, 2, 4, 5, 0.25), flat((222, 196, 120)), m)
    small = img.astype(np.float32).copy()
    for i in range(cms * 10 + 1):
        length = 26 if i % 10 == 0 else 19 if i % 5 == 0 else 12
        cx = int((x + i * px_per_cm / 10) * SS)
        cv2.line(small, (cx, int(y * SS)), (cx, int((y + length) * SS)), (70, 55, 30), SS)
        if i % 10 == 0:
            cv2.putText(small, str(i // 10), (cx - 6 * SS, int((y + 50) * SS)),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6 * SS, (70, 55, 30), int(1.5 * SS),
                        cv2.LINE_AA)
    return small


def leaf():
    c, s = np.cos(-0.12), np.sin(-0.12)
    u = ((X - 500) * c + (Y - 370) * s) / 350
    v = (-(X - 500) * s + (Y - 370) * c) / 350
    inside = np.clip(1 - u * u, 0, None)
    top = 0.46 * inside**0.8 * (1 - 0.28 * u)
    bottom = 0.40 * inside**0.8 * (1 - 0.34 * u)
    m = (np.abs(u) < 1) & (v > -top) & (v < bottom)
    vein = np.exp(-((v / 0.011) ** 2))
    side = np.abs(((np.abs(v) * 1.15 - u) * 7.5) % 1 - 0.5)
    vein = np.maximum(vein, 0.55 * np.exp(-((side / 0.045) ** 2)))
    body = flat((74, 128, 58)) + 26 * vein[..., None] * np.array([1.4, 1.2, 0.9])
    body = shade(body, 5 * noise(5, 3) + 7 * noise(60, 4) - 14 * u)
    img = over(shadow(paper((240, 240, 236), 1), m, 5, 9, 9, 0.12), body, m)
    return save("leaf", img, m)


def coin():
    r = np.hypot(X - 430, Y - 330)
    m = r < 210
    lx = (X - 430) * -0.5 + (Y - 330) * -0.8
    body = shade(flat((186, 141, 62)), 0.10 * lx + 4 * noise(2, 8))
    rim = np.exp(-(((r - 190) / 5) ** 2))
    body = shade(body, rim * 0.22 * lx)
    ang = np.arctan2(Y - 330, X - 430)
    star = r < 95 * (0.72 + 0.28 * np.cos(5 * ang + np.pi / 2))
    body = shade(body, np.where(star, 22.0, 0.0))
    img = shadow(paper((86, 104, 122), 5), m, 6, 9, 8, 0.4)
    img = ruler(over(img, body, m), 160, 640, 140, 5)
    return save("coin", img, m)


def sandwich():
    pts = np.array([[190, 590], [815, 560], [430, 130]], np.float64)
    raster = np.zeros((H * SS, W * SS), np.uint8)
    cv2.fillPoly(raster, [np.round((pts * SS - 0.5) * 64).astype(np.int32)], 1, shift=6)
    m = raster.astype(bool)
    depth = cv2.distanceTransform(raster, cv2.DIST_L2, 5) / SS
    crumb = flat((228, 190, 134)) + 7 * noise(3, 11)[..., None] + 6 * noise(25, 12)[..., None]
    crust = flat((166, 104, 50)) + 7 * noise(4, 13)[..., None]
    k = np.clip((depth - 9) / 7, 0, 1)[..., None]
    img = over(shadow(paper((60, 92, 112), 14), m, 6, 10, 9, 0.4), crust * (1 - k) + crumb * k, m)
    return save("toast", img, m)


def lake():
    dx, dy = X - 500, (Y - 380) * 1.18
    a, r = np.arctan2(dy, dx), np.hypot(dx, dy)
    edge = (225 + 46 * np.cos(2 * a + 0.5) + 26 * np.sin(3 * a - 0.4) + 13 * np.cos(5 * a)
            + 6 * np.sin(9 * a + 1) + 3 * np.sin(17 * a))
    m = r < edge
    field = noise(45, 21)
    land = flat((116, 132, 70)) + field[..., None] * np.array([16, 9, 8])
    land = shade(land, 9 * noise(3, 22) + 6 * noise(1, 23))
    land = over(land, flat((178, 158, 104)) + 8 * noise(6, 24)[..., None], noise(60, 25) > 1.15)
    beach = np.exp(-(((r - edge) / 9) ** 2))[..., None]
    land = land * (1 - 0.6 * beach) + np.array([205, 190, 150]) * 0.6 * beach
    water = shade(flat((38, 84, 112)), np.clip((edge - r) * -0.10, -18, 0) + 2.5 * noise(4, 26))
    return save("lake", over(land, water, m), m, 85)


def washer():
    r = np.hypot(X - 500, Y - 375)
    m = (r < 250) & (r > 112)
    ang = np.arctan2(Y - 375, X - 500)
    body = shade(flat((150, 156, 164)), 26 * np.cos(2 * ang + 0.8) + 5 * noise(1.5, 31))
    body = shade(body, 24 * np.exp(-(((r - 243) / 6) ** 2)) - 24 * np.exp(-(((r - 118) / 6) ** 2)))
    img = over(shadow(paper((238, 226, 214), 32), m, 5, 7, 6, 0.10), body, m)
    return save("washer", img, m)


ITEMS = [
    (leaf, "Leaf", "Hoja", "Curved edges, one pair of functions",
     "Bordes curvos, un par de funciones", None),
    (coin, "Coin and ruler", "Moneda y regla", "A circle with a real scale in cm",
     "Un círculo con escala real en cm",
     {"x0": 0.16, "y0": 640 / H, "x1": 0.86, "y1": 640 / H, "length": 5, "unit": "cm"}),
    (sandwich, "Toast", "Tostada", "Straight edges and a corner",
     "Bordes rectos y una esquina", None),
    (lake, "Lake from above", "Lago desde el aire", "A complex background",
     "Un fondo complejo", None),
    (washer, "Metal washer", "Arandela metálica", "A hole: the region is split",
     "Un hueco: la región se divide", None),
]


def main() -> None:
    OUT.mkdir(exist_ok=True)
    index = []
    for fn, en, es, note_en, note_es, scale in ITEMS:
        file, area = fn()
        index.append({
            "id": file.removesuffix(".jpg"), "file": file,
            "title": {"en": en, "es": es}, "note": {"en": note_en, "es": note_es},
            "width": W, "height": H, "true_area_px2": area, "scale": scale,
        })
        print(file, area)
    (OUT / "index.json").write_text(json.dumps(index, indent=2, ensure_ascii=False) + "\n", "utf-8")


if __name__ == "__main__":
    main()
