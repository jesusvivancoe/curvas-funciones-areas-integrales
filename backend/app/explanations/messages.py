"""Accuracy warnings, in English and Spanish."""

WARNINGS: dict[str, tuple[str, str]] = {
    "unverified_selection": (
        "Nobody has checked this outline yet. The automatic selection may include background "
        "or miss part of the object.",
        "Nadie ha revisado este contorno todavía. La selección automática puede incluir fondo "
        "o dejar fuera parte del objeto.",
    ),
    "complex_background": (
        "The background is not uniform, so the automatic outline is less reliable. "
        "Compare it with the photo.",
        "El fondo no es uniforme, así que el contorno automático es menos fiable. "
        "Compáralo con la foto.",
    ),
    "several_regions": (
        "Several separate regions were found. The largest one was selected.",
        "Se encontraron varias regiones separadas. Se eligió la más grande.",
    ),
    "touches_border": (
        "The selection touches the edge of the photo. If the object continues outside the "
        "frame, its real area is larger.",
        "La selección toca el borde de la foto. Si el objeto continúa fuera del encuadre, "
        "su área real es mayor.",
    ),
    "downscaled": (
        "The photo was reduced for the calculation. Areas are converted back to the pixels "
        "of the original photo.",
        "La foto se redujo para el cálculo. Las áreas se convierten de nuevo a píxeles de la "
        "foto original.",
    ),
    "no_scale": (
        "There is no scale reference, so the area is in square pixels. It says nothing about "
        "the real size of the object.",
        "No hay referencia de escala, así que el área está en píxeles cuadrados. No dice nada "
        "del tamaño real del objeto.",
    ),
    "scale_perspective": (
        "The conversion is valid only if the photo was taken from straight above and the "
        "reference lies on the same plane as the object.",
        "La conversión solo es válida si la foto se tomó de frente, sin inclinación, y la "
        "referencia está en el mismo plano que el objeto.",
    ),
    "short_reference": (
        "The scale reference is short in this photo. A small error when marking it changes "
        "the area noticeably.",
        "La referencia de escala es corta en esta foto. Un pequeño error al marcarla cambia "
        "bastante el área.",
    ),
    "small_object": (
        "The object covers few pixels. Moving its outline by one pixel changes the area by "
        "more than 5 %.",
        "El objeto ocupa pocos píxeles. Mover su contorno un píxel cambia el área más de "
        "un 5 %.",
    ),
    "poor_fit": (
        "The fitted curves do not follow this outline closely. Trust the pixel count more "
        "than the formula.",
        "Las curvas ajustadas no siguen bien este contorno. Confía más en el conteo de "
        "píxeles que en la fórmula.",
    ),
    "smoothed": (
        "The selection is full of small gaps. They were smoothed out only to fit the curves. "
        "The pixel count uses the original selection.",
        "La selección está llena de pequeños huecos. Se suavizaron solo para ajustar las "
        "curvas. El conteo de píxeles usa la selección original.",
    ),
    "partial_coverage": (
        "The shape is very intricate. The integral covers only its main pieces.",
        "La forma es muy intrincada. La integral cubre solo sus piezas principales.",
    ),
}


def describe(codes: list[str]) -> list[dict]:
    return [{"code": c, "en": WARNINGS[c][0], "es": WARNINGS[c][1]} for c in dict.fromkeys(codes)]
