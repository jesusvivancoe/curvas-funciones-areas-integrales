# Curvas, funciones, áreas e integrales

**Mira el mundo a través de integrales.** Sube una foto, selecciona un objeto y obtén su área junto con la integral que la explica, escrita con tus propios números. Es una herramienta educativa, gratuita y de código abierto.

**Pruébala: <https://curvas-funciones-areas-integrales.onrender.com>** (si lleva un rato sin visitas, tarda cerca de un minuto en despertar)

[Arquitectura](docs/arquitectura.md) · [Matemáticas](docs/matematicas.md) · [Despliegue](docs/despliegue.md) · [Contribuir](CONTRIBUTING.md)

![Resultado de una hoja: área, integral y gráfica](docs/images/resultado.png)

## Cómo funciona

1. **Contorno.** OpenCV propone una selección, sin API de pago ni modelos que descargar.
2. **Revisión.** Tú la corriges: añades, quitas, encierras el objeto en un recuadro o dibujas su contorno. Un contorno automático nunca se presenta como correcto.
3. **Integral.** Los bordes se ajustan con funciones y se integran de forma simbólica. Las formas con huecos o esquinas se dividen en piezas.
4. **Cuatro niveles.** La historia del cálculo de áreas, aplicada a tu objeto: la fórmula de la figura conocida más parecida, las coordenadas, las franjas que se vuelven integral y el conteo por computador. Cada nivel muestra su área, su precisión y un reto.
5. **Explicación.** Una versión matemática, compuesta como un artículo de LaTeX con ecuaciones numeradas, y otra sencilla para quien empieza.

Antes de ver el resultado puedes estimar qué parte de la foto ocupa el objeto. La estimación y los retos dan puntos, y todo se puede saltar.

El área está en píxeles cuadrados salvo que marques en la foto algo de longitud conocida. Con esa referencia se obtiene en mm², cm², m² o in², con un rango de error.

| Inicio | Selección | Nivel 3: cálculo integral |
|---|---|---|
| ![Inicio](docs/images/inicio.png) | ![Selección](docs/images/seleccion.png) | ![Franjas sobre la hoja](docs/images/nivel3.png) |

## Ejecutarlo en tu computadora

### Con Docker

```bash
docker compose up --build
```

Abre <http://localhost:8000>. La documentación de la API está en <http://localhost:8000/api/docs>.

### Sin Docker

Necesitas Python 3.12 o posterior y Node 22.12 o posterior.

```bash
# Terminal 1: API en el puerto 8000
cd backend
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt -c requirements.lock
uvicorn app.main:app --reload

# Terminal 2: web en el puerto 5173
cd frontend
npm ci
npm run dev
```

Abre <http://localhost:5173>. Todos los ajustes son opcionales y están en [.env.example](.env.example).

## Pruebas

```bash
cd backend && ruff check . && pytest
cd frontend && npm run typecheck && npm run lint && npm test && npm run build
cd frontend && npx playwright install chromium && npm run e2e   # con el entorno del backend activo
```

Las matemáticas se comparan con figuras cuya área se conoce por geometría: círculos, rectángulos, triángulos, elipses, anillos, formas en L y en U, y curvas r = R + k·sen(nθ). Las pruebas de navegador usan la interfaz y la API reales.

## API

| Ruta | Función |
|---|---|
| `POST /api/analyze` | Recibe la imagen y, si se quiere, la máscara, la escala y opciones. Devuelve áreas, ecuaciones, datos de la gráfica, explicaciones y advertencias |
| `POST /api/segment` | Propone una selección para revisar |
| `GET /api/examples` | Ejemplos con su área verdadera |
| `GET /api/health` | Estado |

```bash
curl -F image=@examples/coin.jpg \
     -F 'scale={"x0":0.16,"y0":0.8533,"x1":0.86,"y1":0.8533,"length":5,"unit":"cm"}' \
     http://localhost:8000/api/analyze
```

## Límites

- **La selección decide la precisión.** Todos los métodos miden la misma selección, así que su coincidencia comprueba la aritmética, no el contorno. Las sombras, los reflejos y los fondos complejos necesitan corrección manual.
- **Las unidades reales suponen una escena plana**, fotografiada de frente y con la referencia en el mismo plano que el objeto. No se corrigen la perspectiva ni la distorsión de la lente.
- **Las curvas son aproximaciones**, y la aplicación informa de cuánto se alejan del borde medido.
- **Se mide el contorno visible**, no la superficie de un objeto tridimensional.

## Privacidad y licencia

Las fotos se procesan en memoria y se descartan al responder. Nada se guarda. Más detalles en [seguridad](docs/arquitectura.md#seguridad-y-privacidad).

Licencia [MIT](LICENSE). Las imágenes de ejemplo las genera `backend/scripts/generate_examples.py` y tienen la misma licencia.
