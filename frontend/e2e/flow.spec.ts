import { expect, test, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const example = (name: string) => fileURLToPath(new URL(`../../examples/${name}`, import.meta.url))
const number = async (page: Page, id: string) =>
  Number((await page.getByTestId(id).innerText()).replace(/[^\d.].*$/s, '').replaceAll(',', ''))
const numberFull = async (page: Page, id: string) =>
  Number(/[\d,.]+/.exec(await page.getByTestId(id).innerText())![0].replaceAll(',', ''))

async function upload(page: Page, file: string) {
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(page.locator('canvas[data-ready=true]')).toBeVisible()
}
const share = async (page: Page) => Number(/[\d.]+/.exec(await page.getByTestId('share').innerText())![0])
const calculate = async (page: Page) => {
  await page.getByRole('button', { name: 'The outline is right, calculate' }).click()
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
  const area = await numberFull(page, 'area')
  expect(Math.abs(area / 149061.2 - 1)).toBeLessThan(0.015)
  await expect(page.locator('[data-layer=curves] path')).toHaveCount(2)
  await expect(page.locator('.katex-error')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Write the integral' })).toBeVisible()
  await page.getByRole('tab', { name: 'Simple and fun' }).click()
  await expect(page.getByText('Slice it like bread')).toBeVisible()
  await expect(page.locator('#steps')).toContainText(area.toLocaleString('en-US'))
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
    const [area, truth] = [await numberFull(page, 'area'), await numberFull(page, 'true-area')]
    if (i === 1) expect(area).toBeCloseTo(7.12, 1) // the coin has a scale: cm²
    else expect(Math.abs(area / truth - 1)).toBeLessThan(0.08)
    await page.getByRole('button', { name: /IntegralVision/ }).click()
  }
})

test('the selection can be corrected and the area follows', async ({ page }) => {
  await upload(page, example('leaf.jpg'))
  const start = await share(page)
  await page.getByText('Erase', { exact: true }).click()
  await drag(page, [[0.3, 0.5], [0.7, 0.5]])
  const erased = await share(page)
  expect(erased).toBeLessThan(start)
  await page.getByRole('button', { name: 'Undo' }).click()
  expect(await share(page)).toBeCloseTo(start, 1)
  await page.getByText('Paint', { exact: true }).click()
  await drag(page, [[0.1, 0.1], [0.4, 0.1]])
  expect(await share(page)).toBeGreaterThan(start)
  await page.getByText('Trace', { exact: true }).click()
  await drag(page, [[0.3, 0.4], [0.5, 0.4], [0.5, 0.6], [0.3, 0.6], [0.3, 0.41]])
  expect(await share(page)).toBeCloseTo(4, 0)
  await calculate(page)
  expect(Math.abs((await numberFull(page, 'area')) / 30000 - 1)).toBeLessThan(0.05)
  // Coming back keeps the correction.
  await page.getByRole('button', { name: 'Adjust the selection' }).click()
  await expect(page.locator('canvas[data-ready=true]')).toBeVisible()
  await expect(page.getByTestId('share')).toContainText(/ [34]\.\d/)
})

test('a rectangle makes the app look inside it', async ({ page }) => {
  await upload(page, example('lake.jpg'))
  await page.getByText('Rectangle', { exact: true }).click()
  await drag(page, [[0.18, 0.18], [0.82, 0.8]])
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect.poll(() => share(page)).toBeGreaterThan(15)
  expect(await share(page)).toBeLessThan(24)
})

test('a scale line gives real units', async ({ page }) => {
  await upload(page, example('coin.jpg'))
  await page.getByText('Set scale', { exact: true }).click()
  await drag(page, [[0.16, 0.8533], [0.86, 0.8533]])
  const button = page.getByRole('button', { name: 'The outline is right, calculate' })
  await expect(button).toBeDisabled()
  await page.getByLabel('Length of the line').fill('5')
  await calculate(page)
  await expect(page.getByTestId('area')).toContainText('cm²')
  expect(await number(page, 'area')).toBeCloseTo(7.1, 0)
})

test('an empty selection is explained', async ({ page }) => {
  await upload(page, example('leaf.jpg'))
  await page.getByRole('button', { name: 'Clear' }).click()
  await page.getByRole('button', { name: 'The outline is right, calculate' }).click()
  await expect(page.getByRole('alert')).toContainText('Nothing is selected')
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
  await expect(page.getByRole('alert')).toContainText('No object stood out')
  await page.getByText('Trace', { exact: true }).click()
  await drag(page, [[0.2, 0.2], [0.8, 0.2], [0.8, 0.8], [0.2, 0.8], [0.2, 0.21]])
  await calculate(page)
  expect(Math.abs((await numberFull(page, 'area')) / (240 * 180) - 1)).toBeLessThan(0.03)
})

test('a file that only pretends to be an image is refused', async ({ page }) => {
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles({
    name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not an image'),
  })
  await expect(page.getByRole('alert')).toContainText('not a PNG, JPG or WEBP')
})

test('strips, fit and downloads', async ({ page }) => {
  await upload(page, example('washer.jpg'))
  await calculate(page)
  await page.getByLabel(/Number of strips/).fill('10')
  await expect(page.locator('[data-layer=strips] rect')).toHaveCount(14)
  await page.getByRole('combobox', { name: /^Curves/ }).selectOption('2')
  await expect(page.getByText('Calculating the area')).toHaveCount(0)
  await expect(page.locator('#steps')).toContainText('degree 2')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download figure' }).click()
  expect((await download).suggestedFilename()).toBe('integralvision.png')
})
