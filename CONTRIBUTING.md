# Contribuir

Gracias por ayudar. Los cambios pequeños y con un solo objetivo son los más fáciles de revisar.

1. Haz un fork, crea una rama y sigue la instalación del [README](README.md#ejecutarlo-en-tu-computadora).
2. Haz el cambio con una prueba.
3. Ejecuta las comprobaciones y abre el pull request.

```bash
cd backend && ruff check . && pytest
cd frontend && npm run typecheck && npm run lint && npm test && npm run build
cd frontend && npm run e2e      # después del build; necesita las dependencias del backend
```

## Reglas del proyecto

- **No afirmes más de lo que se calculó.** Las explicaciones leen sus números de la medición. No calculan ni inventan ninguno.
- **Las curvas ajustadas son aproximaciones.** No las describas como el contorno del objeto.
- **Los contornos automáticos son propuestas** hasta que una persona los revisa.
- **Un píxel cuadrado no es un centímetro cuadrado.** Las unidades reales necesitan una referencia.
- **Compara con la geometría.** Un método nuevo necesita una figura cuya área se conozca por una fórmula, no por el código.
- **Las fotos son privadas.** No las guardes ni escribas su contenido en los registros.

## Textos

Los de la interfaz están en `frontend/src/lib/texts.ts`. Las explicaciones y advertencias están en `backend/app/explanations/`; lo que va entre signos `$` es LaTeX. El código y sus comentarios están en inglés.
