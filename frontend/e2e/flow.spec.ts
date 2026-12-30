import { expect, test, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const example = (name: string) => fileURLToPath(new URL(`../../examples/${name}`, import.meta.url))
const value = async (page: Page, id: string) =>
  Number(await page.getByTestId(id).getAttribute('data-value'))

async function upload(page: Page, file: string) {
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(page.locator('canvas[data-ready=true]')).toBeVisible()
}
const share = async (page: Page) => Number(await page.locator('canvas').getAttribute('data-share'))
const calculate = async (page: Page) => {
  await page.getByRole('button', { name: 'Sí, calcular el área' }).click()
  // The estimate is asked once per photo.
  const skip = page.getByRole('button', { name: 'Saltar' })
  await expect(skip.or(page.getByTestId('area'))).toBeVisible()
  if (await skip.isVisible()) await skip.click()
  await expect(page.getByTestId('area')).toBeVisible()
}
async function drag(page: Page, points: [number, number][]) {
  const canvas = page.locator('canvas')
  await canvas.scrollIntoViewIfNeeded()
  const box = (await canvas.boundingBox())!
  const at = ([x, y]: [number, number]) => [box.x + x * box.width, box.y + y * box.height] as const
  await page.mouse.move(...at(points[0]!))
  await page.mouse.down()
  for (const p of points.slice(1)) await page.mouse.move(...at(p), { steps: 6 })
  await page.mouse.up()
}
const noSidewaysScroll = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(0)

test('upload, check, calculate and read both explanations', async ({ page }) => {
  const problems: string[] = []
  page.on('pageerror', (e) => problems.push(e.message))
  await upload(page, example('leaf.jpg'))
  await noSidewaysScroll(page)
  await calculate(page)
  const area = await value(page, 'area')
  expect(Math.abs(area / 149061.2 - 1)).toBeLessThan(0.015)
  await expect(page.locator('[data-layer=classic]')).toBeVisible()
  await expect(page.locator('.katex-error')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /La integral$/ })).toBeVisible()
  await page.getByRole('tab', { name: 'Fácil de entender' }).click()
  await expect(page.getByText('Córtalo como un pan')).toBeVisible()
  await noSidewaysScroll(page)
  expect(problems).toEqual([])
})

test('every example works from the start page', async ({ page }) => {
  await page.goto('/')
  await noSidewaysScroll(page)
  const cards = page.locator('main ul button')
  await expect(cards).toHaveCount(5)
  for (let i = 0; i < 5; i++) {
    await cards.nth(i).click()
    await expect(page.locator('canvas[data-ready=true]')).toBeVisible()
    await calculate(page)
    const [area, truth] = [await value(page, 'area'), await value(page, 'true-area')]
    if (i === 1) expect(area).toBeCloseTo(7.12, 1) // the coin has a scale: cm²
    else expect(Math.abs(area / truth - 1)).toBeLessThan(0.08)
    await page.getByRole('button', { name: /Curvas, funciones, áreas e integrales/ }).click()
  }
})

test('the selection can be corrected and the area follows', async ({ page }) => {
  await upload(page, example('leaf.jpg'))
  const start = await share(page)
  await page.getByText('Quitar', { exact: true }).click()
  await drag(page, [[0.3, 0.5], [0.7, 0.5]])
  const erased = await share(page)
  expect(erased).toBeLessThan(start)
  await page.getByRole('button', { name: 'Deshacer' }).click()
  expect(await share(page)).toBeCloseTo(start, 1)
  await page.getByText('Añadir', { exact: true }).click()
  await drag(page, [[0.1, 0.1], [0.4, 0.1]])
  expect(await share(page)).toBeGreaterThan(start)
  await page.getByText('Contorno', { exact: true }).click()
  await drag(page, [[0.3, 0.4], [0.5, 0.4], [0.5, 0.6], [0.3, 0.6], [0.3, 0.41]])
  expect(await share(page)).toBeCloseTo(4, 0)
  await calculate(page)
  expect(Math.abs((await value(page, 'area')) / 30000 - 1)).toBeLessThan(0.05)
  // Coming back keeps the correction.
  await page.getByRole('button', { name: 'Corregir selección' }).click()
  await expect(page.locator('canvas[data-ready=true]')).toBeVisible()
  await expect.poll(() => share(page)).toBeGreaterThan(3)
  expect(await share(page)).toBeLessThan(5)
})

test('a rectangle makes the app look inside it', async ({ page }) => {
  await upload(page, example('lake.jpg'))
  await page.getByText('Recuadro', { exact: true }).click()
  await drag(page, [[0.18, 0.18], [0.82, 0.8]])
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect.poll(() => share(page)).toBeGreaterThan(15)
  expect(await share(page)).toBeLessThan(24)
})

