"""Request limits as plain ASGI middleware."""

from __future__ import annotations

import json
import time
from collections import deque

from app.config import settings


async def _reply(send, status: int, code: str, message: str, headers=()) -> None:
    body = json.dumps({"error": {"code": code, "message": message}}).encode()
    await send({"type": "http.response.start", "status": status, "headers": [
        (b"content-type", b"application/json"), (b"content-length", str(len(body)).encode()),
        *headers]})
    await send({"type": "http.response.body", "body": body})


class _TooLarge(Exception):
    pass


class BodyLimit:
    """Reject large bodies early, also when Content-Length is missing or false."""

    def __init__(self, app, max_bytes: int):
        self.app, self.max = app, max_bytes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        message = f"El archivo pesa más de {settings.max_upload_bytes // 1024 // 1024} MB."
        declared = dict(scope["headers"]).get(b"content-length", b"0")
        if not declared.isdigit() or int(declared) > self.max:
            return await _reply(send, 413, "file_too_large", message)
        seen, started, exceeded = 0, False, False

        async def limited():
            nonlocal seen, exceeded
            msg = await receive()
            seen += len(msg.get("body", b""))
            if seen > self.max:
                exceeded = True
                raise _TooLarge
            return msg

        async def tracked(msg):
            nonlocal started
            if exceeded and not started:
                return  # the framework's own error reply: ours goes out below
            started = started or msg["type"] == "http.response.start"
            await send(msg)

        try:
            await self.app(scope, limited, tracked)
        except _TooLarge:
            pass
        if exceeded and not started:
            await _reply(send, 413, "file_too_large", message)


class RateLimit:
    """Sliding window per client, for POST requests. In memory, so per process."""

    def __init__(self, app, per_minute: int):
        self.app, self.per_minute = app, per_minute
        self.hits: dict[str, deque[float]] = {}

    @staticmethod
    def client(scope) -> str:
        if settings.trusted_proxies > 0:
            forwarded = dict(scope["headers"]).get(b"x-forwarded-for", b"").decode("latin-1")
            hops = [h.strip() for h in forwarded.split(",") if h.strip()]
            if hops:  # the last entries were written by proxies we trust
                return hops[-min(settings.trusted_proxies, len(hops))]
        return (scope.get("client") or ("unknown",))[0]

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] != "POST" or self.per_minute <= 0:
            return await self.app(scope, receive, send)
        now = time.monotonic()
        if len(self.hits) > 5000:
            self.hits = {k: v for k, v in self.hits.items() if v and v[-1] > now - 60}
        q = self.hits.setdefault(self.client(scope), deque())
        while q and q[0] <= now - 60:
            q.popleft()
        if len(q) >= self.per_minute:
            wait = str(int(61 - (now - q[0]))).encode()
            return await _reply(send, 429, "too_many_requests",
                                "Demasiadas solicitudes. Espera un momento y reintenta.",
                                [(b"retry-after", wait)])
        q.append(now)
        await self.app(scope, receive, send)
