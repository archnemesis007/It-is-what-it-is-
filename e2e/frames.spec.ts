import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng, rampImage, readRow } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** The canvas fits one 360 by 450 slide with a margin of 32. Turns slide px into screen px. */
async function onScreen(page: Page) {
  const stage = (await page.getByTestId('stage').boundingBox())!
  const scale = Math.min((stage.width - 64) / 360, (stage.height - 64) / 450)
  return (x: number, y: number) => ({
    x: stage.x + stage.width / 2 + (x - 180) * scale,
    y: stage.y + stage.height / 2 + (y - 225) * scale,
  })
}

async function select(page: Page) {
  const { x, y } = (await onScreen(page))(180, 225)
  await page.mouse.click(x, y)
}

/** Adds the photo. Its green is 90 everywhere, and the slide's is 255. */
async function start(page: Page) {
  await createBlank(page, 1)
  await page.getByTestId('photo-input').setInputFiles([await rampImage(page, 'ramp.png')])
  await expect(button(page, 'Crop')).toBeVisible()
}

async function slide(page: Page) {
  const [file] = await exportPng(page)
  await button(page, 'Close').click()
  return (y: number) => readRow(page, file!.data, y)
}

const photoIn = (row: { green: number[] }) =>
  row.green.flatMap((green, x) => (Math.abs(green - 90) <= 1 ? x : []))

async function straighten(page: Page, degrees: number) {
  await page.getByRole('slider', { name: 'Straighten' }).fill(String(degrees))
}

test('a photo straightened by 10 degrees leaves no empty corners', async ({ page }) => {
  await start(page)
  const before = await slide(page)
  const frame = photoIn(await before(675))
  const height = frame.length / 1.6
  const rows = [675 - height / 2 + 2, 675, 675 + height / 2 - 3].map(Math.round)

  await select(page)
  await button(page, 'Crop').click()
  await straighten(page, 10)
  await button(page, 'Done').click()
  const after = await slide(page)
  for (const y of rows) expect(photoIn(await after(y))).toEqual(frame)
  // It really has turned: the colours that ran straight down now lean.
  const [top, , bottom] = await Promise.all(rows.map(after))
  expect(Math.abs(top!.red[540]! - bottom!.red[540]!)).toBeGreaterThan(15)

  // The editor shows the same as the export.
  await page.keyboard.press('Escape')
  const at = await onScreen(page)
  const stage = (await page.getByTestId('stage').boundingBox())!
  const picture = await page.getByTestId('stage').screenshot()
  for (const y of [675 - 200, 675 + 200]) {
    const seen = await readRow(page, picture, Math.round(at(0, y / 3).y - stage.y))
    const saved = await after(y)
    for (const x of [frame[30]!, 540, frame.at(-30)!]) {
      const shown = seen.red[Math.round(at(x / 3, 0).x - stage.x)]!
      expect(Math.abs(shown - saved.red[x]!)).toBeLessThanOrEqual(3)
    }
  }

  // The resize box still sits on the frame, not around the hidden parts of the turned photo.
  await select(page)
  const edge = at((frame.at(-1)! + 1) / 3, 225)
  await page.keyboard.down('Alt')
  await page.mouse.move(edge.x, edge.y)
  await page.mouse.down()
  await page.mouse.move(edge.x - 30, edge.y, { steps: 5 })
  await page.mouse.up()
  await page.keyboard.up('Alt')
  const narrower = photoIn(await (await slide(page))(675))
  expect(narrower.length).toBeLessThan(frame.length - 50)
})

test('crop mode fits, fills, reshapes and resets without closing', async ({ page }) => {
  await start(page)
  await button(page, 'Crop').click()
  const crop = page.getByRole('region', { name: 'Crop' })
  await button(page, '1:1').click()
  await expect(button(page, '1:1')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Fit whole photo').click()
  await expect(crop).toBeVisible()
  await button(page, 'Done').click()
  const fitted = await slide(page)
  const across = photoIn(await fitted(675))
  // All of a 1600 by 1000 photo in a square: as wide as the frame, with gaps above and below.
  const middle = across.length / 1.6 / 2
  expect(photoIn(await fitted(Math.round(675 - middle + 3))).length).toBe(across.length)
  expect(photoIn(await fitted(Math.round(675 - middle - 5)))).toEqual([])

  await select(page)
  await button(page, 'Crop').click()
  await button(page, 'Undo').click()
  await expect(button(page, 'Fill frame')).toHaveAttribute('aria-pressed', 'true')
  await straighten(page, -20)
  await button(page, 'Reset').click()
  await expect(crop.getByText('0°')).toBeVisible()
  await expect(button(page, 'Reset')).toBeDisabled()
  await button(page, 'Done').click()
  const filled = await slide(page)
  expect(photoIn(await filled(Math.round(675 - middle - 5))).length).toBe(across.length)
})

test('frame shapes and a polaroid edge are exported and survive a reload', async ({ page }) => {
  await start(page)
  const frame = photoIn(await (await slide(page))(675))
  const height = frame.length / 1.6
  const nearTop = Math.round(675 - height / 2 + 6)
  const nearBottom = Math.round(675 + height / 2 - 60)
  await select(page)
  await button(page, 'Frame').click()
  await button(page, 'Heart').click()
  await expect(page.getByRole('slider', { name: 'Corners', exact: true })).toBeHidden()
  const heart = await slide(page)
  expect(photoIn(await heart(675)).length).toBeGreaterThan(frame.length * 0.7)
  // Only near the point is there anything this low.
  const point = photoIn(await heart(nearBottom))
  expect(point.length).toBeGreaterThan(10)
  expect(point.length).toBeLessThan(frame.length / 2)

  await select(page)
  if (!(await button(page, 'Film').isVisible())) await button(page, 'Frame').click()
  await button(page, 'Film').click()
  const film = await slide(page)
  expect(photoIn(await film(nearTop))).toEqual([])
  expect((await film(nearTop)).green.filter((green) => green < 40).length).toBeGreaterThan(200)

  await select(page)
  if (!(await button(page, 'Rectangle').isVisible())) await button(page, 'Frame').click()
  await button(page, 'Rectangle').click()
  await page.getByRole('slider', { name: 'Border', exact: true }).fill('8')
  await page.getByRole('slider', { name: 'Polaroid edge', exact: true }).fill('40')
  const polaroid = await slide(page)
  expect(photoIn(await polaroid(675)).length).toBe(frame.length - 48)
  expect(photoIn(await polaroid(nearBottom))).toEqual([])
  await expect(page.getByText('Saved on this device')).toBeVisible()
  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()
  const again = await slide(page)
  expect(photoIn(await again(675)).length).toBe(frame.length - 48)
  expect(photoIn(await again(nearBottom))).toEqual([])
})
