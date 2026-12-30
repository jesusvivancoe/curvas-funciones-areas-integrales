# Deployment

The project needs no secrets, keys or database.

## Option A: one service on Render (recommended)

[render.yaml](../render.yaml) describes one Docker service that serves the web app and the API at the same URL.

1. Sign in at <https://dashboard.render.com> with GitHub.
2. Choose **New → Blueprint**, select this repository and confirm.
3. Wait for the build and open the URL that Render shows.
4. Check it:

```bash
URL=https://your-service.onrender.com
curl --fail $URL/api/health
curl --fail -F image=@examples/leaf.jpg $URL/api/analyze | head -c 300
```

The free plan stops the service after 15 minutes without visits, and the next visit waits about a minute. The app tells the visitor. A paid plan avoids it.

Railway, Fly.io, Google Cloud Run or a server of your own can run the same `Dockerfile`. The container listens on `$PORT` (8000 by default), and the health check is `/api/health`.

## Option B: web app on Vercel, API on Render

1. Deploy the API as in option A.
2. In Vercel, import the repository with **Root Directory** `frontend`.
3. Add the variable `VITE_API_URL` with the URL of the API, without a final slash, and deploy.
4. In Render, add `CORS_ORIGINS` with the exact URL of the Vercel site, for example `https://integralvision.vercel.app`.

`VITE_API_URL` is read during the build, so deploy again after changing it.

## Rate limit behind a proxy

`TRUSTED_PROXIES` says how many proxies in front of the app add an address to `X-Forwarded-For`. With 0 the header is ignored and all visitors behind the same proxy share `RATE_LIMIT_PER_MINUTE`, which is why the blueprint raises that value.

To limit each visitor separately, find out how many addresses your host appends and set that number. Do not guess: a number that is too high lets clients forge their address, and one that is too low still groups visitors.

## Memory

Peaks measured on Linux with one job at a time, for the complete analysis with a figure:

| Image | Peak |
|---|---|
| JPEG, 40 megapixels | 253 MB |
| PNG, 40 megapixels | 432 MB |
| WEBP, 24 megapixels | 496 MB |

The blueprint allows one job at a time and 32 megapixels (16 for WEBP) to fit in the 512 MB of the free plan.
