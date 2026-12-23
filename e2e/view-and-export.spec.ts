import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng, readRow } from './helpers'

const dock = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** First and last pixel of the orange square on slide 1 of the export, along one row. */
async function square(page: Page) {
  const [slide] = await exportPng(page)
  await dock(page, 'Close').click()
  const { red } = await readRow(page, slide!.data, 675)
  return [red.indexOf(240), red.lastIndexOf(240)]
}

test('chosen slides export with their own numbers, and guides never do', async ({ page }) => {
  await createBlank(page, 2)
  await dock(page, 'Slides').click()
  await page.getByRole('button', { name: 'Add a slide after this one' }).click()
  await page.getByRole('button', { name: 'Add a slide after this one' }).click()
  await dock(page, 'View').click()
  await page.getByRole('switch', { name: 'Safe zones' }).check()
  await expect(page.getByRole('switch', { name: 'Cut lines' })).toBeChecked()

  await page.getByRole('button', { name: 'Export' }).click()
  await expect(page.getByText('All 4 slides')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Slide 1' }).click()
  await page.getByRole('checkbox', { name: 'Slide 3' }).click()
  await expect(page.getByText('2 of 4 slides')).toBeVisible()
  await page.getByRole('button', { name: 'Choose all' }).click()
  await page.getByRole('button', { name: 'Choose none' }).click()
  await expect(page.getByRole('button', { name: 'Download ZIP' })).toBeDisabled()
  await page.getByRole('checkbox', { name: 'Slide 2' }).click()
  await page.getByRole('checkbox', { name: 'Slide 4' }).click()

  // The helper changes the file type first, which must not lose the choice.
  const files = await exportPng(page, { open: false })
  expect(files.map(({ name }) => name)).toEqual(['slide-02.png', 'slide-04.png'])
  await dock(page, 'Close').click()
  const [first] = await exportPng(page)
  for (const { data } of [first!, ...files]) {
    const { red, green } = await readRow(page, data, 675)
    expect([...red, ...green].every((value) => value === 255)).toBe(true)
  }
})

test('nudging moves one px a tap, and a long hold undoes at once', async ({ page }) => {
  await createBlank(page, 1)
  await dock(page, 'Shape').click()
  await dock(page, 'Arrange').click()
  const right = page.getByRole('button', { name: 'Nudge right' })
  await right.click()
  await right.click()
  await right.focus()
  await page.keyboard.press('Enter')
  await dock(page, 'Close panel').click()
  // 140 px wide in the middle of 360, so it starts at 110. Three px on, times 3.
  expect(await square(page)).toEqual([339, 758])

  await page.keyboard.press('Control+a')
  await dock(page, 'Arrange').click()
  const button = (await page.getByRole('button', { name: 'Nudge left' }).boundingBox())!
  await page.mouse.move(button.x + 20, button.y + 20)
  await page.mouse.down()
  await page.waitForTimeout(900)
  // Sliding off the button before letting go still ends it.
  await page.mouse.move(button.x + 20, button.y - 60)
  await page.mouse.up()
  const [held] = await square(page)
  expect(held).toBeLessThan(339 - 15)
  expect((await square(page))[0]).toBe(held)
  await dock(page, 'Undo').click()
  expect(await square(page)).toEqual([339, 758])
})

test('snapping and cut lines switch off, and stay off', async ({ page }) => {
  await createBlank(page, 1)
  const stage = (await page.getByTestId('stage').boundingBox())!
  const scale = Math.min((stage.width - 64) / 360, (stage.height - 64) / 450)
  const middle = { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 }
  const drag = async () => {
    await page.mouse.move(middle.x, middle.y)
    await page.mouse.down()
    await page.mouse.move(middle.x + 40, middle.y, { steps: 4 })
    await page.mouse.move(middle.x + 3 * scale, middle.y, { steps: 4 })
    await page.mouse.up()
    await page.keyboard.press('Escape')
  }
  await dock(page, 'Shape').click()
  await dock(page, 'Close panel').click()
  await drag()
  expect(await square(page)).toEqual([330, 749])

  await dock(page, 'View').click()
  await page.getByRole('switch', { name: 'Snapping' }).uncheck()
  await page.getByRole('switch', { name: 'Cut lines' }).uncheck()
  await dock(page, 'Close panel').click()
  await drag()
  const [moved] = await square(page)
  expect(Math.abs(moved! - 339)).toBeLessThanOrEqual(1)

  await page.reload()
  await dock(page, 'View').click()
  await expect(page.getByRole('switch', { name: 'Snapping' })).not.toBeChecked()
  await expect(page.getByRole('switch', { name: 'Cut lines' })).not.toBeChecked()
})
