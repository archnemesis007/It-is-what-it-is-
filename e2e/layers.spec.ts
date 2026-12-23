import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng, readRow } from './helpers'

const ORANGE = [240, 166]
const RED = [200, 50]

/** Red and green at a point of the exported slide, measured from its centre in export px. */
async function exportedColour(page: Page, fromCentre: number) {
  const [slide] = await exportPng(page)
  const row = await readRow(page, slide!.data, 675)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  return [row.red[540 + fromCentre], row.green[540 + fromCentre]]
}

/** One slide with an orange rectangle and, exactly on top of it, a red oval. */
async function stackTwoShapes(page: Page) {
  await createBlank(page, 1)
  await page.getByRole('button', { name: 'Shape', exact: true }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Shape', exact: true }).click()
  await page.getByRole('button', { name: 'Oval' }).click()
  await page.getByRole('button', { name: 'Colour #c8321f' }).click()
  await page.getByRole('button', { name: 'Close panel' }).click()
  await page.getByRole('button', { name: 'Layers', exact: true }).click()
}

const rows = (page: Page) =>
  page.getByRole('complementary', { name: 'Layers' }).getByRole('listitem').allInnerTexts()

test('dragging a layer changes what is on top, as one undo step', async ({ page }) => {
  await stackTwoShapes(page)
  expect(await rows(page)).toEqual([
    expect.stringContaining('Oval'),
    expect.stringContaining('Rectangle'),
  ])
  expect(await exportedColour(page, 0)).toEqual(RED)

  const handle = (await page.getByRole('button', { name: /^Move Oval/ }).boundingBox())!
  const x = handle.x + handle.width / 2
  const y = handle.y + handle.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 50, { steps: 6 })
  // The drag follows animation frames, so give it two to catch up.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
  await page.mouse.up()

  await expect
    .poll(() => rows(page))
    .toEqual([expect.stringContaining('Rectangle'), expect.stringContaining('Oval')])
  expect(await exportedColour(page, 0)).toEqual(ORANGE)

  await page.getByRole('button', { name: 'Undo' }).click()
  expect(await exportedColour(page, 0)).toEqual(RED)
})

test('the keyboard reorders layers and keeps its place', async ({ page }) => {
  await stackTwoShapes(page)
  const handle = page.getByRole('button', { name: /^Move Oval/ })
  await handle.focus()
  await page.keyboard.press('ArrowDown')
  await expect(handle).toBeFocused()
  expect((await rows(page))[0]).toContain('Rectangle')
  await page.keyboard.press('ArrowUp')
  expect((await rows(page))[0]).toContain('Oval')
})

test('hidden layers are not exported, and stay hidden after a reload', async ({ page }) => {
  await stackTwoShapes(page)
  await page.getByRole('button', { name: 'Hide Oval' }).click()
  expect(await exportedColour(page, 0)).toEqual(ORANGE)

  await expect(page.getByText('Saved on this device')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Layers', exact: true }).click()
  await page.getByRole('button', { name: 'Show Oval' }).click()
  expect(await exportedColour(page, 0)).toEqual(RED)
})

test('a covered element can be picked in the list and dragged out', async ({ page }) => {
  await stackTwoShapes(page)
  await page.getByRole('button', { name: /^Rectangle/ }).click()

  const stage = (await page.getByTestId('stage').boundingBox())!
  const centre = { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 }
  await page.mouse.move(centre.x, centre.y)
  await page.mouse.down()
  await page.mouse.move(centre.x + 110, centre.y, { steps: 6 })
  await page.mouse.up()

  // The oval, 210 px in radius, has not moved. The rectangle now reaches out beyond it.
  expect(await exportedColour(page, 0)).toEqual(RED)
  expect(await exportedColour(page, 260)).toEqual(ORANGE)
  expect(await exportedColour(page, -260)).toEqual([255, 255])
})
