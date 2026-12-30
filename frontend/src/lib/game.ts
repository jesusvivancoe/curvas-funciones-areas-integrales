/** Points: up to 100 for the estimate and 100 for each of the four challenges. */
export interface Game {
  guess: number
  quiz: Partial<Record<number, number>>
}
export const newGame: Game = { guess: 0, quiz: {} }

export const guessPoints = (guess: number, real: number) =>
  Math.max(0, Math.round(100 - (100 * Math.abs(guess - real)) / real))

export const total = (g: Game) =>
  g.guess + Object.values(g.quiz).reduce<number>((s, p) => s + (p ?? 0), 0)

const RANKS: [number, string][] = [
  [450, 'Maestro integral'],
  [300, 'Analista'],
  [120, 'Geómetra'],
  [0, 'Aprendiz'],
]
export const rank = (points: number) => RANKS.find(([min]) => points >= min)?.[1] ?? 'Aprendiz'

export interface Quiz {
  question: string
  options: string[]
  right: number
  why: string
}

export const QUIZZES: Quiz[] = [
  {
    question: '¿Cuándo es exacta una fórmula como la del triángulo?',
    options: ['Siempre, si mides con cuidado', 'Solo si la figura es de verdad un triángulo', 'Solo con figuras pequeñas'],
    right: 1,
    why: 'Cada fórmula clásica sirve para su figura. Con otra forma, el error viene de la figura elegida, no de la regla.',
  },
  {
    question: '¿Qué permitió la geometría analítica?',
    options: ['Describir los bordes con ecuaciones', 'Medir sin instrumentos', 'Eliminar todas las curvas'],
    right: 0,
    why: 'Con coordenadas, una recta o una curva se convierte en una ecuación, y la figura se puede calcular.',
  },
  {
    question: '¿A qué se acerca la suma cuando las franjas se hacen infinitamente finas?',
    options: ['A cero', 'A infinito', 'A la integral'],
    right: 2,
    why: 'Hay cada vez más franjas, pero cada una mide menos. El límite de la suma es la integral.',
  },
  {
    question: 'Varios métodos dan casi el mismo número. ¿Qué demuestra eso?',
    options: ['Que el contorno es perfecto', 'Que el cálculo es correcto para ese contorno', 'Que la foto no tiene sombras'],
    right: 1,
    why: 'Todos miden la misma selección. Si el contorno está mal, todos coincidirán en un área equivocada.',
  },
]
