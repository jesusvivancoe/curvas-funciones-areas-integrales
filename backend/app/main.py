"""Curvas, funciones, áreas e integrales API. Run with: uvicorn app.main:app"""

from __future__ import annotations

import logging
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app import __version__
from app.api.limits import BodyLimit, RateLimit
from app.api.routes import router
from app.config import settings
from app.errors import UserError

log = logging.getLogger("curvas-funciones-areas-integrales")

app = FastAPI(
    title="Curvas, funciones, áreas e integrales API",
    version=__version__,
    description="De una foto a una integral. Las imágenes se procesan en memoria y se descartan.",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
)
app.include_router(router)


def _error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status)


@app.exception_handler(UserError)
async def user_error(_: Request, exc: UserError) -> JSONResponse:
    return _error(exc.status, exc.code, exc.message)


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    fields = ", ".join(sorted({str(e["loc"][-1]) for e in exc.errors()}))
    return _error(422, "bad_parameter", f"Falta o no es válido: {fields}.")


@app.exception_handler(Exception)
async def unexpected(request: Request, exc: Exception) -> JSONResponse:
    # Type and route only: messages could contain data from the upload.
    log.error("Unhandled %s in %s", type(exc).__name__, request.url.path)
    return _error(500, "internal", "Algo falló en el servidor. Inténtalo de nuevo.")


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Frame-Options"] = "DENY"
    if request.method == "POST":
        response.headers["Cache-Control"] = "no-store"
    return response


app.add_middleware(GZipMiddleware, minimum_size=2000)
# Room for the image, a mask and the form fields.
app.add_middleware(BodyLimit, max_bytes=settings.max_upload_bytes + 3 * 1024 * 1024)
app.add_middleware(RateLimit, per_minute=settings.rate_limit_per_minute)
# Added last so it is outermost: error replies from the limits also carry CORS headers.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

if settings.static_dir and Path(settings.static_dir).is_dir():
    app.mount("/", StaticFiles(directory=settings.static_dir, html=True), name="web")
