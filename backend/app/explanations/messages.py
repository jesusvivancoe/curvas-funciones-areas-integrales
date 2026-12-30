"""Accuracy warnings shown to the person."""

WARNINGS: dict[str, str] = {
    "unverified_selection": "Nadie ha revisado este contorno todavía. Puede incluir fondo o dejar "
    "fuera parte del objeto.",
    "complex_background": "El fondo no es uniforme, así que el contorno automático es menos "
    "fiable. Compáralo con la foto.",
    "several_regions": "Se encontraron varias regiones separadas. Se eligió la más grande.",
    "touches_border": "La selección toca el borde de la foto. Si el objeto continúa fuera, su "
    "área real es mayor.",
    "downscaled": "La foto se redujo para el cálculo. El área se expresa en píxeles de la foto "
    "original.",
    "no_scale": "Sin una referencia de longitud, el área está en píxeles cuadrados y no indica "
    "el tamaño real del objeto.",
    "scale_perspective": "La conversión solo es válida si la foto se tomó de frente y la "
    "referencia está en el mismo plano que el objeto.",
    "short_reference": "La referencia es corta en esta foto. Un pequeño error al marcarla cambia "
    "bastante el área.",
    "small_object": "El objeto ocupa pocos píxeles. Mover su contorno un píxel cambia el área "
    "más de un 5 %.",
    "poor_fit": "Las curvas no siguen bien este contorno. Confía más en el conteo de píxeles que "
    "en la fórmula.",
    "smoothed": "La selección está llena de pequeños huecos. Se suavizaron solo para ajustar las "
    "curvas. El conteo de píxeles usa la selección original.",
    "partial_coverage": "La forma es muy intrincada. La integral cubre solo sus piezas "
    "principales.",
}


def describe(codes: list[str]) -> list[dict]:
    return [{"code": c, "text": WARNINGS[c]} for c in dict.fromkeys(codes)]