test('a scale line gives real units', async ({ page }) => {
  await upload(page, example('coin.jpg'))
  await page.getByText('Marca una medida').click()
  await drag(page, [[0.16, 0.8533], [0.86, 0.8533]])
  const button = page.getByRole('button', { name: 'Escribe cuánto mide la línea.' })
  await expect(button).toBeDisabled()
  await page.getByLabel('Esta línea mide').fill('5')
  await calculate(page)
  await expect(page.getByTestId('area')).toContainText('cm')
  expect(await value(page, 'area')).toBeCloseTo(7.1, 0)
})

test('a photo without an object can still be selected by hand', async ({ page }) => {
  await page.goto('/')
  const blank = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 400
    c.height = 300
    const g = c.getContext('2d')!
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 400, 300)
    return c.toDataURL('image/png').split(',')[1]!
  })
  await page.locator('input[type=file]').setInputFiles({
    name: 'blank.png', mimeType: 'image/png', buffer: Buffer.from(blank, 'base64'),
  })
  await expect(page.getByRole('alert')).toContainText('Ningún objeto destacó')
  await page.getByRole('button', { name: 'Sí, calcular el área' }).click()
  await expect(page.getByRole('alert')).toContainText('No hay nada seleccionado')
  await page.getByText('Contorno', { exact: true }).click()
  await drag(page, [[0.2, 0.2], [0.8, 0.2], [0.8, 0.8], [0.2, 0.8], [0.2, 0.21]])
  await calculate(page)
  expect(Math.abs((await value(page, 'area')) / (240 * 180) - 1)).toBeLessThan(0.03)
})

test('a file that only pretends to be an image is refused', async ({ page }) => {
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles({
    name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not an image'),
  })
  await expect(page.getByRole('alert')).toContainText('no es una imagen PNG, JPG o WEBP')
})

test('strips, fit and downloads', async ({ page }) => {
  await upload(page, example('washer.jpg'))
  await calculate(page)
  await page.getByRole('tab', { name: /Cálculo integral/ }).click()
  await page.getByRole('slider').fill('10')
  await expect(page.locator('[data-layer=strips] rect')).toHaveCount(14)
  await page.getByText('Tipo de curva').click()
  await page.getByRole('combobox', { name: 'Curvas' }).selectOption('2')
  await expect(page.getByText('Calculando el área')).toHaveCount(0)
  await expect(page.locator('#steps')).toContainText(/polinomios de grado/)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar figura' }).click()
  expect((await download).suggestedFilename()).toBe('curvas-funciones-areas-integrales.png')
})

test('the start page shows each technique with its formula and working', async ({ page }) => {
  await page.goto('/')
  const demo = page.getByRole('region', { name: 'Demostración con una hoja' })
  const seen = new Set<string>()
  for (const name of ['Geometría clásica', 'Geometría analítica', 'Cálculo integral', 'Computación']) {
    await demo.getByRole('button', { name }).click()
    seen.add(await demo.getByTestId('formula').innerText())
    await expect(demo.getByTestId('level-area')).toContainText('px')
    await noSidewaysScroll(page)
  }
  expect(seen.size).toBe(4)
})

test('picture, formula and final area stand together', async ({ page }, info) => {
  await upload(page, example('leaf.jpg'))
  await calculate(page)
  const plane = (await page.locator('#level [data-layer=classic]').boundingBox())!
  const area = (await page.locator('#level').getByTestId('area').boundingBox())!
  const formula = (await page.locator('#level').getByTestId('formula').boundingBox())!
  if (info.project.name.includes('mobile') || info.project.name.includes('móvil')) {
    expect(formula.y).toBeGreaterThan(plane.y)
  } else {
    expect(formula.x).toBeGreaterThan(plane.x + plane.width - 5)
    expect(area.x).toBeGreaterThan(plane.x + plane.width - 5)
  }
})

test('the steps lead back without losing the photo', async ({ page }) => {
  await upload(page, example('leaf.jpg'))
  await calculate(page)
  const steps = page.getByRole('navigation', { name: 'Pasos' })
  await steps.getByRole('button', { name: /Selección/ }).click()
  await expect(page.locator('canvas[data-ready=true]')).toBeVisible()
  await steps.getByRole('button', { name: /Foto/ }).click()
  await expect(page.getByRole('button', { name: /Elige una foto/ })).toBeVisible()
})

test('estimate, levels and challenges add up to the top rank', async ({ page }) => {
  await upload(page, example('leaf.jpg'))
  await page.getByRole('button', { name: 'Sí, calcular el área' }).click()
  await page.getByRole('slider', { name: 'Tu estimación, en porcentaje' }).fill('20')
  await page.getByRole('button', { name: 'Comprobar' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Dijiste 20 %' })).toBeVisible()
  const answers = [/de verdad un triángulo/, /con ecuaciones/, /A la integral/, /correcto para ese contorno/]
  for (const [i, name] of answers.entries()) {
    await page.locator(`#level-${i}`).click()
    await page.getByRole('button', { name }).click()
    await noSidewaysScroll(page)
  }
  const points = Number(/\d+/.exec(await page.getByTestId('points').innerText())![0])
  expect(points).toBeGreaterThanOrEqual(498)
  expect(points).toBeLessThanOrEqual(500)
})
