import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Lang } from './types'

const en = {
  title: 'See the world through integrals.',
  subtitle: 'Upload an image. Discover its area. Understand the mathematics.',
  cta: 'Analyze an image',
  dropHint: 'PNG, JPG or WEBP, up to 10 MB. You can also drop it anywhere on this page.',
  dropNow: 'Drop the image to analyze it',
  heroStrips: 'Strips',
  heroSum: 'Sum of the strips',
  heroArea: 'Exact area',
  heroGap: 'Difference',
  heroAlt: 'A shape between two curves, filled with vertical strips',
  examplesTitle: 'Try it without a photo',
  examplesText:
    'These pictures are drawn by a program, so their true area is known. Compare it with the result.',
  examplesError: 'The examples could not be loaded.',
  retry: 'Try again',
  howTitle: 'What happens to your photo',
  how1: 'Outline',
  how1Text: 'The app separates the object from its background and shows you what it selected.',
  how2: 'Check',
  how2Text:
    'You correct the outline with a brush, a rectangle or by tracing it. Mark something of known length to get real units.',
  how3: 'Integrate',
  how3Text:
    'The edges become functions, the area becomes an integral, and every step is explained with your numbers.',
  privacy: 'Photos are processed in memory and discarded. Nothing is stored.',
  source: 'Source code on GitHub',
  apiDocs: 'API documentation',
  toDark: 'Use dark theme',
  toLight: 'Use light theme',
  home: 'Back to the start',
  language: 'Language',
  segmenting: 'Looking for the object',
  calculating: 'Calculating the area',
  waking: 'The server may be waking up. This can take up to a minute.',
  checkTitle: 'Does the yellow area match the object?',
  checkText:
    'This outline is a proposal. The area is only as good as the selection, so correct it before calculating.',
  tools: 'Selection tools',
  toolPick: 'Pick regions',
  toolPickHint: 'Click a detected region to add it or remove it.',
  toolRect: 'Rectangle',
  toolRectHint: 'Drag a box around the object. The app looks for it inside.',
  toolTrace: 'Trace',
  toolTraceHint: 'Draw around the object by hand. The path closes when you let go.',
  toolPaint: 'Paint',
  toolPaintHint: 'Paint over parts that are missing.',
  toolErase: 'Erase',
  toolEraseHint: 'Erase parts that do not belong to the object.',
  toolScale: 'Set scale',
  toolScaleHint: 'Drag along something whose real length you know.',
  brush: 'Brush size',
  undo: 'Undo',
  reset: 'Reset',
  clear: 'Clear',
  selected: 'Selected',
  ofPhoto: 'of the photo',
  scaleTitle: 'Real size',
  scaleNone: 'Without a scale the result is in square pixels. Use “Set scale” to get cm² or m².',
  scaleLength: 'Length of the line',
  scaleUnit: 'Unit',
  scalePreset: 'Common objects',
  presetNone: 'Choose one',
  presetCard: 'Bank card, long side',
  presetA4l: 'A4 sheet, long side',
  presetA4s: 'A4 sheet, short side',
  scaleRemove: 'Remove scale',
  scaleInvalid: 'Enter a length greater than zero.',
  calculate: 'The outline is right, calculate',
  otherImage: 'Use another image',
  adjust: 'Adjust the selection',
  canvasLabel: 'Photo with the selected region in yellow',
  area: 'Area of the selection',
  areaReal: 'Estimated real area',
  integralArea: 'Area from the integral',
  difference: 'Difference from the pixel count',
  ifEdge: 'If the outline is off by one pixel',
  ifEdgeReal: 'Range with small errors in the outline and the scale',
  trueArea: 'True area of this example',
  graphTitle: 'The region as an integral',
  graphLabel: 'Graph of the region with axes in pixels',
  layerPhoto: 'Photo',
  layerOutline: 'Measured outline',
  layerStrips: 'Strips',
  layerCurves: 'Fitted curves',
  legendUpper: 'Upper curve f',
  legendLower: 'Lower curve g',
  legendRight: 'Right curve r',
  legendLeft: 'Left curve l',
  legendLimits: 'Limits',
  strips: 'Number of strips',
  stripsSum: 'Sum of the strips',
  slice: 'slice height',
  fit: 'Curves',
  fitAuto: 'Automatic',
  fitDegree: 'Polynomial, degree',
  explainTitle: 'How it was calculated',
  modeMath: 'Mathematical',
  modeSimple: 'Simple and fun',
  compareTitle: 'Five ways to measure it',
  compareText:
    'Every method measures the same selection. The last column shows how far each one is from the pixel count.',
  method: 'Method',
  areaPx: 'Area (px²)',
  m_pixels: 'Pixel count',
  m_strips: 'Vertical strips',
  m_simpson: "Simpson's rule",
  m_green: "Green's theorem",
  m_curves: 'Fitted curves',
  convergeTitle: 'More strips, less error',
  convergeText: 'Distance between the sum of the strips and the pixel count, in percent.',
  convergeAxis: 'strips',
  error: 'Error',
  pieces: 'Pieces of the integral',
  piece: 'Piece',
  from: 'From',
  to: 'To',
  share: 'Integral (px²)',
  formulas: 'Formulas of this piece',
  accuracy: 'About the accuracy',
  figure: 'Download figure',
  data: 'Download data',
  preparing: 'Preparing',
  e_unsupported_format: 'That file is not a PNG, JPG or WEBP image. Choose another one.',
  e_corrupt_image: 'The image is damaged and could not be read. Choose another one.',
  e_file_too_large: 'The file is larger than 10 MB. Choose a smaller one.',
  e_image_too_large: 'The image has too many megapixels. Reduce it and try again.',
  e_image_too_small: 'The image is too small to measure. Each side needs at least 16 pixels.',
  e_empty_file: 'The file is empty. Choose another one.',
  e_nothing_found:
    'No object stood out from the background. Draw a rectangle around it, trace it or paint it.',
  e_empty_selection: 'Nothing is selected. Paint or trace the object first.',
  e_selection_too_small: 'The selection is too small to measure. Make it larger.',
  e_reference_too_short: 'The scale line is too short. Draw a longer one.',
  e_too_many_requests: 'Too many requests in a short time. Wait a minute and try again.',
  e_busy: 'The server is busy. Try again in a few seconds.',
  e_network: 'The server did not answer. Check your connection and try again.',
  e_timeout: 'The server took too long to answer. Try again.',
  e_internal: 'The calculation failed on the server. Try again or adjust the selection.',
  dismiss: 'Close message',
}

