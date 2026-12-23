import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng, rampImage, readRow } from './helpers'

const dock = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function slides(page: Page, y: number) {
  const files = await exportPng(page)
  await dock(page, 'Close').click()
  return Promise.all(files.map(({ data }) => readRow(page, data, y)))
}

/** Where the shapes on slide 1 are along one row of the export, as [first, last] pixels. */
async function runs(page: Page, y: number) {
  const [slide] = await slides(page, y)
  const found: [number, number][] = []
  slide!.red.forEach((value, x) => {
    if (value === 255) return
    const last = found.at(-1)
    if (last && last[1] === x - 1) last[1] = x
    else found.push([x, x])
  })
  return found
}

/** The canvas fits one 360 by 450 slide with a margin of 32. Turns slide px into screen px. */
async function onScreen(page: Page) {
  const stage = (await page.getByTestId('stage').boundingBox())!
  const scale = Math.min((stage.width - 64) / 360, (stage.height - 64) / 450)
  return (x: number, y: number) => ({
    x: stage.x + stage.width / 2 + (x - 180) * scale,
    y: stage.y + stage.height / 2 + (y - 225) * scale,
  })
}

type Place = { x: number; y: number }
async function hold(page: Page, from: Place, to: Place) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
}

/** Adds a 140 px square to the middle of slide 1, then resizes it from its corner to `size`. */
async function addSquare(page: Page, size: number) {
  const at = await onScreen(page)
  await dock(page, 'Shape').click()
  await dock(page, 'Close panel').click()
  // Alt resizes about the centre and does not snap.
  await page.keyboard.down('Alt')
  await hold(page, at(250, 295), at(180 + size / 2, 225 + size / 2))
  await page.mouse.up()
  await page.keyboard.up('Alt')
}

test('the third in a row catches when its gap matches the first', async ({ page }) => {
  await createBlank(page, 1)
  const at = await onScreen(page)
  for (const x of [51, 141]) {
    await addSquare(page, 62)
    await page.keyboard.down('Alt')
    await hold(page, at(180, 225), at(x, 225))
    await page.mouse.up()
    await page.keyboard.up('Alt')
    await page.keyboard.press('Escape')
  }
  await addSquare(page, 62)
  // Two px short of matching, which nobody could see.
  await hold(page, at(180, 225), at(229, 226))
  await page.mouse.up()
  await page.keyboard.press('Escape')
  const [a, b, c] = await runs(page, 675)
  const gaps = [b![0] - a![1], c![0] - b![1]]
  expect(Math.abs(gaps[0]! - gaps[1]!)).toBeLessThanOrEqual(1)

  await dock(page, 'Undo').click()
  expect(await runs(page, 675)).not.toEqual([a, b, c])
})

test('resizing catches at the size of something else, turned or not', async ({ page }) => {
  await createBlank(page, 1)
  const at = await onScreen(page)
  await addSquare(page, 90)
  await page.keyboard.down('Alt')
  await hold(page, at(180, 225), at(80, 90))
  await page.mouse.up()
  await page.keyboard.up('Alt')
  await page.keyboard.press('Escape')
  const [[left, right]] = (await runs(page, 270)) as [[number, number]]

  await dock(page, 'Shape').click()
  await dock(page, 'Arrange').click()
  await dock(page, 'Turn 90°').click()
  await dock(page, 'Close panel').click()
  // From the right edge inwards, stopping 3 px wide of a match.
  await hold(page, at(250, 225), at(110 + 93, 225))
  await page.mouse.up()
  await page.keyboard.press('Escape')
  const [resized] = await runs(page, 675)
  expect(Math.abs(resized![1] - resized![0] - (right - left))).toBeLessThanOrEqual(1)
  // The other edge has not moved.
  expect(Math.abs(resized![0] - 330)).toBeLessThanOrEqual(1)
})

test('a cropped photo flips inside its frame, in the editor and the export', async ({ page }) => {
  await createBlank(page, 1)
  const at = await onScreen(page)
  await page.getByTestId('photo-input').setInputFiles([await rampImage(page, 'ramp.png')])
  await dock(page, 'Crop').click()
  await page.mouse.move(at(180, 225).x, at(180, 225).y)
  await page.mouse.wheel(0, -400)
  await hold(page, at(180, 225), at(150, 225))
  await page.mouse.up()
  await dock(page, 'Done').click()
  const [before] = await slides(page, 675)
  const inside = before!.green.flatMap((green, x) => (green === 90 ? x : []))
  const [first, last] = [inside[0]!, inside.at(-1)!]
  expect(before!.red[last]!).toBeGreaterThan(before!.red[first]! + 50)

  await page.mouse.click(at(180, 225).x, at(180, 225).y)
  await dock(page, 'Arrange').click()
  await dock(page, 'Flip across').click()
  await dock(page, 'Close panel').click()
  await page.keyboard.press('Escape')
  const [after] = await slides(page, 675)
  // The same frame holding the same part of the photo, the other way round.
  expect(after!.green.flatMap((green, x) => (green === 90 ? x : []))).toEqual(inside)
  for (const by of [5, 100, 300]) {
    expect(Math.abs(after!.red[first + by]! - before!.red[last - by]!)).toBeLessThanOrEqual(2)
  }

  const stage = (await page.getByTestId('stage').boundingBox())!
  const seen = await readRow(
    page,
    await page.getByTestId('stage').screenshot(),
    Math.round(at(180, 225).y - stage.y),
  )
  for (const x of [first + 100, 540, last - 100]) {
    const shown = seen.red[Math.round(at(x / 3, 225).x - stage.x)]!
    expect(Math.abs(shown - after!.red[x]!)).toBeLessThanOrEqual(3)
  }
})

test('a background behind text is exported and survives a reload', async ({ page }) => {
  await createBlank(page, 1)
  await dock(page, 'Text').click()
  await page.getByRole('textbox', { name: 'Text' }).fill('Hills\nabove Darjeeling')
  await dock(page, 'Each line').click()
  await dock(page, 'Colour #c8321f').last().click()
  await dock(page, 'Close panel').click()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Saved on this device')).toBeVisible()
  const width = async (y: number) =>
    (await slides(page, y))[0]!.red.filter((red) => red === 200).length
  const [upper, lower] = [await width(600), await width(760)]
  expect(upper).toBeGreaterThan(100)
  expect(lower).toBeGreaterThan(upper + 100)
  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()
  expect([await width(600), await width(760)]).toEqual([upper, lower])
})
