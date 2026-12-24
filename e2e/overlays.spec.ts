import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng, rampImage, readRow } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true })

const tapMiddle = async (page: Page, down = 0) => {
  const box = (await page.getByTestId('stage').boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2 + down)
}

async function rows(page: Page, y: number) {
  const files = await exportPng(page)
  await button(page, 'Close').click()
  return Promise.all(files.map(({ data }) => readRow(page, data, y)))
}

async function addOverlay(page: Page, category: string, name: string) {
  await button(page, 'Overlays').click()
  await button(page, category).click()
  await button(page, name).click()
}

const near = (value: number, target: number, within = 2) =>
  expect(Math.abs(value - target)).toBeLessThanOrEqual(within)

test('a light leak spans three slides and the photo under it can still be tapped', async ({
  page,
}) => {
  await createBlank(page, 3)
  // Light cannot make white any brighter.
  await button(page, 'Background').click()
  await button(page, 'Colour #8fb4e8').first().click()
  await button(page, 'Close panel').click()
  await page.getByTestId('photo-input').setInputFiles([await rampImage(page, 'ramp.png')])
  await expect(button(page, 'Looks')).toBeVisible()
  await page.keyboard.press('Escape')
  const before = await rows(page, 1200)
  await addOverlay(page, 'Light', 'Dusk glow')
  await button(page, 'Cover all slides').click()
  await button(page, 'Close panel').click()

  const after = await rows(page, 1200)
  // Screen only ever adds light, and there is some on every slide.
  after.forEach(({ green }, i) => {
    expect(green.every((value, x) => value >= before[i]!.green[x]! - 1)).toBe(true)
  })
  const added = (i: number) =>
    Math.max(...after[i]!.red.map((value, x) => value - before[i]!.red[x]!))
  for (const i of [0, 1, 2]) expect(added(i)).toBeGreaterThan(8)

  // With nothing selected, tapping an empty spot finds the overlay, which covers the photo too.
  await tapMiddle(page, 170)
  await expect(button(page, 'Overlay')).toBeVisible()
  await page.waitForTimeout(500) // Or it would count as a double tap.
  await tapMiddle(page)
  await expect(button(page, 'Looks')).toBeVisible()
  await expect(button(page, 'Overlay')).toBeHidden()
  // Now a drag moves the photo, and the light stays where it was.
  const box = (await page.getByTestId('stage').boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 60, y + 90, { steps: 4 })
  await page.mouse.up()
  await expect(button(page, 'Looks')).toBeVisible()
  const moved = await rows(page, 20)
  await button(page, 'Undo').click()
  expect(moved).toEqual(await rows(page, 20))

  // With something selected, the first tap on an empty spot only lets go of it.
  await tapMiddle(page)
  await expect(button(page, 'Looks')).toBeVisible()
  await page.waitForTimeout(500)
  await tapMiddle(page, 170)
  await expect(button(page, 'Looks')).toBeHidden()
  await expect(button(page, 'Overlay')).toBeHidden()
})

test('a photo background is blurred, dimmed and lines up across the cuts', async ({ page }) => {
  await createBlank(page, 3)
  await button(page, 'Background').click()
  await page
    .getByTestId('background-input')
    .setInputFiles([await rampImage(page, 'ramp.png', 1600, 700)])
  await expect(slider(page, 'Blur')).toHaveValue('40')
  await slider(page, 'Blur').fill('0')
  await slider(page, 'Dim').fill('50')
  await button(page, 'Close panel').click()
  await expect(page.getByText('Saved on this device')).toBeVisible()
  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()

  const across = await rows(page, 600)
  const red = across.flatMap((row) => row.red)
  // The ramp is 90 in green all over, and dimming halves it.
  for (const { green } of across) near(green[500]!, 45)
  // One steady climb from the first slide to the last.
  expect(red.every((value, i) => i === 0 || Math.abs(value - red[i - 1]!) <= 1)).toBe(true)
  near(red[1620]!, 64)
  expect(red.at(-1)! - red[0]!).toBeGreaterThan(115)

  // The same on each slide instead, so each one starts again.
  await button(page, 'Background').click()
  await button(page, 'Same on each slide').click()
  await button(page, 'Close panel').click()
  const each = await rows(page, 600)
  expect(each[1]).toEqual(each[0])
  expect(each[2]).toEqual(each[0])
  expect(each[0]!.red).not.toEqual(across[0]!.red)
})

test('blur softens a background photo, on one slide only', async ({ page }) => {
  await createBlank(page, 2)
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1200
    const context = canvas.getContext('2d')!
    context.fillStyle = '#fff'
    context.fillRect(0, 0, 1200, 1200)
    context.fillStyle = '#000'
    context.fillRect(0, 0, 600, 1200)
    return canvas.toDataURL('image/png').split(',')[1]!
  })
  await button(page, 'Background').click()
  await button(page, 'Slide 2 only').click()
  const file = { name: 'halves.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
  await page.getByTestId('background-input').setInputFiles([file])
  await slider(page, 'Dim').fill('0')
  /** How many pixels it takes to get from black to white. */
  const edge = (row: { red: number[] }) => row.red.filter((v) => v > 12 && v < 243).length
  const soft = await rows(page, 600)
  await slider(page, 'Blur').fill('0')
  const sharp = await rows(page, 600)
  expect(edge(sharp[1]!)).toBeLessThan(8)
  expect(edge(soft[1]!)).toBeGreaterThan(100)
  // The other slide is still plain.
  expect(new Set(soft[0]!.red).size).toBe(1)
  await button(page, 'Match the rest').click()
  expect((await rows(page, 600))[1]).toEqual(soft[0])
})

test('a texture lies over any background and lines up with the next slide', async ({ page }) => {
  await createBlank(page, 2)
  await button(page, 'Background').click()
  await button(page, 'Notebook').click()
  await expect(slider(page, 'Texture strength')).toHaveValue('70')
  await slider(page, 'Texture strength').fill('100')
  const lined = await rows(page, 61)
  // A blue line right across both slides.
  expect(Math.max(...lined.flatMap(({ red }) => red))).toBeLessThan(215)

  // A new colour keeps the texture, and None takes it off.
  await button(page, 'Colour #8fb4e8').first().click()
  const spread = ({ green }: { green: number[] }) => Math.max(...green) - Math.min(...green)
  expect(spread((await rows(page, 300))[1]!)).toBeGreaterThan(4)
  await button(page, 'None').click()
  await expect(slider(page, 'Texture strength')).toBeHidden()
  expect(spread((await rows(page, 300))[1]!)).toBe(0)
})
