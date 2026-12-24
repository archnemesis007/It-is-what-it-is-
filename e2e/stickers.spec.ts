import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng, rampImage, readRow } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function addSticker(page: Page, name: string) {
  await button(page, 'Stickers').click()
  await page.getByRole('searchbox', { name: 'Search stickers' }).fill(name)
  await page.getByRole('dialog').getByRole('button', { name, exact: true }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}

/** The green channel of some rows, straight across all slides. */
async function rows(page: Page, ys: number[]) {
  const files = await exportPng(page)
  await button(page, 'Close').click()
  return Promise.all(
    ys.map(async (y) => {
      const slides = await Promise.all(files.map(({ data }) => readRow(page, data, y)))
      return slides.flatMap(({ green }) => green)
    }),
  )
}

const tapMiddle = async (page: Page, x = 0, y = 0) => {
  const box = (await page.getByTestId('stage').boundingBox())!
  await page.mouse.click(box.x + box.width / 2 + x, box.y + box.height / 2 + y)
}

test('recoloured tape across a cut line lines up in the export', async ({ page }) => {
  await createBlank(page, 2)
  await addSticker(page, 'Striped tape')
  await button(page, 'Second colour').click()
  await button(page, 'Colour #15181a').first().click()

  // First in the middle of a slide, where nothing cuts it. Rows are 3 px per unit, 84 px of tape.
  const heights = [640, 660, 675, 690, 710]
  const whole = await rows(page, heights)
  const start = whole[2]!.findIndex((green) => green < 250)
  // Dark stripes on the pink the tape came in.
  expect(Math.min(...whole[2]!)).toBeLessThan(60)
  expect(whole[2]!.filter((green) => green > 150 && green < 220).length).toBeGreaterThan(100)

  // Half a slide over puts its middle on the cut.
  const [arrow, move] = start < 1080 ? ['ArrowRight', 540] : ['ArrowLeft', -540]
  await tapMiddle(page, 0, 150) // Nothing here, so nothing is selected.
  await page.keyboard.press('Control+a')
  for (let i = 0; i < 18; i++) await page.keyboard.press(`Shift+${arrow}`)
  const cut = await rows(page, heights)
  // Within the rounding of see-through colours, which is far too little to see.
  cut.forEach((row, i) => {
    const moved = whole[i]!.map((_, x) => whole[i]![x - move] ?? 255)
    expect(
      row.reduce((most, green, x) => Math.max(most, Math.abs(green - moved[x]!)), 0),
    ).toBeLessThanOrEqual(4)
  })
  expect(cut[2]![1079]).toBeLessThan(250)
  expect(cut[2]![1080]).toBeLessThan(250)

  // Pulling an end makes it longer, and leaves the stripes as they were.
  await tapMiddle(page)
  await button(page, 'Close panel').click()
  const box = (await page.getByTestId('stage').boundingBox())!
  const scale = Math.min((box.width - 64) / 720, (box.height - 64) / 450)
  const [end, y] = [box.x + box.width / 2 + 65 * scale, box.y + box.height / 2]
  await page.mouse.move(end, y)
  await page.mouse.down()
  await page.mouse.move(end + 100 * scale, y, { steps: 5 })
  await page.mouse.up()
  await page.keyboard.press('Escape')
  const longer = (await rows(page, [675]))[0]!
  const width = (row: number[]) => row.filter((green) => green < 250).length
  expect(width(longer)).toBeGreaterThan(width(cut[2]!) + 200)
  const [from, to] = [900, 1200]
  expect(
    longer.slice(from, to).filter((green, i) => Math.abs(green - cut[2]![from + i]!) > 4),
  ).toEqual([])

  // The same after the draft is opened again.
  await expect(page.getByText('Saved on this device')).toBeVisible()
  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()
  expect((await rows(page, [675]))[0]!.join() === longer.join()).toBe(true)
})

test('an arrow flips, and one tap undoes it', async ({ page }) => {
  await createBlank(page, 1)
  await addSticker(page, 'Curved arrow')
  const ys = [600, 675, 750]
  const before = await rows(page, ys)
  await tapMiddle(page)
  await button(page, 'Arrange').click()
  await button(page, 'Flip across').click()
  const flipped = await rows(page, ys)
  const difference = (one: number[][], other: number[][]) =>
    Math.max(...one.flatMap((row, i) => row.map((green, x) => Math.abs(green - other[i]![x]!))))
  expect(difference(before, flipped)).toBeGreaterThan(200)
  expect(
    difference(
      before.map((row) => row.toReversed()),
      flipped,
    ),
    // Smooth edges come out very slightly different in a mirror.
  ).toBeLessThanOrEqual(12)
  await button(page, 'Undo').click()
  expect(difference(before, await rows(page, ys))).toBe(0)
})

test('the library searches, and date stickers take a new date', async ({ page }) => {
  await createBlank(page, 1)
  await button(page, 'Stickers').click()
  const library = page.getByRole('dialog')
  const search = library.getByRole('searchbox')
  await search.fill('zebra')
  await expect(library.getByText('Nothing matches')).toBeVisible()
  await search.fill('')
  await library.getByRole('button', { name: 'Dates', exact: true }).click()
  await expect(library.getByRole('listitem')).toHaveCount(4)
  await library.getByRole('button', { name: 'Calendar page' }).click()

  const date = page.getByLabel('Date', { exact: true })
  await date.fill('2025-01-01')
  const before = await rows(page, [690])
  await tapMiddle(page)
  await date.fill('2025-01-28')
  // An emptied date is ignored.
  await date.fill('')
  const after = await rows(page, [690])
  const dark = ([row]: number[][]) => row!.filter((green) => green < 60).length
  expect(dark(after)).toBeGreaterThan(dark(before) + 20)
  await button(page, 'Undo').click()
  expect(dark(await rows(page, [690]))).toBe(dark(before))
  // A date in a mirror could not be read.
  await tapMiddle(page)
  await button(page, 'Arrange').click()
  await expect(button(page, 'Turn 90°')).toBeVisible()
  await expect(button(page, 'Flip across')).toBeHidden()
})

test('taps reach what is inside a viewfinder', async ({ page }) => {
  await createBlank(page, 1)
  await button(page, 'Shape').click()
  await page.keyboard.press('Escape')
  await addSticker(page, 'Viewfinder')
  await button(page, 'Close panel').click()
  await page.keyboard.press('Escape')
  await tapMiddle(page, 45, 45)
  await expect(button(page, 'Shape')).toBeVisible()
  await expect(button(page, 'Stickers')).toBeHidden()
  await page.keyboard.press('Escape')
  await tapMiddle(page)
  await expect(button(page, 'Colour')).toBeVisible()
})

test('number stickers count up, and take a typed number', async ({ page }) => {
  await createBlank(page, 1)
  await addSticker(page, 'Big number')
  const field = page.getByRole('textbox', { name: 'Number' })
  await expect(field).toHaveValue('1')
  await button(page, 'One more').click()
  await button(page, 'One more').click()
  await expect(field).toHaveValue('3')
  await button(page, 'Undo').click()
  await expect(field).toHaveValue('2')
  // Emptied, then typed. Letters are ignored, and leaving it empty changes nothing.
  await field.fill('')
  await expect(field).toHaveValue('')
  await field.fill('4x8')
  await expect(field).toHaveValue('48')
  await field.fill('')
  await field.blur()
  await expect(field).toHaveValue('48')

  const dark = ([row]: number[][]) => row!.filter((green) => green < 60).length
  const two = dark(await rows(page, [675]))
  await expect(page.getByText('Saved on this device')).toBeVisible()
  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()
  expect(dark(await rows(page, [675]))).toBe(two)
  await tapMiddle(page)
  await button(page, 'Colour').click()
  await expect(field).toHaveValue('48')
  await field.fill('1')
  await field.blur()
  expect(dark(await rows(page, [675]))).toBeLessThan(two)
})

test('photos show, and can be tapped, through a film strip', async ({ page }) => {
  await createBlank(page, 1)
  await page.getByTestId('photo-input').setInputFiles([await rampImage(page, 'ramp.png')])
  await expect(button(page, 'Adjust')).toBeVisible()
  await page.keyboard.press('Escape')
  await addSticker(page, 'Film strip')
  await button(page, 'Close panel').click()
  await page.keyboard.press('Escape')
  // Green is 90 all over the photo. Between two pictures is film.
  const [row] = await rows(page, [675])
  expect(row![540]).toBe(90)
  expect(row![540 + 38 * 3]!).toBeLessThan(40)
  await tapMiddle(page)
  await expect(button(page, 'Adjust')).toBeVisible()
  await page.keyboard.press('Escape')
  const box = (await page.getByTestId('stage').boundingBox())!
  await tapMiddle(page, 38 * Math.min((box.width - 64) / 360, (box.height - 64) / 450))
  await expect(button(page, 'Colour')).toBeVisible()
})
