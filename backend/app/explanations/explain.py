"""Describe the calculation that was actually made, in Spanish.

Every number and formula below is read from the measurement. Nothing here
computes a new result, so the text cannot drift from the calculation.
Text between dollar signs is LaTeX and is typeset by the frontend.
"""

from __future__ import annotations

from app.mathematics.symbolic import BREAK, num, wrapped

CARD_CM2 = 8.56 * 5.398  # ISO/IEC 7810 ID-1 bank card


def _tex_int(x: float) -> str:
    """Integer with thin spaces between thousands: 150\\,057."""
    return f"{x:,.0f}".replace(",", r"\,")


def _tex_sig(x: float) -> str:
    """Readable number with about three significant digits."""
    a = abs(x)
    if a >= 1000:
        return _tex_int(x)
    return f"{x:.1f}" if a >= 100 else f"{x:.2f}" if a >= 1 or a == 0 else f"{x:.3g}"


def px2(x: float) -> str:
    return rf"${_tex_int(x)}\ \text{{px}}^2$"


def _names(axis: str) -> tuple[str, str, str, str]:
    """variable, upper curve, lower curve, limits"""
    return ("x", "f", "g", "ab") if axis == "x" else ("y", "r", "l", "cd")


def integral_latex(integral: dict) -> dict:
    """LaTeX for the general statement and for each piece."""
    t, f, g, lim = _names(integral["axis"])
    pieces = integral["pieces"]
    single = len(pieces) == 1
    total = _tex_int(integral["area"])
    if single:
        general = (rf"A \approx \int_{{{lim[0]}}}^{{{lim[1]}}} "
                   rf"\bigl({f}({t}) - {g}({t})\bigr)\,d{t}")
    else:
        general = (rf"A \approx \sum_{{k=1}}^{{{len(pieces)}}} "
                   rf"\int_{{{lim[0]}_k}}^{{{lim[1]}_k}} "
                   rf"\bigl({f}_k({t}) - {g}_k({t})\bigr)\,d{t}")
    out = []
    for i, p in enumerate(pieces, start=1):
        k = "" if single else f"_{{{i}}}"
        half, mid = num(p["half"]), num(p["mid"])
        primitive = p["antiderivative_latex"]
        if primitive:
            primitive = primitive.replace(BREAK, r" \\ &\qquad{}")
        value = _tex_int(p["area"])
        out.append({
            "upper": wrapped(f"{f}{k}", p["upper"]["latex"]),
            "lower": wrapped(f"{g}{k}", p["lower"]["latex"]),
            "limits": rf"{lim[0]}{k} = {num(p['a'], 1)},\quad {lim[1]}{k} = {num(p['b'], 1)}",
            "substitution": rf"u = \dfrac{{{t} - {mid}}}{{{half}}},\qquad d{t} = {half}\,du",
            "integral": rf"A{k} = {half}\int_{{-1}}^{{1}} \bigl({f}{k} - {g}{k}\bigr)\,du",
            "evaluation": (
                rf"\begin{{aligned}} A{k} &= {half}\,\Bigl[{primitive}\Bigr]_{{-1}}^{{1}} \\ "
                rf"&\approx {value} \end{{aligned}}"
                if primitive else
                rf"A{k} = {half}\int_{{-1}}^{{1}} \bigl({f}{k} - {g}{k}\bigr)\,du \approx {value}"
            ),
        })
    return {"general": general, "with_result": rf"{general} \approx {total}\ \text{{px}}^2",
            "pieces": out}


def _curve_words(c: dict) -> str:
    if c["kind"] == "arc":
        return "un arco de elipse"
    if c["kind"] == "lines":
        return f"{c['segments']} segmentos rectos unidos"
    return {0: "una recta horizontal", 1: "una recta"}.get(
        c["degree"], f"un polinomio de grado ${c['degree']}$")


def explain(m: dict, width: int, height: int, latex: dict, physical: dict | None) -> dict:
    return {
        "math": _math(m, width, height, latex, physical),
        "simple": _simple(m, physical),
    }


def _step(title: str, text: str, formulas: list[str] | None = None) -> dict:
    return {"title": title, "text": text, "latex": formulas or []}


def _method(m: dict, name: str) -> dict:
    return next(x for x in m["methods"] if x["id"] == name)


