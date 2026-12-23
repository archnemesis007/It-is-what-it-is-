import { expect, test, type Page } from '@playwright/test'
import { exportPng, readRow } from './helpers'

/** Red at a point of every exported slide, by slide number. */
async function sample(page: Page, x: number, y: number) {
  const values: number[] = []
  for (const slide of await exportPng(page)) {
    values.push((await readRow(page, slide.data, y)).red[x]!)
  }
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  return values
}

test('a long strip still reaches both ends after slides are added and deleted', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Use Contact strip' }).click()
  await page.getByRole('button', { name: 'Slides', exact: true }).click()
  await page.getByRole('button', { name: 'Go to slide 3' }).click()
  await page.getByRole('button', { name: 'Add a slide after this one' }).click()
  await expect(page.getByRole('button', { name: /^Go to slide/ })).toHaveCount(6)

  // Halfway down, between frames, the band (13) covers the grey background (38) on every slide.
  const edges = async () => [...(await sample(page, 2, 675)), ...(await sample(page, 1077, 675))]
  const wide = await edges()
  expect(wide).toHaveLength(12)
  expect(wide).not.toContain(38)

  await page.getByRole('button', { name: 'Go to slide 6' }).click()
  await page.getByRole('button', { name: 'Delete slide' }).click()
  expect(await edges()).not.toContain(38)
})

test('dragging a slide takes its contents along, as one undo step', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New blank' }).click()
  await page.getByRole('button', { name: 'Create' }).click()
  // One orange square, on slide 1.
  await page.getByRole('button', { name: 'Slides', exact: true }).click()
  await page.getByRole('button', { name: 'Go to slide 1' }).click()
  await page.getByRole('button', { name: 'Shape', exact: true }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Slides', exact: true }).click()
  expect(await sample(page, 540, 675)).toEqual([240, 255, 255])

  const handle = page.getByRole('button', { name: 'Move slide 1.' })
  const box = (await handle.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 160, y, { steps: 6 })
  // The drag follows animation frames, so give it two to catch up.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
  await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Go to slide 3' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  expect(await sample(page, 540, 675)).toEqual([255, 255, 240])

  await page.getByRole('button', { name: 'Undo' }).click()
  expect(await sample(page, 540, 675)).toEqual([240, 255, 255])

  await page.getByRole('button', { name: 'Move slide 1.' }).focus()
  await page.keyboard.press('ArrowRight')
  expect(await sample(page, 540, 675)).toEqual([255, 240, 255])
})
