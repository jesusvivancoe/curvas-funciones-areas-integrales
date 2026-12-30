import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import Result from '../components/Result'
import { int, texInt } from '../lib/format'
import { newGame } from '../lib/game'
import type { Analysis } from '../lib/types'
import raw from './fixtures.json'

const { circle, ring } = raw as unknown as Record<'circle' | 'ring', Analysis>
/** The matcher turns every kind of space into a normal one. */
const plain = (text: string) => text.replace(/\s/g, ' ')
const png = (name = 'photo.png', type = 'image/png') => new File(['x'], name, { type })

function server(routes: Record<string, () => Response | Promise<Response>>) {
  const fetch = vi.fn((url: string) => {
    const hit = Object.entries(routes).find(([path]) => url.endsWith(path))
    return Promise.resolve(hit ? hit[1]() : Response.json([]))
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}
const failure = (code: string, status: number) =>
  Response.json({ error: { code, message: code } }, { status })

const upload = (file: File) =>
  fireEvent.change(screen.getByLabelText('Elige una foto', { selector: 'input' }), {
    target: { files: [file] },
  })

function result(a: Analysis, props = {}) {
  const spies = { onDegree: vi.fn(), onFigure: vi.fn(), onAdjust: vi.fn(), onOther: vi.fn(), onQuiz: vi.fn() }
  render(<Result a={a} imageUrl="blob:x" trueArea={null} busy={false} game={newGame} guess={null} {...spies} {...props} />)
  return spies
}

describe('start page', () => {
  it('shows the headline, the main action and the examples', async () => {
    server({
      '/api/examples': () =>
        Response.json([
          { id: 'leaf', title: 'Hoja', note: 'n', url: '/l',
            width: 4, height: 3, true_area_px2: 1, scale: null },
        ]),
    })
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Mira el mundo a través de integrales')
    expect(screen.getByRole('button', { name: /Elige una foto/ })).toBeEnabled()
    expect(await screen.findByRole('button', { name: /Hoja/ })).toBeInTheDocument()
  })

  it('offers to retry when the examples fail', async () => {
    let calls = 0
    server({ '/api/examples': () => (calls++ ? Response.json([]) : failure('internal', 500)) })
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(screen.queryByText(/No se pudieron cargar/)).toBeNull())
  })

  it('switches theme and remembers it', async () => {
    server({})
    render(<App />)
    const before = document.documentElement.classList.contains('dark')
    await userEvent.click(screen.getByRole('button', { name: /Usar tema/ }))
    expect(document.documentElement.classList.contains('dark')).toBe(!before)
    expect(localStorage.getItem('iv-theme')).toBe(before ? 'light' : 'dark')
  })
})

describe('upload', () => {
  it('refuses other files without calling the server', async () => {
    const fetch = server({})
    render(<App />)
    upload(png('a.pdf', 'application/pdf'))
    expect(await screen.findByRole('alert')).toHaveTextContent('no es una imagen PNG, JPG o WEBP')
    expect(fetch.mock.calls.every(([url]) => !url.endsWith('/segment'))).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar mensaje' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows progress, then the error of the server in plain words', async () => {
    let answer: (r: Response) => void = () => {}
    server({ '/api/segment': () => new Promise<Response>((r) => (answer = r)) })
    render(<App />)
    upload(png())
    expect(await screen.findByRole('status')).toHaveTextContent('Buscando el objeto')
    await act(async () => answer(failure('corrupt_image', 422)))
    expect(await screen.findByRole('alert')).toHaveTextContent('dañada')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('opens the editor asking to check the proposal', async () => {
    server({ '/api/segment': () => Response.json(raw.segmentation) })
    render(<App />)
    upload(png())
    expect(await screen.findByText('¿Lo amarillo cubre todo el objeto?')).toBeVisible()
    expect(screen.getByText('Selección').closest('li')).toHaveAttribute('aria-current', 'step')
  })
})

describe('result', () => {
  it('shows the calculated numbers', () => {
    result(circle)
    expect(screen.getByTestId('area')).toHaveTextContent(
      texInt(circle.area_px2))
    for (const m of circle.methods) {
      expect(document.querySelector(`[data-method=${m.id}]`)).toHaveTextContent(
        plain(int(m.area)))
    }
    expect(screen.getByText(/está en píxeles cuadrados/)).toBeInTheDocument()
  })

  it('switches between the two explanations with mouse and keyboard', async () => {
    result(circle)
    const panel = document.querySelector<HTMLElement>('#steps')!
    expect(within(panel).getByText('La integral')).toBeVisible()
    await userEvent.click(screen.getByRole('tab', { name: 'Fácil de entender' }))
    expect(within(panel).getByText('Cúbrelo con cuadraditos')).toBeVisible()
    await userEvent.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'Con matemáticas' })).toHaveFocus()
    expect(within(panel).getByText('La integral')).toBeVisible()
  })

  it('renders every formula without KaTeX errors', async () => {
    result(ring)
    expect(document.querySelectorAll('.katex').length).toBeGreaterThan(10)
    expect(document.querySelector('.katex-error')).toBeNull()
  })

  it('walks the four levels with real numbers', async () => {
    result(circle)
    const tab = (name: RegExp) => screen.getByRole('tab', { name })
    expect(document.querySelector('[data-layer=classic]')).toBeInTheDocument()
    expect(screen.getByText('un círculo')).toBeVisible()
    await userEvent.click(tab(/Geometría analítica/))
    expect(document.querySelectorAll('[data-layer=analytic] rect')).toHaveLength(
      circle.journey.analytic.vertices)
    await userEvent.click(tab(/Cálculo integral/))
    fireEvent.change(screen.getByRole('slider'), { target: { value: '8' } })
    expect(document.querySelectorAll('[data-layer=strips] rect')).toHaveLength(8)
    const eight = circle.strip_series.find((s) => s.n === 8)!
    expect(screen.getByTestId('level-area').innerHTML).toContain(texInt(eight.area))
    await userEvent.click(screen.getByRole('button', { name: 'Llevar al límite' }))
    expect(document.querySelectorAll('[data-layer=curves] path')).toHaveLength(2)
    await userEvent.click(tab(/Computación/))
    fireEvent.change(screen.getByRole('slider'), { target: { value: '40' } })
    expect(document.querySelector('[data-layer=pixels]')).toHaveAttribute(
      'data-cells', String(circle.mask_pixels))
  })

  it('gives 100 points at the first try and 50 later', async () => {
    const spies = result(circle)
    await userEvent.click(screen.getByRole('button', { name: /Siempre, si mides/ }))
    expect(spies.onQuiz).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /de verdad un triángulo/ }))
    expect(spies.onQuiz).toHaveBeenLastCalledWith(0, 50)
    await userEvent.click(screen.getByRole('tab', { name: /Cálculo integral/ }))
    await userEvent.click(screen.getByRole('button', { name: 'A la integral' }))
    expect(spies.onQuiz).toHaveBeenLastCalledWith(2, 100)
  })

  it('typesets the text and numbers the equations', () => {
    result(circle)
    const panel = document.querySelector<HTMLElement>('#steps')!
    expect(panel.querySelectorAll('p .katex').length).toBeGreaterThan(10)
    const total = circle.explanations.math.reduce((n, s) => n + s.latex.length, 0)
    expect(within(panel).getByText(`(${total})`)).toBeInTheDocument()
    expect(circle.explanations.math.some((s) => s.text.includes('$'))).toBe(true)
    expect(screen.queryByText(/\$/)).toBeNull()
  })

  it('lists the pieces only when the region was split', () => {
    result(ring)
    expect(screen.getByText('Fórmulas de todas las piezas')).toBeVisible()
    expect(screen.getAllByText(/^Pieza \d$/)).toHaveLength(ring.integral.pieces.length)
  })

  it('prefers real units when there is a scale', () => {
    const physical = { unit: 'cm' as const, area: 7.1213, integral_area: 7.12, low: 7, high: 7.24 }
    result({ ...circle, physical })
    expect(screen.getByTestId('area')).toHaveTextContent('7.12')
    expect(screen.getByText('Área real estimada')).toBeVisible()
  })

  it('asks for another fit and for a new selection', async () => {
    const spies = result(circle)
    await userEvent.selectOptions(screen.getByRole('combobox', { hidden: true }), '3')
    expect(spies.onDegree).toHaveBeenCalledWith(3)
    await userEvent.click(screen.getByRole('button', { name: 'Corregir selección' }))
    expect(spies.onAdjust).toHaveBeenCalled()
  })
})
