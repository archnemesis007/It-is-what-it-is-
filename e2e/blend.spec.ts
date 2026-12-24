import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng, rampImage, readRow } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true })

async function slides(page: Page, y: number) {
  const files = await exportPng(page)
  await button(page, 'Close').click()
  return Promise.all(files.map(({ data }) => readRow(page, data, y)))
}

/** Green in the middle of a picture of this part of the page. */
async function greenIn(page: Page, testId: string) {
  const picture = await page.getByTestId(testId).screenshot()
  const height = picture.readUInt32BE(20)
  const { green, width } = await readRow(page, picture, Math.round(height / 2))
  return green[Math.round(width / 2)]!
}

test('Multiply looks the same in the editor, the preview and the export', async ({ page }) => {
  await createBlank(page, 1)
  await button(page, 'Background').click()
  await button(page, 'Colour #8fb4e8').first().click()
  await button(page, 'Close panel').click()
  // Green is 90 all over the photo, and 180 in the background.
  await page.getByTestId('photo-input').setInputFiles([await rampImage(page, 'ramp.png')])
  await button(page, 'Frame').click()
  await slider(page, 'Border').fill('10')
  await button(page, 'Shadow').click()
  await page.getByRole('switch', { name: 'Shadow' }).click()
  await button(page, 'Blend').click()
  await button(page, 'Multiply').click()
  await expect(page.getByText('Darkens what is behind')).toBeVisible()
  await button(page, 'Close panel').click()
  await page.keyboard.press('Escape')

  const mixed = Math.round((90 * 180) / 255)
  const near = (value: number, target: number) =>
    expect(Math.abs(value - target)).toBeLessThanOrEqual(2)
  const [slide] = await slides(page, 675)
  near(slide!.green[540]!, mixed)
  // The white border multiplies away to the background. The photo does not show through it.
  const start = slide!.green.findIndex((green) => Math.abs(green - mixed) <= 2)
  near(slide!.green[start - 15]!, 180)
  // Beyond the border is the shadow, which is not blended.
  expect(slide!.green[start - 33]!).toBeLessThan(175)

  near(await greenIn(page, 'stage'), mixed)
  await expect(page.getByText('Saved on this device')).toBeVisible()
  await button(page, 'Preview').click()
  await expect(page.getByTestId('swiper').locator('img, canvas').first()).toBeVisible()
  await expect.poll(async () => Math.abs((await greenIn(page, 'swiper')) - mixed)).toBeLessThan(3)
  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()
  near((await slides(page, 675))[0]!.green[540]!, mixed)
})

test('the shadow of a see-through shape crosses a cut line and stays outside it', async ({
  page,
}) => {
  await createBlank(page, 2)
  await button(page, 'Shape').click()
  await button(page, 'Colour #15181a').first().click()
  await button(page, 'Shadow').click()
  await page.getByRole('switch', { name: 'Shadow' }).click()
  await slider(page, 'Strength').fill('80')
  await slider(page, 'Softness').fill('30')
  await slider(page, 'Distance').fill('60')
  await slider(page, 'Direction').fill('0')
  await button(page, 'Arrange').click()
  await slider(page, 'Opacity').fill('50')

  // Turned off and on again, it is the same shadow.
  await button(page, 'Shadow').click()
  await page.getByRole('switch', { name: 'Shadow' }).click()
  await expect(slider(page, 'Distance')).toBeHidden()
  await page.getByRole('switch', { name: 'Shadow' }).click()
  await expect(slider(page, 'Distance')).toHaveValue('60')
  await expect(page.getByText('→ 0°')).toBeVisible()
  await button(page, 'Close panel').click()

  // The 140 px square is in the middle of a slide. Move it until its edge nearly meets the cut.
  await page.keyboard.press('Escape')
  const before = await slides(page, 675)
  const inside = (row: { green: number[] }) =>
    row.green.flatMap((green, x) => (Math.abs(green - 140) <= 2 ? x : []))
  const home = before.findIndex((row) => inside(row).length > 300)
  const box = (await page.getByTestId('stage').boundingBox())!
  const scale = Math.min((box.width - 64) / 720, (box.height - 64) / 450)
  const at = (x: number) => box.x + box.width / 2 + (x - 360) * scale
  const middle = box.y + box.height / 2
  await page.keyboard.down('Alt')
  await page.mouse.move(at(home * 360 + 180), middle)
  await page.mouse.down()
  await page.mouse.move(at(286), middle, { steps: 8 })
  await page.mouse.up()
  await page.keyboard.up('Alt')
  await page.keyboard.press('Escape')

  const [first, second] = await slides(page, 675)
  // One flat colour right across, so its own shadow does not show through it.
  expect(inside(first!).length).toBeGreaterThan(400)
  // The shadow carries on over the cut without a jump, then fades out.
  expect(second!.green[0]!).toBeLessThan(200)
  expect(Math.abs(first!.green[1079]! - second!.green[0]!)).toBeLessThanOrEqual(2)
  expect(second!.green[700]!).toBe(255)
})
