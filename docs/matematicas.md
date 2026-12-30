# Matemáticas

La selección es una cuadrícula de cuadrados de lado 1. El origen es la esquina inferior izquierda de la foto, con $y$ hacia arriba. Las fotos grandes se reducen a 1000 px en su lado mayor y los resultados se convierten a píxeles de la original.

## Los cuatro niveles

La aplicación recorre la evolución del cálculo de áreas con el objeto de la foto. Los dos primeros niveles son aproximaciones reales, y su error se muestra.

1. **Geometría clásica.** Se dibujan alrededor de la selección el rectángulo, la elipse (o el círculo) y el triángulo, y se elige la figura que más coincide con ella (intersección entre unión). Se aplica su fórmula: $b\cdot h$, $\pi a b$, $\pi r^2$ o $\frac{b\cdot h}{2}$. No tiene en cuenta los huecos.
2. **Geometría analítica.** El borde se simplifica hasta 16 vértices por contorno y se aplica $A = \frac12\left|\sum (x_i y_{i+1} - x_{i+1} y_i)\right|$. Los polígonos inscritos en una curva dan un poco menos: con 16 lados, un círculo pierde cerca de un 2.6 %.
3. **Cálculo integral.** Franjas de anchura decreciente y, en el límite, la integral de las curvas ajustadas.
4. **Computación.** Cuadros cada vez más pequeños. Se cuentan los que tienen el centro dentro, y con un cuadro por píxel se obtiene el conteo exacto de la selección.

La **precisión** es $100\,\% - |\text{diferencia}|$ respecto al conteo de píxeles. Compara áreas, no formas: dos figuras distintas pueden tener casi la misma área, y por eso el nivel 1 indica también cuánto coinciden.

## Cinco métodos

| Método | Fórmula | Qué muestra |
|---|---|---|
| Conteo de píxeles | $A = \sum_{i,j} M_{ij}$ | El valor de referencia |
| Franjas verticales | $A \approx \sum_i h(x_i)\,\Delta x$, punto medio | Una suma de Riemann |
| Simpson | Regla compuesta sobre $h(x)$ | Integración numérica |
| Teorema de Green | $A = \frac12 \oint x\,dy - y\,dx$ | El área a partir del borde |
| Curvas ajustadas | $A \approx \int_a^b (f(x) - g(x))\,dx$ | La ecuación |

$h(x)$ es la longitud total del corte vertical en $x$. Por eso las franjas y Simpson sirven para cualquier forma, también con huecos: es el teorema de Fubini aplicado a $\iint_R 1\,dA$.

Todos miden la misma selección. Su coincidencia comprueba la aritmética y no dice nada de la calidad del contorno.

## Del contorno a las funciones

**División.** Se recorren los cortes. Mientras cada corte sea un solo intervalo, basta un par $f$, $g$. Donde la región se separa, se une o su borde da un salto, empieza otra pieza:

$$A \approx \sum_k \int_{a_k}^{b_k} \bigl(f_k(x) - g_k(x)\bigr)\,dx$$

Se prueba en $x$ y en $y$, y se usa la dirección con menos piezas, con preferencia por $x$. Con cortes horizontales la integral es $\int_c^d (r(y) - l(y))\,dy$.

**Ajuste.** Cada borde se ajusta por mínimos cuadrados en $u = (x - m)/L$, que va de $-1$ a $1$, con polinomios, arcos de elipse $c_0 + c_1 u + c_2\sqrt{1-u^2}$ o segmentos rectos unidos, hasta seis.

Se elige el candidato más simple con un error RMS menor que el máximo de 0.7 px y el 0.5 % de la altura. Si no hay ninguno, el más preciso, con una pequeña penalización por complejidad.

**Integración.** Los coeficientes se redondean a 0.01 px antes de calcular, así que la fórmula en pantalla es la que se integró. SymPy la integra de forma exacta y SciPy comprueba el valor.

## Cómo leer los errores

**Un total parecido no demuestra un buen ajuste.** Los mínimos cuadrados compensan los errores, así que el área puede coincidir aunque la curva se aleje del borde. Por eso se informa también de la desviación RMS y del área entre las curvas y el borde medido. Si supera el 4 % aparece una advertencia.

**Rango de un píxel.** La selección se encoge y se ensancha un píxel, y se muestran ambas áreas.

**Unidades reales.** $A_\text{real} = A_\text{px}\,(\text{longitud} / \text{referencia en px})^2$. El rango combina el de un píxel con un error de 1.5 px en cada extremo de la referencia, en el peor caso.

**Selecciones muy intrincadas**, como el follaje: se suavizan solo para el ajuste. El conteo de píxeles usa siempre la selección original.
