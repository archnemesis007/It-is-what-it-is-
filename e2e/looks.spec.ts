import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** Three flat colours, one photo each. */
async function colors(page: Page) {
  return Promise.all(
    ['rgb(200 70 50)', 'rgb(60 140 90)', 'rgb(70 90 190)'].map(async (color, i) => {
      const data = await page.evaluate((fill) => {
        const canvas = document.createElement('canvas')
        canvas.width = 800
        canvas.height = 500
        const context = canvas.getContext('2d')!
        context.fillStyle = fill
        context.fillRect(0, 0, 800, 500)
        return canvas.toDataURL('image/png').split(',')[1]!
      }, color)
      return { name: `${i}.png`, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
    }),
  )
}

/** The average colour in the middle of each exported slide. Averaged, because looks add grain. */
async function exported(page: Page): Promise<number[][]> {
  const slides = await exportPng(page)
  await button(page, 'Close').click()
  return Promise.all(
    slides.map(({ data }) =>
      page.evaluate(async (base64) => {
        const response = await fetch(`data:image/png;base64,${base64}`)
        const bitmap = await createImageBitmap(await response.blob())
        const context = new OffscreenCanvas(100, 100).getContext('2d')!
        context.drawImage(bitmap, 490, 625, 100, 100, 0, 0, 100, 100)
        const pixels = context.getImageData(0, 0, 100, 100).data
        return [0, 1, 2].map((channel) => {
          let sum = 0
          for (let i = channel; i < pixels.length; i += 4) sum += pixels[i]!
          return Math.round(sum / 10_000)
        })
      }, data.toString('base64')),
    ),
  )
}

const spread = (color: number[]) => Math.max(...color) - Math.min(...color)

/** Selects the photo on the slide in view, and opens Looks. */
async function openLooks(page: Page) {
  const panel = page.getByRole('region', { name: 'Looks' })
  if (await panel.isVisible()) return
  const stage = (await page.getByTestId('stage').boundingBox())!
  await page.mouse.click(stage.x + stage.width / 2 - 10, stage.y + stage.height / 2 - 10)
  await expect(button(page, 'Looks')).toBeVisible()
  if (!(await panel.isVisible())) await button(page, 'Looks').click()
}

async function start(page: Page) {
  await createBlank(page, 3)
  await page.getByTestId('photo-input').setInputFiles(await colors(page))
  // There is something to undo once the photos are in.
  await expect(button(page, 'Undo')).toBeEnabled()
  await expect(page.getByText('Saved')).toBeVisible()
  await page.keyboard.press('Escape')
}

test('one look goes on every photo, and is saved with the draft', async ({ page }) => {
  await start(page)
  const before = await exported(page)
  for (const color of before) expect(spread(color)).toBeGreaterThan(50)

  await openLooks(page)
  await button(page, 'B&W').click()
  const one = await exported(page)
  expect(one.filter((color) => spread(color) <= 2)).toHaveLength(1)

  await openLooks(page)
  await button(page, 'Apply to all photos').click()
  await expect(button(page, 'Apply to all photos')).toBeDisabled()
  const all = await exported(page)
  for (const color of all) expect(spread(color)).toBeLessThanOrEqual(2)

  // Saved with the draft.
  await expect(page.getByText('Saved')).toBeVisible()
  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()
  expect(await exported(page)).toEqual(all)
})

test('undo takes a look off every photo at once', async ({ page }) => {
  await start(page)
  const before = await exported(page)
  await openLooks(page)
  await button(page, 'Golden').click()
  const one = await exported(page)
  await openLooks(page)
  await button(page, 'Apply to all photos').click()
  expect(await exported(page)).not.toEqual(one)
  await button(page, 'Undo').click()
  expect(await exported(page)).toEqual(one)
  await button(page, 'Undo').click()
  expect(await exported(page)).toEqual(before)
})

test('intensity goes from the plain photo to the full look', async ({ page }) => {
  await start(page)
  const before = await exported(page)
  const at = async (intensity: number) => {
    await openLooks(page)
    await page.getByRole('slider', { name: 'Intensity' }).fill(String(intensity))
    await page.getByRole('slider', { name: 'Intensity' }).blur()
    return exported(page)
  }
  await openLooks(page)
  await button(page, 'B&W').click()
  const changed = (await exported(page)).findIndex((color) => spread(color) <= 2)
  expect(spread((await at(50))[changed]!)).toBeGreaterThan(20)
  expect(spread((await at(50))[changed]!)).toBeLessThan(spread(before[changed]!) - 20)
  expect(await at(0)).toEqual(before)
})

test('a copied style pastes onto several photos', async ({ page }) => {
  await start(page)
  await openLooks(page)
  await expect(button(page, 'Paste style')).toBeDisabled()
  await button(page, 'B&W').click()
  await button(page, 'Copy style').click()
  await expect(button(page, 'Style copied')).toBeVisible()
  await button(page, 'None').click()
  await expect(button(page, 'Paste style')).toBeEnabled()
  await button(page, 'Close panel').click()

  await page.keyboard.press('Control+a')
  await button(page, 'Paste style').click()
  for (const color of await exported(page)) expect(spread(color)).toBeLessThanOrEqual(2)
  await button(page, 'Undo').click()
  for (const color of await exported(page)) expect(spread(color)).toBeGreaterThan(50)
})
