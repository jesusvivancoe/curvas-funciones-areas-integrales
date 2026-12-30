"""Exact integration of the fitted curves with SymPy, and their LaTeX."""

from __future__ import annotations

from functools import lru_cache

import sympy as sp

from app.mathematics.fitting import Curve

U = sp.Symbol("u", real=True)
BREAK = "\n"  # marks where a long sum may continue on the next line


@lru_cache(maxsize=64)
def _antiderivative(kind: str, power: int = 0) -> sp.Expr:
    f = sp.sqrt(1 - U**2) if kind == "root" else U**power
    return sp.integrate(f, U)


def _terms(curve: Curve, segment: int = 0) -> list[tuple[float, str, int]]:
    if curve.kind == "poly":
        return [(float(c), "power", i) for i, c in enumerate(curve.coef)]
    if curve.kind == "arc":
        c = curve.coef
        return [(float(c[0]), "power", 0), (float(c[1]), "power", 1), (float(c[2]), "root", 0)]
    a, b = curve.coef[segment]
    return [(float(a), "power", 0), (float(b), "power", 1)]


def integrate_curve(curve: Curve) -> sp.Expr:
    """Exact value of the integral of `curve` over [-1, 1].

    Coefficients have two decimals, so they are exact rationals here and the
    only irrational that can appear is pi (from the square root).
    """
    total = sp.Integer(0)
    limits = list(zip(curve.knots[:-1], curve.knots[1:], strict=True))
    for i, (a, b) in enumerate(limits):
        ra, rb = sp.Rational(f"{a:.4f}"), sp.Rational(f"{b:.4f}")
        for c, kind, p in _terms(curve, i):
            if c:
                prim = _antiderivative(kind, p)
                total += sp.Rational(f"{c:.2f}") * (prim.subs(U, rb) - prim.subs(U, ra))
    return total


def num(x: float, decimals: int = 2) -> str:
    s = f"{x:.{decimals}f}"
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


TERMS_PER_LINE = 5


def wrapped(name: str, body: str) -> str:
    """`name = body`, broken into lines the way a LaTeX author would."""
    parts = body.split(BREAK)
    if len(parts) == 1:
        return f"{name} = {body}"
    return (r"\begin{aligned} " + f"{name} ={{}}& "
            + r" \\ &{}".join(parts) + r" \end{aligned}")


def _sum(terms: list[tuple[float, str]]) -> str:
    out = ""
    used = 0
    for c, body in terms:
        if abs(c) < 0.005:
            continue
        mag = num(abs(c))
        text = body if (mag == "1" and body) else f"{mag}\\,{body}" if body else mag
        if used and used % TERMS_PER_LINE == 0:
            out += BREAK
        used += 1
        out += (" - " if c < 0 else " + ") + text if out else ("-" if c < 0 else "") + text
    return out or "0"


def _power(i: int) -> str:
    return "" if i == 0 else "u" if i == 1 else f"u^{{{i}}}"


def curve_latex(curve: Curve) -> str:
    def body(segment: int) -> str:
        return _sum(
            [(c, r"\sqrt{1-u^2}" if k == "root" else _power(p))
             for c, k, p in _terms(curve, segment)]
        )

    if curve.kind != "lines":
        return body(0)
    rows = [
        f"{body(i)} & {num(a, 3)} \\le u {'<' if i < len(curve.coef) - 1 else chr(92) + 'le'} "
        f"{num(b, 3)}"
        for i, (a, b) in enumerate(zip(curve.knots[:-1], curve.knots[1:], strict=True))
    ]
    return r"\begin{cases}" + r" \\ ".join(rows) + r"\end{cases}"


def height_antiderivative_latex(hi: Curve, lo: Curve) -> str | None:
    """LaTeX of a primitive of hi - lo. None when an edge is made of segments."""
    if "lines" in (hi.kind, lo.kind):
        return None
    acc: dict[tuple[str, int], float] = {}
    for sign, curve in ((1, hi), (-1, lo)):
        for c, kind, p in _terms(curve):
            acc[(kind, p)] = acc.get((kind, p), 0.0) + sign * c
    terms: list[tuple[float, str]] = []
    for (kind, p), c in sorted(acc.items()):
        if kind == "power":
            terms.append((c / (p + 1), _power(p + 1)))
        else:
            terms.append((c / 2, r"\left(u\sqrt{1-u^2} + \arcsin u\right)"))
    return _sum(terms)
