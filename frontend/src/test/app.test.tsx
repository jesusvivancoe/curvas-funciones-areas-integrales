import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import App from '../App'
import Result from '../components/Result'
import { I18nProvider } from '../lib/i18n'
import type { Analysis } from '../lib/types'
import raw from './fixtures.json'

const { circle, ring } = raw as unknown as Record<'circle' | 'ring', Analysis>
const show = (ui: ReactNode) => render(<I18nProvider>{ui}</I18nProvider>)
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
  fireEvent.change(screen.getByLabelText('Analyze an image', { selector: 'input' }), {
    target: { files: [file] },
  })

function result(a: Analysis, props = {}) {
  const spies = { onDegree: vi.fn(), onFigure: vi.fn(), onAdjust: vi.fn(), onOther: vi.fn() }
  show(<Result a={a} imageUrl="blob:x" trueArea={null} busy={false} {...spies} {...props} />)
  return spies
}

describe('start page', () => {
  it('shows the headline, the main action and the examples', async () => {
    server({
      '/api/examples': () =>
        Response.json([
          { id: 'leaf', title: { en: 'Leaf', es: 'Hoja' }, note: { en: 'n', es: 'n' }, url: '/l',
            width: 4, height: 3, true_area_px2: 1, scale: null },
        ]),
    })
    show(<App />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'See the world through integrals.')
    expect(screen.getByRole('button', { name: 'Analyze an image' })).toBeEnabled()
    expect(await screen.findByRole('button', { name: /Leaf/ })).toBeInTheDocument()
  })

  it('offers to retry when the examples fail', async () => {
    let calls = 0
    server({ '/api/examples': () => (calls++ ? Response.json([]) : failure('internal', 500)) })
    show(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.queryByText(/could not be loaded/)).toBeNull())
  })

  it('switches language and theme', async () => {
    server({})
    show(<App />)
    await userEvent.selectOptions(screen.getByLabelText('Language'), 'es')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mira el mundo')
    expect(document.documentElement.lang).toBe('es')
    const before = document.documentElement.classList.contains('dark')
    await userEvent.click(screen.getByRole('button', { name: /Usar tema/ }))
    expect(document.documentElement.classList.contains('dark')).toBe(!before)
  })

  it('makes the strips of the hero converge', () => {
    server({})
    show(<App />)
    const gap = () => Math.abs(Number(screen.getByText('Difference').nextSibling!.textContent))
    const wide = gap()
    fireEvent.change(screen.getByRole('slider'), { target: { value: '100' } })
    expect(gap()).toBeLessThan(wide / 5)
  })
})

describe('upload', () => {
  it('refuses other files without calling the server', async () => {
    const fetch = server({})
    show(<App />)
    upload(png('a.pdf', 'application/pdf'))
    expect(await screen.findByRole('alert')).toHaveTextContent('not a PNG, JPG or WEBP')
    expect(fetch.mock.calls.every(([url]) => !url.endsWith('/segment'))).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: 'Close message' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows progress, then the error of the server in plain words', async () => {
    let answer: (r: Response) => void = () => {}
    server({ '/api/segment': () => new Promise<Response>((r) => (answer = r)) })
    show(<App />)
    upload(png())
    expect(await screen.findByRole('status')).toHaveTextContent('Looking for the object')
    await act(async () => answer(failure('corrupt_image', 422)))
    expect(await screen.findByRole('alert')).toHaveTextContent('damaged')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('opens the editor with the proposal marked as not checked', async () => {
    server({ '/api/segment': () => Response.json(raw.segmentation) })
    show(<App />)
    upload(png())
    expect(await screen.findByText('Does the yellow area match the object?')).toBeVisible()
    expect(screen.getByText(/Nobody has checked this outline yet/)).toBeVisible()
  })
})

describe('result', () => {
  it('shows the calculated numbers', () => {
    result(circle)
    expect(screen.getByTestId('area')).toHaveTextContent(
      `${circle.area_px2.toLocaleString('en-US')}px²`)
    for (const m of circle.methods) {
      expect(document.querySelector(`[data-method=${m.id}]`)).toHaveTextContent(
        Math.round(m.area).toLocaleString('en-US'))
    }
    expect(screen.getByText(/square pixels. It says nothing about/)).toBeVisible()
  })

  it('switches between the two explanations with mouse and keyboard', async () => {
    result(circle)
    const panel = screen.getByRole('tabpanel')
    expect(within(panel).getByText('Write the integral')).toBeVisible()
    await userEvent.click(screen.getByRole('tab', { name: 'Simple and fun' }))
    expect(within(panel).getByText('Cover it with little squares')).toBeVisible()
    await userEvent.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: 'Mathematical' })).toHaveFocus()
    expect(within(panel).getByText('Write the integral')).toBeVisible()
  })

  it('renders every formula without KaTeX errors', async () => {
    result(ring)
    expect(document.querySelectorAll('.katex').length).toBeGreaterThan(10)
    expect(document.querySelector('.katex-error')).toBeNull()
  })

  it('draws the strips on demand and reports their sum', () => {
    result(circle)
    expect(document.querySelector('[data-layer=strips]')).toBeNull()
    fireEvent.change(screen.getByRole('slider'), { target: { value: '8' } })
    expect(document.querySelectorAll('[data-layer=strips] rect')).toHaveLength(8)
    const eight = circle.strip_series.find((s) => s.n === 8)!
    expect(screen.getByRole('status')).toHaveTextContent(
      Math.round(eight.area).toLocaleString('en-US'))
  })

  it('lists the pieces only when the region was split', () => {
    result(ring)
    expect(screen.getByText('Pieces of the integral')).toBeVisible()
    expect(screen.getAllByText(/^Piece \d$/)).toHaveLength(ring.integral.pieces.length)
  })

  it('prefers real units when there is a scale', () => {
    const physical = { unit: 'cm' as const, area: 7.1213, integral_area: 7.12, low: 7, high: 7.24 }
    result({ ...circle, physical })
    expect(screen.getByTestId('area')).toHaveTextContent('7.12cm²')
    expect(screen.getByText('Estimated real area')).toBeVisible()
  })

  it('asks for another fit and for a new selection', async () => {
    const spies = result(circle)
    await userEvent.selectOptions(screen.getByLabelText('Curves'), '3')
    expect(spies.onDegree).toHaveBeenCalledWith(3)
    await userEvent.click(screen.getByRole('button', { name: 'Adjust the selection' }))
    expect(spies.onAdjust).toHaveBeenCalled()
  })
})
