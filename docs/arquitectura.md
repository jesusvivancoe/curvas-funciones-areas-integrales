# Arquitectura

```
Navegador (React, TypeScript, Vite, Tailwind, KaTeX)
  │  1. POST /api/segment   foto                    → máscara propuesta, regiones, advertencias
  │  2. la persona corrige la máscara (no se envía nada)
  │  3. POST /api/analyze   foto + máscara + escala → áreas, ecuaciones, gráfica, textos
  ▼
FastAPI
  api/           rutas, modelos de respuesta, límites de tamaño y de solicitudes
  services/      proceso completo, ejemplos, figura descargable (Matplotlib)
  vision/        lectura segura de imágenes, segmentación (OpenCV)
  mathematics/   regiones, ajuste de curvas, integración (NumPy, SciPy, SymPy)
  explanations/  textos en español con LaTeX, construidos con los resultados
```

La API no guarda estado: no hay base de datos, sesiones ni archivos.

## Decisiones

| Decisión | Razón |
|---|---|
| Dos llamadas en lugar de una | La persona debe ver la selección antes de calcular. `/api/analyze` también funciona sola, y entonces responde `selection_verified: false` |
| Segmentación clásica, sin SAM | Funciona en un servidor gratuito de 512 MB y es fácil de explicar. Las herramientas manuales cubren lo que falle |
| Una imagen Docker para la API y la web | Una sola URL, sin CORS y un solo despliegue |
| SVG propio para la gráfica principal, Recharts para la de error | La principal necesita ejes con la misma escala, la foto debajo, huecos y franjas |
| Las franjas también se calculan en el navegador | El control responde al instante. Una prueba comprueba que suman lo mismo que en el backend |
| KaTeX y Computer Modern | Las fórmulas y el texto tienen el aspecto de un documento LaTeX, sin instalarlo |

## Segmentación

Si no se indica nada, en este orden:

1. **Transparencia**, si el archivo la tiene.
2. **Distancia al fondo**, si el borde de la foto es uniforme: distancia en CIELAB con el umbral de Otsu.
3. **GrabCut** en los demás casos, con una advertencia sobre el fondo.

El rectángulo ejecuta GrabCut en su interior. Si no se encuentra nada, el editor se abre vacío para seleccionar a mano.

## Seguridad y privacidad

- El formato se decide por el contenido. Solo se aceptan PNG, JPEG y WEBP, y el nombre del archivo no se usa.
- El tamaño se limita mientras llega el archivo. Las dimensiones se comprueban en la cabecera, antes de decodificar.
- El código no escribe ninguna foto en disco. Al recibir una grande, el servidor puede usar un archivo temporal anónimo, que se cierra y se borra en cuanto se lee.
- Los ejemplos se buscan en un índice, así que una solicitud no puede indicar una ruta.
- Hay límites de trabajos simultáneos, de solicitudes por minuto y de piezas en formas intrincadas.
- Los errores devuelven un código y un mensaje general. Los registros nunca incluyen el contenido.
- El contenedor se ejecuta con un usuario sin privilegios.

El límite de solicitudes se guarda en la memoria de cada proceso. Con varias réplicas, usa el de tu proxy.
