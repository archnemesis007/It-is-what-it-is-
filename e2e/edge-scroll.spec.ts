import { expect, test } from '@playwright/test'
import { exportPng, readRow } from './helpers'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test('one finger can carry an element from the first slide to the last', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New blank' }).click()
  for (let count = 3; count < 6; count++) {
    await page.getByRole('button', { name: 'More slides' }).click()
  }
  await page.getByRole('button', { name: 'Create' }).click()
  // Lands selected in the middle of slide 1, which fills the screen.
  await page.getByRole('button', { name: 'Shape', exact: true }).click()
  await page.getByRole('button', { name: 'Close panel' }).click()

  const stage = (await page.getByTestId('stage').boundingBox())!
  const y = stage.y + stage.height / 2
  const session = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x === undefined ? [] : [{ x, y }],
    })
  await touch('touchStart', 195)
  for (const x of [215, 260, 310, 355, 380]) await touch('touchMove', x)

  // Held still. The canvas has to do the travelling, then stop by itself at the last slide.
  let before: Buffer = Buffer.alloc(0)
  await expect(async () => {
    const now = await page.getByTestId('stage').screenshot()
    const settled = now.equals(before)
    before = now
    expect(settled).toBe(true)
  }).toPass({ intervals: [400] })

  // The square is still under the finger. Sampled just inside the last slide, since the finger is
  // past its edge.
  const row = await readRow(page, before, Math.round(y - stage.y) + 20)
  expect(row.red[350]).toBe(240)
  // Back a little, onto slide 6, and let go.
  for (const x of [340, 300]) await touch('touchMove', x)
  await touch('touchEnd')

  const onSlide = async () => {
    const found: string[] = []
    for (const slide of await exportPng(page)) {
      const { red } = await readRow(page, slide.data, 675)
      if (red.includes(240)) found.push(slide.name)
    }
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    return found
  }
  expect(await onSlide()).toEqual(['slide-06.png'])
  await page.getByRole('button', { name: 'Undo' }).click()
  expect(await onSlide()).toEqual(['slide-01.png'])
})
