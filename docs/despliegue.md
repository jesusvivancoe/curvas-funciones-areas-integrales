# Despliegue

El proyecto no necesita claves ni base de datos.

## Opción A: un servicio en Render (recomendada)

[render.yaml](../render.yaml) describe un servicio Docker que sirve la web y la API en la misma URL.

1. Entra en <https://dashboard.render.com> con tu cuenta de GitHub.
2. Elige **New → Blueprint**, selecciona este repositorio y confirma.
3. Espera a que termine y abre la URL que muestra Render.
4. Compruébala:

```bash
URL=https://tu-servicio.onrender.com
curl --fail $URL/api/health
curl --fail -F image=@examples/leaf.jpg $URL/api/analyze | head -c 300
```

El plan gratuito se detiene tras 15 minutos sin visitas y la siguiente espera cerca de un minuto. La aplicación avisa al visitante.

Railway, Fly.io, Google Cloud Run o un servidor propio pueden ejecutar el mismo `Dockerfile`. El contenedor escucha en `$PORT` (8000 si no se indica) y la comprobación de estado es `/api/health`.

## Opción B: web en Vercel y API en Render

1. Despliega la API como en la opción A.
2. En Vercel, importa el repositorio con **Root Directory** `frontend`.
3. Añade la variable `VITE_API_URL` con la URL de la API, sin barra final, y despliega.
4. En Render, añade `CORS_ORIGINS` con la URL exacta de Vercel, por ejemplo `https://curvas-funciones-areas-integrales.vercel.app`.

`VITE_API_URL` se lee durante la construcción: si la cambias, vuelve a desplegar.

## Límite de solicitudes detrás de un proxy

`TRUSTED_PROXIES` indica cuántos proxies añaden una dirección a `X-Forwarded-For`. Con 0 se ignora esa cabecera y todos los visitantes que llegan por el mismo proxy comparten `RATE_LIMIT_PER_MINUTE`; por eso el blueprint sube ese valor.

Para limitar a cada visitante por separado, averigua cuántas direcciones añade tu proveedor e indica ese número. Si es demasiado alto, un cliente puede falsificar su dirección.

## Memoria

Picos medidos en Linux con un trabajo a la vez, para el análisis completo con figura:

| Imagen | Pico |
|---|---|
| JPEG, 40 megapíxeles | 253 MB |
| PNG, 40 megapíxeles | 432 MB |
| WEBP, 24 megapíxeles | 496 MB |

El blueprint permite un trabajo a la vez y 32 megapíxeles (16 en WEBP) para caber en los 512 MB del plan gratuito.
