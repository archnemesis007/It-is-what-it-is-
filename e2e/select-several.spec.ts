import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng, rampImage, readRow } from './helpers'

/** What each slide would export as. Equal means nothing moved by even a pixel. */
async function exported(page: Page) {
  const slides = await exportPng(page)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  return slides.map(({ data }) => data.toString('base64'))
}

/** Where a slide's shapes are along one row of the export, as [first, last] pixel of each run. */
async function runs(page: Page, y: number) {
  const [slide] = await exportPng(page)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  const { red } = await readRow(page, slide!.data, y)
  const found: [number, number][] = []
  red.forEach((value, x) => {
    if (value === 255) return
    const last = found.at(-1)
    if (last && last[1] === x - 1) last[1] = x
    else found.push([x, x])
  })
  return found
}

const dock = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const shapeOn = async (page: Page, press: string, times: number) => {
  await dock(page, 'Shape').click()
  await dock(page, 'Close panel').click()
  for (let i = 0; i < times; i++) await page.keyboard.press(press)
  await page.keyboard.press('Escape')
}

test('three photos group and move together, and undo at once', async ({ page }) => {
  await createBlank(page, 3)
  await page
    .getByTestId('photo-input')
    .setInputFiles([
      await rampImage(page, 'a.png'),
      await rampImage(page, 'b.png', 1000, 1000),
      await rampImage(page, 'c.png', 800, 1000),
    ])
  await dock(page, 'Layers').click()
  await expect(page.locator('li[data-selected]')).toHaveCount(3)
  await page.keyboard.press('Escape')
  const before = await exported(page)

  await page.keyboard.press('Control+a')
  await dock(page, 'Group').click()
  await expect(page.getByText('Slide 1, Group 1')).toBeVisible()
  await page.keyboard.press('Escape')

  // One click on any of them takes all three.
  const stage = (await page.getByTestId('stage').boundingBox())!
  const middle = { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 }
  await page.mouse.click(middle.x, middle.y)
  await expect(page.locator('li[data-selected=true]')).toHaveCount(3)
  await expect(dock(page, 'Ungroup')).toBeVisible()

  await page.mouse.move(middle.x, middle.y)
  await page.mouse.down()
  await page.mouse.move(middle.x + 30, middle.y + 25, { steps: 6 })
  await page.mouse.up()
  const moved = await exported(page)
  expect(moved.every((slide, i) => slide !== before[i])).toBe(true)
  await dock(page, 'Undo').click()
  expect(await exported(page)).toEqual(before)
})

test('a box selects things, which then align, space, resize and rotate', async ({ page }) => {
  await createBlank(page, 1)
  // Three squares on slide 1, unevenly spread.
  await shapeOn(page, 'Shift+ArrowLeft', 11)
  await shapeOn(page, 'Shift+ArrowRight', 11)
  await shapeOn(page, 'Shift+ArrowRight', 3)
  const start = await runs(page, 675)
  await dock(page, 'Layers').click()

  const stage = (await page.getByTestId('stage').boundingBox())!
  const chosen = page.locator('li[data-selected=true]')
  await page.keyboard.down('Shift')
  await page.mouse.move(stage.x + 8, stage.y + 8)
  await page.mouse.down()
  await page.mouse.move(stage.x + stage.width - 8, stage.y + stage.height - 8, { steps: 5 })
  await page.mouse.up()
  await page.keyboard.up('Shift')
  await expect(chosen).toHaveCount(3)

  await dock(page, 'Align').click()
  await dock(page, 'Space across').click()
  await dock(page, 'Align left edges').click()
  await dock(page, 'Close panel').click()
  await page.keyboard.press('Escape')
  const aligned = await runs(page, 675)
  expect(aligned).toHaveLength(1)
  expect(aligned[0]![0]).toBe(start[0]![0])
  await dock(page, 'Undo').click()
  await dock(page, 'Undo').click()
  expect(await runs(page, 675)).toEqual(start)
  // The canvas fits one 360 by 450 slide with a margin of 32, and the row of squares spans it.
  const scale = Math.min((stage.width - 64) / 360, (stage.height - 64) / 450)
  const middle = { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 }
  const drag = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 6 })
    await page.mouse.up()
  }
  await page.keyboard.press('Control+a')
  const corner = { x: middle.x + 180 * scale, y: middle.y + 70 * scale }
  await drag(corner, { x: middle.x, y: middle.y })
  await page.keyboard.press('Escape')
  // Half the size, held at the opposite corner, and still in the same arrangement.
  const [half] = await runs(page, 570)
  expect(half![0]).toBe(0)
  expect(Math.abs(half![1] - 540)).toBeLessThan(6)
  await dock(page, 'Undo').click()
  expect(await runs(page, 675)).toEqual(start)

  await page.keyboard.press('Control+a')
  const handle = { x: middle.x, y: middle.y - 70 * scale - 26 }
  await drag(handle, { x: middle.x + 150, y: middle.y })
  await page.keyboard.press('Escape')
  // A quarter turn about the middle: the row of squares is now a column, 140 wide.
  const [column] = await runs(page, 675)
  expect(Math.abs(column![0] - 330)).toBeLessThan(4)
  expect(Math.abs(column![1] - 750)).toBeLessThan(4)
  await dock(page, 'Undo').click()
  expect(await runs(page, 675)).toEqual(start)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('Select collects by tapping, and one finger moves them all', async ({ page }) => {
    await createBlank(page, 1)
    await shapeOn(page, 'Shift+ArrowUp', 13)
    await shapeOn(page, 'Shift+ArrowDown', 13)
    const stage = (await page.getByTestId('stage').boundingBox())!
    const scale = Math.min((stage.width - 64) / 360, (stage.height - 64) / 450)
    const middle = { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 }
    const upper = { x: middle.x, y: middle.y - 130 * scale }
    const lower = { x: middle.x, y: middle.y + 130 * scale }

    await dock(page, 'Select').tap()
    await page.touchscreen.tap(upper.x, upper.y)
    await expect(page.getByText('Tap things to select them.')).toBeVisible()
    await page.touchscreen.tap(lower.x, lower.y)
    await expect(page.getByText('2 selected')).toBeVisible()
    // A near miss keeps them, and a second tap takes one out.
    await page.touchscreen.tap(middle.x, middle.y)
    await expect(page.getByText('2 selected')).toBeVisible()
    await page.touchscreen.tap(lower.x, lower.y)
    await expect(page.getByText('2 selected')).toBeHidden()
    await page.touchscreen.tap(lower.x, lower.y)
    await dock(page, 'Group').tap()

    const top = await runs(page, 285)
    const bottom = await runs(page, 1065)
    expect(top).toEqual(bottom)
    await page.touchscreen.tap(upper.x, upper.y)
    await expect(dock(page, 'Ungroup')).toBeVisible()

    const session = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x === undefined ? [] : [{ x, y: upper.y }],
      })
    await touch('touchStart', upper.x)
    for (const by of [8, 20, 35, 41]) await touch('touchMove', upper.x + by)
    await touch('touchEnd')
    const movedTop = await runs(page, 285)
    expect(movedTop[0]![0]).toBeGreaterThan(top[0]![0] + 90)
    expect(await runs(page, 1065)).toEqual(movedTop)
    await dock(page, 'Undo').tap()
    expect(await runs(page, 285)).toEqual(top)
    expect(await runs(page, 1065)).toEqual(bottom)
  })
})
