"""Describe the calculation that was actually made.

Every number and formula below is read from the measurement. Nothing here
computes a new result, so the text cannot drift from the calculation.
"""

from __future__ import annotations

from app.mathematics.symbolic import num

CARD_CM2 = 8.56 * 5.398  # ISO/IEC 7810 ID-1 bank card


def n0(x: float) -> str:
    return f"{x:,.0f}"


def sig(x: float) -> str:
    """Readable number with about three significant digits."""
    if x == 0:
        return "0"
    a = abs(x)
    return f"{x:,.0f}" if a >= 1000 else f"{x:.1f}" if a >= 100 else f"{x:.2f}" if a >= 1 \
        else f"{x:.3g}"


def _tex_int(x: float) -> str:
    return f"{x:,.0f}".replace(",", r"{,}")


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
        value = _tex_int(p["area"])
        out.append({
            "upper": rf"{f}{k} = {p['upper']['latex']}",
            "lower": rf"{g}{k} = {p['lower']['latex']}",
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


def _curve_words(c: dict) -> tuple[str, str]:
    if c["kind"] == "arc":
        return "an elliptical arc", "un arco de elipse"
    if c["kind"] == "lines":
        return (f"{c['segments']} straight segments joined end to end",
                f"{c['segments']} segmentos rectos unidos")
    d = c["degree"]
    if d == 0:
        return "a horizontal line", "una recta horizontal"
    if d == 1:
        return "a straight line", "una recta"
    return f"a polynomial of degree {d}", f"un polinomio de grado {d}"


def explain(m: dict, width: int, height: int, latex: dict, physical: dict | None) -> dict:
    return {
        "math": _math(m, width, height, latex, physical),
        "simple": _simple(m, physical),
    }


def _step(title: tuple[str, str], text: tuple[str, str], formulas: list[str] | None = None) -> dict:
    return {
        "title": {"en": title[0], "es": title[1]},
        "text": {"en": text[0], "es": text[1]},
        "latex": formulas or [],
    }


def _method(m: dict, name: str) -> dict:
    return next(x for x in m["methods"] if x["id"] == name)


def _math(m: dict, width: int, height: int, latex: dict, physical: dict | None) -> list[dict]:
    integral, region = m["integral"], m["region"]
    pieces = integral["pieces"]
    axis = integral["axis"]
    t, f, g, lim = _names(axis)
    main_i = max(range(len(pieces)), key=lambda i: pieces[i]["area"])
    main, main_tex = pieces[main_i], latex["pieces"][main_i]
    up, low = _curve_words(main["upper"]), _curve_words(main["lower"])
    k = len(pieces)
    sides = (("top", "bottom"), ("superior", "inferior")) if axis == "x" else (
        ("right", "left"), ("derecho", "izquierdo"))
    slices = ("vertical", "vertical") if axis == "x" else ("horizontal", "horizontal")
    a, b = pieces[0]["a"], max(p["b"] for p in pieces)

    steps = [_step(
        ("Place the region on a plane", "Situar la región en un plano"),
        (f"The photo measures {width} × {height} pixels. The origin is its bottom-left corner, "
         "x grows to the right and y grows upwards, so one square unit is one pixel. "
         f"The selected region spans x from {num(region['x'][0], 1)} to "
         f"{num(region['x'][1], 1)} and y from {num(region['y'][0], 1)} to "
         f"{num(region['y'][1], 1)}.",
         f"La foto mide {width} × {height} píxeles. El origen es su esquina inferior izquierda, "
         "x crece hacia la derecha e y hacia arriba, así que una unidad cuadrada es un píxel. "
         f"La región seleccionada va de x = {num(region['x'][0], 1)} a "
         f"{num(region['x'][1], 1)} y de y = {num(region['y'][0], 1)} a "
         f"{num(region['y'][1], 1)}."),
    )]

    if k == 1:
        why_axis = ("", "") if axis == "x" else (
            " Vertical slices cross this shape in a more complicated way, so the integral runs "
            "along y.",
            " Los cortes verticales cruzan esta forma de manera más complicada, así que la "
            "integral se hace en y.")
        steps.append(_step(
            ("Find the limits", "Encontrar los límites"),
            (f"Each {slices[0]} slice crosses the region between one lower and one upper value, "
             f"so a single pair of functions is enough.{why_axis[0]} The limits are the first "
             f"and last slices that touch the region.",
             f"Cada corte {slices[1]} cruza la región entre un solo valor inferior y uno "
             f"superior, así que basta un par de funciones.{why_axis[1]} Los límites son el "
             "primer y el último corte que tocan la región."),
            [main_tex["limits"]],
        ))
    else:
        reasons_en, reasons_es = [], []
        if region["holes"]:
            reasons_en.append(f"it has {region['holes']} hole{'s' if region['holes'] > 1 else ''}")
            reasons_es.append(f"tiene {region['holes']} hueco{'s' if region['holes'] > 1 else ''}")
        if region["components"] > 1:
            reasons_en.append(f"it is made of {region['components']} separate parts")
            reasons_es.append(f"está formada por {region['components']} partes separadas")
        reasons_en.append("some slices cross it more than once or its edge jumps")
        reasons_es.append("algunos cortes la cruzan más de una vez o su borde da un salto")
        steps.append(_step(
            ("Split the region", "Dividir la región"),
            (f"One pair of functions cannot describe this shape: {', and '.join(reasons_en)}. "
             f"It was divided into {k} pieces, each bounded by its own two curves. Together they "
             f"cover {100 * integral['coverage']:.1f} % of the selection, between "
             f"{t} = {num(a, 1)} and {t} = {num(b, 1)}.",
             f"Un solo par de funciones no puede describir esta forma: {' y '.join(reasons_es)}. "
             f"Se dividió en {k} piezas, cada una limitada por sus dos curvas. Juntas cubren el "
             f"{100 * integral['coverage']:.1f} % de la selección, entre {t} = {num(a, 1)} y "
             f"{t} = {num(b, 1)}."),
            [main_tex["limits"]],
        ))

    which = ("", "") if k == 1 else (
        f" The largest piece (number {main_i + 1}) is shown here.",
        f" Aquí se muestra la pieza más grande (la número {main_i + 1}).")
    how = ("the simplest formula that follows the edge closely was kept",
           "se conservó la fórmula más simple que sigue bien el borde")
    if integral["degree"] is not None:
        how = (f"polynomials of degree {integral['degree']} were used, as you asked",
               f"se usaron polinomios de grado {integral['degree']}, como pediste")
    steps.append(_step(
        ("Describe the edges with functions", "Describir los bordes con funciones"),
        (f"The {sides[0][0]} and {sides[0][1]} edges were measured in every slice and fitted by "
         f"least squares; {how[0]}.{which[0]} The {sides[0][0]} edge is {up[0]} and the "
         f"{sides[0][1]} edge is {low[0]}. The variable u is {t} rescaled to run from -1 to 1, "
         "which keeps the coefficients readable.",
         f"Los bordes {sides[1][0]} e {sides[1][1]} se midieron en cada corte y se ajustaron por "
         f"mínimos cuadrados; {how[1]}.{which[1]} El borde {sides[1][0]} es {up[1]} y el "
         f"{sides[1][1]} es {low[1]}. La variable u es {t} reescalada para ir de -1 a 1, lo que "
         "mantiene legibles los coeficientes."),
        [main_tex["substitution"], main_tex["upper"], main_tex["lower"]],
    ))
    steps.append(_step(
        ("Write the integral", "Escribir la integral"),
        (f"The length of a slice is {f} - {g}. Adding all the slices between the limits gives "
         "the area.",
         f"La longitud de un corte es {f} - {g}. Sumar todos los cortes entre los límites da "
         "el área."),
        [latex["general"], main_tex["integral"]],
    ))
    lines = main["antiderivative_latex"] is None
    steps.append(_step(
        ("Evaluate it", "Evaluarla"),
        (("The straight segments were integrated one by one. " if lines else
          "The antiderivative is exact for the fitted curves (SymPy). ")
         + "A separate numerical quadrature (SciPy) gives "
         + f"{n0(sum(p['area_quadrature'] for p in pieces))} px² for the whole region, "
         f"against {n0(integral['area'])} px² from the formula.",
         ("Los segmentos rectos se integraron uno por uno. " if lines else
          "La primitiva es exacta para las curvas ajustadas (SymPy). ")
         + "Una cuadratura numérica independiente (SciPy) da "
         + f"{n0(sum(p['area_quadrature'] for p in pieces))} px² para toda la región, frente a "
         f"{n0(integral['area'])} px² de la fórmula."),
        [main_tex["evaluation"]] + ([latex["with_result"]] if k > 1 else []),
    ))
    curves = _method(m, "curves")
    rmse = max(max(p["upper"]["rmse"], p["lower"]["rmse"]) for p in pieces)
    steps.append(_step(
        ("Judge the approximation", "Valorar la aproximación"),
        (f"The curves are not the exact outline. Their largest typical deviation (RMS) is "
         f"{rmse:.1f} px, and the zone between them and the measured edge adds up to "
         f"{integral['mismatch_percent']:.1f} % of the area. The total differs from the pixel "
         f"count by only {abs(curves['difference_percent']):.2f} %, partly because least squares "
         "balances the errors above and below the edge. For the quality of the fit, look at the "
         "deviation, not at the total.",
         f"Las curvas no son el contorno exacto. Su mayor desviación típica (RMS) es de "
         f"{rmse:.1f} px, y la zona entre ellas y el borde medido suma el "
         f"{integral['mismatch_percent']:.1f} % del área. El total difiere del conteo de píxeles "
         f"solo en un {abs(curves['difference_percent']):.2f} %, en parte porque los mínimos "
         "cuadrados compensan los errores por encima y por debajo del borde. Para juzgar el "
         "ajuste, mira la desviación y no el total."),
    ))
    strips, simpson, green = (_method(m, i) for i in ("strips", "simpson", "green"))
    steps.append(_step(
        ("Compare with other methods", "Comparar con otros métodos"),
        (f"Pixel count: {n0(m['area_px2'])} px². Midpoint sum with {strips['detail']['n']} strips: "
         f"{n0(strips['area'])} px². Simpson's rule on the slice lengths: {n0(simpson['area'])} "
         f"px². Green's theorem along the outline: {n0(green['area'])} px². All of them measure "
         "the same selection, so their agreement checks the arithmetic, not the selection.",
         f"Conteo de píxeles: {n0(m['area_px2'])} px². Suma de punto medio con "
         f"{strips['detail']['n']} franjas: {n0(strips['area'])} px². Regla de Simpson sobre la "
         f"longitud de los cortes: {n0(simpson['area'])} px². Teorema de Green sobre el contorno: "
         f"{n0(green['area'])} px². Todos miden la misma selección, así que su coincidencia "
         "comprueba la aritmética, no la selección."),
        [r"A = \sum_{i,j} M_{ij}", r"A \approx \sum_{i=1}^{n} h(x_i)\,\Delta x",
         r"A = \tfrac12 \oint x\,dy - y\,dx"],
    ))
    if physical:
        un = physical["unit"]
        steps.append(_step(
            ("Convert to real units", "Convertir a unidades reales"),
            (f"The reference of {sig(physical['reference_length'])} {un} measures "
             f"{physical['reference_px']:.1f} px in the photo. Lengths are divided by that ratio "
             "and areas by its square.",
             f"La referencia de {sig(physical['reference_length'])} {un} mide "
             f"{physical['reference_px']:.1f} px en la foto. Las longitudes se dividen entre esa "
             "proporción y las áreas entre su cuadrado."),
            [rf"A = \frac{{{_tex_int(m['area_px2'])}}}{{({physical['pixels_per_unit']:.4g})^2}} "
             rf"\approx {sig(physical['area']).replace(',', '{,}')}\ \text{{{un}}}^2"],
        ))
    return steps


def _simple(m: dict, physical: dict | None) -> list[dict]:
    integral, region = m["integral"], m["region"]
    pieces = integral["pieces"]
    k = len(pieces)
    strips = _method(m, "strips")
    n = strips["detail"]["n"]
    width = (region["x"][1] - region["x"][0]) / n
    finest = m["strip_series"][-1] if m["strip_series"] else {"n": n, "area": strips["area"]}
    steps = [
        _step(
            ("Cover it with little squares", "Cúbrelo con cuadraditos"),
            (f"Your photo is a sheet of tiny squares called pixels. We counted the ones inside "
             f"the outline and got {n0(m['area_px2'])}. That count is the area.",
             f"Tu foto es una hoja llena de cuadraditos llamados píxeles. Contamos los que quedan "
             f"dentro del contorno y salieron {n0(m['area_px2'])}. Ese conteo es el área."),
        ),
        _step(
            ("Slice it like bread", "Córtalo como un pan"),
            (f"Counting one by one is slow, so we cut the shape into {n} slices, each "
             f"{width:.1f} pixels wide. We measured how tall each slice is in the middle (the "
             f"tallest slice of the shape has {n0(region['widest_slice'])} pixels), multiplied "
             f"by its width and added everything: {n0(strips['area'])}.",
             f"Contar de uno en uno es lento, así que cortamos la forma en {n} rebanadas de "
             f"{width:.1f} píxeles de ancho. Medimos la altura de cada una por el centro (el "
             f"corte más alto de la forma tiene {n0(region['widest_slice'])} píxeles), la "
             f"multiplicamos por el ancho y sumamos todo: {n0(strips['area'])}."),
        ),
        _step(
            ("Make the slices thinner", "Haz rebanadas más finas"),
            (f"Thick slices leave little steps at the edge. With {finest['n']} slices the sum is "
             f"{n0(finest['area'])}. An integral is this same sum when the slices become so thin "
             "that the steps disappear.",
             f"Las rebanadas gruesas dejan escaloncitos en el borde. Con {finest['n']} rebanadas "
             f"la suma da {n0(finest['area'])}. Una integral es esa misma suma cuando las "
             "rebanadas son tan finas que los escalones desaparecen."),
            [r"\int_a^b h(x)\,dx"],
        ),
    ]
    if k == 1:
        p = pieces[0]
        up, low = _curve_words(p["upper"]), _curve_words(p["lower"])
        ends = (("top", "bottom"), ("arriba", "abajo")) if integral["axis"] == "x" else (
            ("right", "left"), ("la derecha", "la izquierda"))
        steps.append(_step(
            ("Trace the edge with a formula", "Dibuja el borde con una fórmula"),
            (f"Then we looked for simple lines that follow the edge: {up[0]} on the "
             f"{ends[0][0]} and {low[0]} on the {ends[0][1]}. The space between those two lines "
             f"measures {n0(integral['area'])}. It is a very good drawing of your shape, not a "
             "perfect copy." if integral["mismatch_percent"] <= 3 else
             f"Then we looked for simple lines that follow the edge: {up[0]} on the "
             f"{ends[0][0]} and {low[0]} on the {ends[0][1]}. The space between them measures "
             f"{n0(integral['area'])}. Your shape has a tricky edge, so this is only a rough "
             "drawing of it.",
             f"Después buscamos líneas sencillas que sigan el borde: {up[1]} por {ends[1][0]} y "
             f"{low[1]} por {ends[1][1]}. El espacio entre esas dos líneas mide "
             f"{n0(integral['area'])}. Es un dibujo muy bueno de tu forma, no una copia perfecta."
             if integral["mismatch_percent"] <= 3 else
             f"Después buscamos líneas sencillas que sigan el borde: {up[1]} por {ends[1][0]} y "
             f"{low[1]} por {ends[1][1]}. El espacio entre ellas mide {n0(integral['area'])}. Tu "
             "forma tiene un borde difícil, así que es solo un dibujo aproximado."),
        ))
    else:
        steps.append(_step(
            ("Solve it like a jigsaw", "Resuélvelo como un rompecabezas"),
            (f"This shape is too twisty for one formula, so we split it into {k} easier pieces, "
             f"found the area of each one and added them: {n0(integral['area'])}.",
             f"Esta forma es demasiado enredada para una sola fórmula, así que la partimos en {k} "
             f"piezas más fáciles, calculamos el área de cada una y las sumamos: "
             f"{n0(integral['area'])}."),
        ))
    lo, hi = m["edge_range_px2"]
    steps.append(_step(
        ("How sure are we?", "¿Qué tan seguros estamos?"),
        (f"If the outline were wrong by just one square all the way around, the area would be "
         f"somewhere between {n0(lo)} and {n0(hi)}. A careful outline matters more than a fancy "
         "formula.",
         f"Si el contorno estuviera mal por solo un cuadradito en toda la orilla, el área estaría "
         f"entre {n0(lo)} y {n0(hi)}. Un contorno cuidadoso importa más que una fórmula "
         "elegante."),
    ))
    if physical:
        cards = physical["area_cm2"] / CARD_CM2
        compare = ("", "")
        if 0.1 <= cards <= 500:
            compare = (f" That is about {sig(cards)} times the size of a bank card.",
                       f" Eso es unas {sig(cards)} veces el tamaño de una tarjeta bancaria.")
        un = physical["unit"]
        steps.append(_step(
            ("How big is it for real?", "¿Cuánto mide de verdad?"),
            (f"You told us that one line in the photo measures {sig(physical['reference_length'])} "
             f"{un}. With that we know how big each little square is, and the area is about "
             f"{sig(physical['area'])} {un}².{compare[0]}",
             f"Nos dijiste que una línea de la foto mide {sig(physical['reference_length'])} "
             f"{un}. Con eso sabemos cuánto mide cada cuadradito, y el área es de unos "
             f"{sig(physical['area'])} {un}².{compare[1]}"),
        ))
    return steps
