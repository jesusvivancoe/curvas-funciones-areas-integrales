# IntegralVision

**Mira el mundo a través de integrales.** Sube una foto, selecciona un objeto y obtén su área junto con la integral que la explica, con tus propios números.

[English](README.md) · [Arquitectura](docs/architecture.md) · [Matemáticas](docs/mathematics.md) · [Despliegue](docs/deployment.md) (en inglés)

![Resultado de una hoja: área, integral, gráfica y explicación](docs/images/result.png)

## Cómo funciona

1. **Contorno.** OpenCV propone una selección, sin API de pago ni modelos que descargar.
2. **Revisión.** Tú la corriges: eliges regiones, dibujas un rectángulo, trazas, pintas o borras.
3. **Integral.** Los bordes se ajustan con funciones y se integran de forma simbólica. Las formas con huecos o esquinas se dividen en piezas.
4. **Explicación.** Gráfica interactiva, cinco métodos comparados y dos explicaciones: matemática, y sencilla y divertida.

El área está en píxeles cuadrados salvo que marques en la foto algo de longitud conocida. El idioma se cambia arriba a la derecha.

## Ejecutarlo en tu computadora

Con Docker:

```bash
docker compose up --build        # http://localhost:8000
```

Sin Docker (Python 3.12 o posterior y Node 22.12 o posterior):

```bash
# Terminal 1
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt -c requirements.lock
uvicorn app.main:app --reload

# Terminal 2
cd frontend
npm ci
npm run dev                      # http://localhost:5173
```

## Límites

- La precisión depende de la selección. Las sombras, los reflejos y los fondos complejos necesitan corrección manual.
- Las unidades reales suponen una foto tomada de frente y una referencia en el mismo plano que el objeto.
- Las curvas son aproximaciones, nunca el contorno exacto.

Las fotos se procesan en memoria y no se guardan. Licencia [MIT](LICENSE).