def _math(m: dict, width: int, height: int, latex: dict, physical: dict | None) -> list[dict]:
    integral, region = m["integral"], m["region"]
    pieces, axis = integral["pieces"], integral["axis"]
    t, f, g, _ = _names(axis)
    k = len(pieces)
    i = max(range(k), key=lambda n: pieces[n]["area"])
    main, tex = pieces[i], latex["pieces"][i]
    sides = ("superior", "inferior") if axis == "x" else ("derecho", "izquierdo")
    (x0, x1), (y0, y1) = region["x"], region["y"]

    steps = [_step(
        "Plano de coordenadas",
        rf"La foto mide ${width} \times {height}$ píxeles. El origen está en su esquina inferior "
        "izquierda y cada píxel es un cuadrado de lado $1$. La región ocupa "
        rf"${num(x0, 1)} \le x \le {num(x1, 1)}$ y ${num(y0, 1)} \le y \le {num(y1, 1)}$.",
    )]

    if k == 1:
        reason = "" if axis == "x" else (
            " Los cortes verticales cruzan esta forma de manera más complicada, por eso se "
            "integra respecto de $y$.")
        steps.append(_step(
            "Límites de integración",
            f"Cada corte {'vertical' if axis == 'x' else 'horizontal'} atraviesa la región una "
            f"sola vez, así que basta un par de funciones, ${f}$ y ${g}$.{reason} Los límites son "
            "el primer y el último corte que la tocan:",
            [tex["limits"]],
        ))
    else:
        reasons = []
        if region["holes"]:
            n = region["holes"]
            reasons.append(f"tiene {n} hueco{'s' if n > 1 else ''}")
        if region["components"] > 1:
            reasons.append(f"está formada por {region['components']} partes separadas")
        reasons.append("algunos cortes la atraviesan más de una vez o su borde da un salto")
        steps.append(_step(
            "División de la región",
            f"Un solo par de funciones no puede describir esta forma: {' y '.join(reasons)}. Se "
            f"divide en ${k}$ piezas, cada una entre sus propias curvas, que cubren el "
            rf"${100 * integral['coverage']:.1f}\,\%$ de la selección. A continuación se "
            f"desarrolla la más grande, la pieza ${i + 1}$, con límites",
            [tex["limits"]],
        ))

    how = ("se conserva la fórmula más simple que lo sigue bien" if integral["degree"] is None
           else f"se usan polinomios de grado ${integral['degree']}$, como pediste")
    steps.append(_step(
        "Funciones del borde",
        f"El borde se mide en cada corte y se ajusta por mínimos cuadrados; {how}. El borde "
        f"{sides[0]} es {_curve_words(main['upper'])} y el {sides[1]}, "
        f"{_curve_words(main['lower'])}. Para que los coeficientes sean legibles se usa la "
        f"variable $u$, que va de $-1$ a $1$:",
        [tex["substitution"], tex["upper"], tex["lower"]],
    ))
    steps.append(_step(
        "La integral",
        f"Cada corte mide ${f} - {g}$. El área es la suma de todos los cortes entre los límites:",
        [latex["general"], tex["integral"]],
    ))
    how = ("La integral se parte donde cambia algún segmento recto y se suman los resultados."
           if main["antiderivative_latex"] is None else
           "Se busca la primitiva y se evalúa en los extremos (regla de Barrow).")
    quadrature = sum(p["area_quadrature"] for p in pieces)
    steps.append(_step(
        "Evaluación",
        f"{how} Una integración numérica independiente da {px2(quadrature)} para toda la región, "
        f"frente a {px2(integral['area'])} de la fórmula.",
        [tex["evaluation"]] + ([latex["with_result"]] if k > 1 else []),
    ))
    rmse = max(max(p["upper"]["rmse"], p["lower"]["rmse"]) for p in pieces)
    diff = abs(_method(m, "curves")["difference_percent"])
    steps.append(_step(
        "Calidad del ajuste",
        "Las curvas son una aproximación, no el contorno exacto. Su mayor desviación típica es "
        rf"de ${rmse:.1f}$ px, y la zona entre ellas y el borde medido suma el "
        rf"${integral['mismatch_percent']:.1f}\,\%$ del área. El total difiere del conteo de "
        rf"píxeles en un ${diff:.2f}\,\%$; esa cifra es tan pequeña en parte porque los mínimos "
        "cuadrados compensan los errores a ambos lados del borde.",
    ))
    strips, simpson, green = (_method(m, n) for n in ("strips", "simpson", "green"))
    steps.append(_step(
        "Comprobación con otros métodos",
        f"El conteo de píxeles da {px2(m['area_px2'])}; ${strips['detail']['n']}$ franjas "
        f"verticales, {px2(strips['area'])}; la regla de Simpson, {px2(simpson['area'])}; y el "
        f"teorema de Green, {px2(green['area'])}. Todos miden la misma selección: su coincidencia "
        "comprueba la aritmética, no el contorno.",
        [r"A = \sum_{i,j} M_{ij} \approx \sum_{i=1}^{n} h(x_i)\,\Delta x",
         r"A = \frac12 \oint x\,dy - y\,dx"],
    ))
    if physical:
        un = physical["unit"]
        ratio = f"{physical['pixels_per_unit']:.4g}"
        steps.append(_step(
            "Unidades reales",
            rf"La referencia de ${_tex_sig(physical['reference_length'])}$ {un} mide "
            f"${physical['reference_px']:.1f}$ px en la foto, es decir, ${ratio}$ px por {un}. "
            "Las áreas se dividen entre el cuadrado de esa proporción:",
            [rf"A = \frac{{{_tex_int(m['area_px2'])}}}{{{ratio}^2}} "
             rf"\approx {_tex_sig(physical['area'])}\ \text{{{un}}}^2"],
        ))
    return steps