export type Key = keyof typeof en

const es: Record<Key, string> = {
  title: 'Mira el mundo a través de integrales.',
  subtitle: 'Sube una imagen. Descubre su área. Entiende las matemáticas.',
  cta: 'Analizar una imagen',
  dropHint: 'PNG, JPG o WEBP, hasta 10 MB. También puedes soltarla en cualquier parte de la página.',
  dropNow: 'Suelta la imagen para analizarla',
  heroStrips: 'Franjas',
  heroSum: 'Suma de las franjas',
  heroArea: 'Área exacta',
  heroGap: 'Diferencia',
  heroAlt: 'Una forma entre dos curvas, rellena con franjas verticales',
  examplesTitle: 'Pruébalo sin una foto',
  examplesText:
    'Estas imágenes las dibuja un programa, así que se conoce su área real. Compárala con el resultado.',
  examplesError: 'No se pudieron cargar los ejemplos.',
  retry: 'Reintentar',
  howTitle: 'Qué pasa con tu foto',
  how1: 'Contorno',
  how1Text: 'La aplicación separa el objeto del fondo y te muestra lo que seleccionó.',
  how2: 'Revisión',
  how2Text:
    'Corriges el contorno con un pincel, un rectángulo o trazándolo. Marca algo de longitud conocida para obtener unidades reales.',
  how3: 'Integral',
  how3Text:
    'Los bordes se vuelven funciones, el área se vuelve una integral y cada paso se explica con tus números.',
  privacy: 'Las fotos se procesan en memoria y se descartan. No se guarda nada.',
  source: 'Código fuente en GitHub',
  apiDocs: 'Documentación de la API',
  toDark: 'Usar tema oscuro',
  toLight: 'Usar tema claro',
  home: 'Volver al inicio',
  language: 'Idioma',
  segmenting: 'Buscando el objeto',
  calculating: 'Calculando el área',
  waking: 'El servidor puede estar despertando. Esto puede tardar hasta un minuto.',
  checkTitle: '¿La zona amarilla coincide con el objeto?',
  checkText:
    'Este contorno es una propuesta. El área es tan buena como la selección, así que corrígela antes de calcular.',
  tools: 'Herramientas de selección',
  toolPick: 'Elegir regiones',
  toolPickHint: 'Haz clic en una región detectada para añadirla o quitarla.',
  toolRect: 'Rectángulo',
  toolRectHint: 'Arrastra un recuadro alrededor del objeto. La aplicación lo busca dentro.',
  toolTrace: 'Trazar',
  toolTraceHint: 'Dibuja a mano alrededor del objeto. El trazo se cierra al soltar.',
  toolPaint: 'Pintar',
  toolPaintHint: 'Pinta las partes que faltan.',
  toolErase: 'Borrar',
  toolEraseHint: 'Borra las partes que no son del objeto.',
  toolScale: 'Fijar escala',
  toolScaleHint: 'Arrastra a lo largo de algo cuya longitud real conozcas.',
  brush: 'Tamaño del pincel',
  undo: 'Deshacer',
  reset: 'Restablecer',
  clear: 'Vaciar',
  selected: 'Seleccionado',
  ofPhoto: 'de la foto',
  scaleTitle: 'Tamaño real',
  scaleNone:
    'Sin escala, el resultado está en píxeles cuadrados. Usa «Fijar escala» para obtener cm² o m².',
  scaleLength: 'Longitud de la línea',
  scaleUnit: 'Unidad',
  scalePreset: 'Objetos comunes',
  presetNone: 'Elige uno',
  presetCard: 'Tarjeta bancaria, lado largo',
  presetA4l: 'Hoja A4, lado largo',
  presetA4s: 'Hoja A4, lado corto',
  scaleRemove: 'Quitar escala',
  scaleInvalid: 'Escribe una longitud mayor que cero.',
  calculate: 'El contorno es correcto, calcular',
  otherImage: 'Usar otra imagen',
  adjust: 'Ajustar la selección',
  canvasLabel: 'Foto con la región seleccionada en amarillo',
  area: 'Área de la selección',
  areaReal: 'Área real estimada',
  integralArea: 'Área según la integral',
  difference: 'Diferencia con el conteo de píxeles',
  ifEdge: 'Si el contorno falla por un píxel',
  ifEdgeReal: 'Rango con pequeños errores en el contorno y la escala',
  trueArea: 'Área verdadera de este ejemplo',
  graphTitle: 'La región como integral',
  graphLabel: 'Gráfica de la región con ejes en píxeles',
  layerPhoto: 'Foto',
  layerOutline: 'Contorno medido',
  layerStrips: 'Franjas',
  layerCurves: 'Curvas ajustadas',
  legendUpper: 'Curva superior f',
  legendLower: 'Curva inferior g',
  legendRight: 'Curva derecha r',
  legendLeft: 'Curva izquierda l',
  legendLimits: 'Límites',
  strips: 'Número de franjas',
  stripsSum: 'Suma de las franjas',
  slice: 'altura del corte',
  fit: 'Curvas',
  fitAuto: 'Automáticas',
  fitDegree: 'Polinomio de grado',
  explainTitle: 'Cómo se calculó',
  modeMath: 'Matemático',
  modeSimple: 'Sencillo y divertido',
  compareTitle: 'Cinco formas de medirla',
  compareText:
    'Todos los métodos miden la misma selección. La última columna muestra cuánto se aleja cada uno del conteo de píxeles.',
  method: 'Método',
  areaPx: 'Área (px²)',
  m_pixels: 'Conteo de píxeles',
  m_strips: 'Franjas verticales',
  m_simpson: 'Regla de Simpson',
  m_green: 'Teorema de Green',
  m_curves: 'Curvas ajustadas',
  convergeTitle: 'Más franjas, menos error',
  convergeText: 'Distancia entre la suma de las franjas y el conteo de píxeles, en porcentaje.',
  convergeAxis: 'franjas',
  error: 'Error',
  pieces: 'Piezas de la integral',
  piece: 'Pieza',
  from: 'Desde',
  to: 'Hasta',
  share: 'Integral (px²)',
  formulas: 'Fórmulas de esta pieza',
  accuracy: 'Sobre la precisión',
  figure: 'Descargar figura',
  data: 'Descargar datos',
  preparing: 'Preparando',
  e_unsupported_format: 'Ese archivo no es una imagen PNG, JPG o WEBP. Elige otro.',
  e_corrupt_image: 'La imagen está dañada y no se pudo leer. Elige otra.',
  e_file_too_large: 'El archivo pesa más de 10 MB. Elige uno más pequeño.',
  e_image_too_large: 'La imagen tiene demasiados megapíxeles. Redúcela e inténtalo de nuevo.',
  e_image_too_small:
    'La imagen es demasiado pequeña para medirla. Cada lado necesita al menos 16 píxeles.',
  e_empty_file: 'El archivo está vacío. Elige otro.',
  e_nothing_found:
    'Ningún objeto destacó sobre el fondo. Dibuja un rectángulo a su alrededor, trázalo o píntalo.',
  e_empty_selection: 'No hay nada seleccionado. Pinta o traza el objeto primero.',
  e_selection_too_small: 'La selección es demasiado pequeña para medirla. Hazla más grande.',
  e_reference_too_short: 'La línea de escala es demasiado corta. Dibuja una más larga.',
  e_too_many_requests: 'Demasiadas solicitudes en poco tiempo. Espera un minuto y reintenta.',
  e_busy: 'El servidor está ocupado. Inténtalo en unos segundos.',
  e_network: 'El servidor no respondió. Revisa tu conexión e inténtalo de nuevo.',
  e_timeout: 'El servidor tardó demasiado en responder. Inténtalo de nuevo.',
  e_internal: 'El cálculo falló en el servidor. Inténtalo de nuevo o ajusta la selección.',
  dismiss: 'Cerrar mensaje',
}

const dictionaries = { en, es }

interface I18n {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: Key) => string
  /** Message for an error code. Unknown codes get the general one. */
  errorText: (code: string) => string
}

const Context = createContext<I18n | null>(null)

function savedLang(): Lang {
  try {
    return localStorage.getItem('iv-lang') === 'es' ? 'es' : 'en'
  } catch {
    return 'en'
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(savedLang)
  useEffect(() => {
    document.documentElement.lang = lang
    try {
      localStorage.setItem('iv-lang', lang)
    } catch {
      /* storage can be blocked */
    }
  }, [lang])
  const value = useMemo<I18n>(() => {
    const dict = dictionaries[lang]
    return {
      lang,
      setLang,
      t: (key) => dict[key],
      errorText: (code) => (dict as Record<string, string>)[`e_${code}`] ?? dict.e_internal,
    }
  }, [lang])
  return <Context value={value}>{children}</Context>
}

export function useI18n(): I18n {
  const value = use(Context)
  if (!value) throw new Error('I18nProvider is missing')
  return value
}
