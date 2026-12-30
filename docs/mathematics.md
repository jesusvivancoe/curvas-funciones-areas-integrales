# Mathematics

The selection is a grid of unit squares. The origin is the bottom-left corner of the photo and y points up. Large photos are reduced to 1000 px on the long side, and results are converted back to pixels of the original.

## Five methods

| Method | Formula | What it shows |
|---|---|---|
| Pixel count | A = Σ Mᵢⱼ | The reference value |
| Vertical strips | A ≈ Σ h(xᵢ) Δx, midpoint rule | A Riemann sum |
| Simpson | Composite rule on h(x) | Numerical integration |
| Green's theorem | A = ½ ∮ x dy − y dx on the marching-squares outline | Area from the boundary only |
| Fitted curves | A ≈ ∫ (f − g) dx, exact with SymPy | The equation |

h(x) is the total length of the vertical slice at x, so strips and Simpson work for any shape, also with holes. This is Fubini's theorem applied to the double integral of 1 over the region.

All five measure the same selection. Their agreement checks the arithmetic. It says nothing about the quality of the outline.

## From an outline to functions

**Splitting.** A sweep goes through the slices. While each slice is one interval, the region is bounded by one f and one g. Where the region splits, merges or its edge jumps, a new piece starts, and A ≈ Σₖ ∫ (fₖ − gₖ) dx. The sweep runs along x and along y, and the direction with fewer pieces is used, with preference for x. With horizontal slices the integral is ∫ (r(y) − l(y)) dy.

**Fitting.** Each edge is fitted by least squares in u = (x − m)/L, which runs from −1 to 1:

- polynomials,
- elliptical arcs, c₀ + c₁u + c₂√(1 − u²),
- joined straight segments, up to six.

The simplest candidate with an RMS error under max(0.7 px, 0.5 % of the height) is used. If there is none, the most accurate one is used, with a small penalty for complexity.

**Integrating.** Coefficients are rounded to 0.01 px before the calculation, so the formula on screen is the one that was integrated. SymPy integrates it exactly and SciPy's quadrature checks the value.

## Reading the errors

**A close total does not prove a good fit.** Least squares with a constant term makes the errors cancel, so the area can match while the curve misses the edge. The app therefore reports the RMS deviation and the *mismatch*: the area between the fitted curves and the measured edges. Above 4 % it shows a warning.

**One-pixel range.** The selection is eroded and dilated by one pixel, and both areas are reported. It shows how much the outline matters.

**Real units.** A_real = A_px · (length / reference in px)². The range combines the one-pixel range with an error of 1.5 px at each end of the reference, in the worst case.

**Very intricate selections**, such as foliage, are smoothed only for the fit. The pixel count always uses the original selection, and a warning tells you.
