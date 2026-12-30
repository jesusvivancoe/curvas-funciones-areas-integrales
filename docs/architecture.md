# Architecture

```
Browser (React, TypeScript, Vite, Tailwind)
  │  1. POST /api/segment   photo                 → proposed mask, regions, warnings
  │  2. the person corrects the mask on a canvas (nothing is sent)
  │  3. POST /api/analyze   photo + mask + scale  → areas, equations, graph data, texts
  ▼
FastAPI
  api/           routes, response models, size and rate limits
  services/      pipeline, bundled examples, downloadable figure (Matplotlib)
  vision/        safe decoding, segmentation (OpenCV)
  mathematics/   regions, curve fitting, integration (NumPy, SciPy, SymPy)
  explanations/  texts in English and Spanish, built from the results
```

The API is stateless. It keeps no database, sessions or files, so it can be restarted or replicated at any time.

## Decisions

| Decision | Reason |
|---|---|
| Two calls instead of one | The person has to see the selection before anything is calculated. `/api/analyze` also works alone, and then its answer says `selection_verified: false` |
| Classical segmentation, no SAM | It runs on a free server with 512 MB, starts at once and is easy to explain. The manual tools cover what it misses. A model can be added as another strategy in `vision/segmentation.py` |
| One Docker image for API and web app | One URL, no CORS, one thing to deploy. Hosting them apart also works |
| Own SVG for the main graph, Recharts for the convergence chart | The main graph needs equal axes, the photo underneath, holes and strips |
| Strips are also computed in the browser | The slider answers at once. A test checks that they add up to exactly the sums of the backend |
| Explanations in the backend, in both languages | They sit next to the numbers they quote, and changing language needs no new request |

## Segmentation

In order, when nothing is indicated:

1. **Transparency**, if the file has it.
2. **Background distance**, if the border of the photo is uniform: distance in CIELAB to the border colour, with Otsu's threshold.
3. **GrabCut** otherwise, with a warning about the complex background.

A rectangle runs GrabCut inside it. Painting, erasing and tracing happen in the browser. If nothing is found, the editor opens empty for manual selection.

## Security and privacy

- The format is decided by the content. Only the PNG, JPEG and WEBP decoders are enabled, and the file name is never used.
- File size is limited while the body arrives, also without a `Content-Length`. Pixel dimensions are checked from the header, before decoding.
- The code writes no upload to disk. The form parser may spool a large one to an anonymous temporary file, which is closed and deleted as soon as it is read.
- Examples are looked up in an index, so a request cannot name a path.
- Work is bounded: concurrent jobs, requests per minute, and the number of pieces for intricate shapes.
- Errors return a code and a general message. Logs record the error type and the route, never the content.
- The container runs as a normal user. Docker Compose also makes its file system read-only.

The rate limit is kept in memory per process. With several replicas, use the limit of your proxy.
