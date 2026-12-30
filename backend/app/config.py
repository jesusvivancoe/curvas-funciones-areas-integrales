"""Runtime configuration, read once from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass, field


def _int(name: str, default: int) -> int:
    raw = os.getenv(name, "").strip()
    return int(raw) if raw else default


def _list(name: str, default: str) -> list[str]:
    return [v.strip().rstrip("/") for v in os.getenv(name, default).split(",") if v.strip()]


@dataclass(frozen=True)
class Settings:
    # Browsers on these origins may call the API. Same-origin deployments need none.
    cors_origins: list[str] = field(
        default_factory=lambda: _list("CORS_ORIGINS", "http://localhost:5173")
    )
    max_upload_bytes: int = field(
        default_factory=lambda: _int("MAX_UPLOAD_MB", 10) * 1024 * 1024
    )
    max_image_pixels: int = field(
        default_factory=lambda: _int("MAX_IMAGE_MEGAPIXELS", 40) * 1_000_000
    )
    # Longest side used for the computation. Larger photos are downscaled.
    working_side: int = field(default_factory=lambda: _int("WORKING_SIDE", 1000))
    rate_limit_per_minute: int = field(
        default_factory=lambda: _int("RATE_LIMIT_PER_MINUTE", 30)
    )
    # How many reverse proxies in front of the app append to X-Forwarded-For.
    # 0 means the header is ignored, because clients can forge it.
    trusted_proxies: int = field(default_factory=lambda: _int("TRUSTED_PROXIES", 0))
    max_concurrent_jobs: int = field(default_factory=lambda: _int("MAX_CONCURRENT_JOBS", 2))
    static_dir: str = field(default_factory=lambda: os.getenv("STATIC_DIR", ""))
    examples_dir: str = field(default_factory=lambda: os.getenv("EXAMPLES_DIR", ""))


settings = Settings()