def _simple(m: dict, physical: dict | None) -> list[dict]:
    integral, region = m["integral"], m["region"]
    pieces = integral["pieces"]
    strips = _method(m, "strips")
    n = strips["detail"]["n"]
    width = (region["x"][1] - region["x"][0]) / n
    finest = m["strip_series"][-1] if m["strip_series"] else {"n": n, "area": strips["area"]}

    def number(x: float) -> str:
        return f"${_tex_int(x)}$"

    steps = [
        _step(
            "Cúbrelo con cuadraditos",
            "Tu foto es una hoja llena de cuadraditos llamados píxeles. Contamos los que quedan "
            f"dentro del contorno: {number(m['area_px2'])}. Ese conteo es el área.",
        ),
        _step(
            "Córtalo como un pan",
            f"Contar de uno en uno es lento, así que cortamos la forma en ${n}$ rebanadas de "
            f"${width:.1f}$ píxeles de ancho. Medimos la altura de cada una, la multiplicamos "
            f"por el ancho y sumamos todo: {number(strips['area'])}.",
        ),
        _step(
            "Haz rebanadas más finas",
            "Las rebanadas gruesas dejan escaloncitos en el borde. Con "
            f"${finest['n']}$ rebanadas la suma da {number(finest['area'])}. Una integral es esa "
            "misma suma cuando las rebanadas son tan finas que los escalones desaparecen:",
            [r"\underbrace{\int_a^b}_{\text{suma}}\ \underbrace{h(x)}_{\text{altura}}\ "
             r"\underbrace{dx}_{\text{ancho}}"],
        ),
    ]
    if len(pieces) == 1:
        p = pieces[0]
        ends = ("arriba", "abajo") if integral["axis"] == "x" else ("la derecha", "la izquierda")
        verdict = ("Es un dibujo muy bueno de tu forma, no una copia perfecta."
                   if integral["mismatch_percent"] <= 3 else
                   "Tu forma tiene un borde difícil, así que es solo un dibujo aproximado.")
        steps.append(_step(
            "Dibuja el borde con una fórmula",
            f"Buscamos líneas sencillas que sigan el borde: {_curve_words(p['upper'])} por "
            f"{ends[0]} y {_curve_words(p['lower'])} por {ends[1]}. El espacio entre ellas mide "
            f"{number(integral['area'])}. {verdict}",
        ))
    else:
        steps.append(_step(
            "Resuélvelo como un rompecabezas",
            "Esta forma es demasiado enredada para una sola fórmula. La partimos en "
            f"${len(pieces)}$ piezas más fáciles, calculamos el área de cada una y las sumamos: "
            f"{number(integral['area'])}.",
        ))
    lo, hi = m["edge_range_px2"]
    steps.append(_step(
        "¿Qué tan seguros estamos?",
        "Si el contorno fallara por un solo cuadradito en toda la orilla, el área estaría entre "
        f"{number(lo)} y {number(hi)}. Un contorno cuidadoso importa más que una fórmula "
        "elegante.",
    ))
    if physical:
        un = physical["unit"]
        cards = physical["area_cm2"] / CARD_CM2
        compare = (f" Es unas ${_tex_sig(cards)}$ veces el tamaño de una tarjeta bancaria."
                   if 0.1 <= cards <= 500 else "")
        steps.append(_step(
            "¿Cuánto mide de verdad?",
            f"Nos dijiste que una línea de la foto mide "
            f"${_tex_sig(physical['reference_length'])}$ {un}. Con eso sabemos cuánto mide cada "
            f"cuadradito, y el área es de unos ${_tex_sig(physical['area'])}$ {un}²."
            f"{compare}",
        ))
    return steps
