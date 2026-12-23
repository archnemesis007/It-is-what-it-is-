import { expect, test } from '@playwright/test'
import { createBlank, exportPng, rampImage, readRow } from './helpers'

test('a photo dragged across a cut line exports without a seam', async ({ page }) => {
  await createBlank(page, 2)
  await page.getByTestId('photo-input').setInputFiles([await rampImage(page, 'ramp.png')])
  await expect(page.getByRole('button', { name: 'Replace' })).toBeVisible()

  // Both slides are in view, so the screen centre is the cut line. The photo lands on one slide;
  // drag it so that its centre snaps onto the seam.
  const stage = (await page.getByTestId('stage').boundingBox())!
  const middle = { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 }
  const from = middle.x + 90
  await page.mouse.move(from, middle.y)
  await page.mouse.down()
  const slide = (stage.height - 64) * (360 / 450)
  await page.mouse.move(from - slide / 4, middle.y, { steps: 5 })
  await page.mouse.move(from - slide / 2 + 3, middle.y, { steps: 5 })
  await page.mouse.up()

  const files = await exportPng(page)
  expect(files.map(({ name }) => name)).toEqual(['slide-01.png', 'slide-02.png'])
  const [left, right] = await Promise.all(files.map(({ data }) => readRow(page, data, 675)))
  expect([left!.width, left!.height]).toEqual([1080, 1350])

  // The photo is 288 logical px wide, centred on the seam: 432 px on each slide.
  expect(left!.green[1080 - 440]).toBe(255)
  expect(left!.green[1080 - 425]).toBe(90)
  expect(right!.green[425]).toBe(90)
  expect(right!.green[440]).toBe(255)

  // Joined up, the ramp keeps climbing at its own slope straight through the cut.
  const joined = [...left!.red.slice(-420), ...right!.red.slice(0, 420)]
  joined.forEach((red, i) => {
    expect(Math.abs(red - ((i + 12.5) / 864) * 255)).toBeLessThanOrEqual(2)
  })
})

test('a template fills with photos, survives a reload, and undoes in one step', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Use Long way home' }).click()
  await expect(page.getByRole('button', { name: 'Fill 2 frames' })).toBeVisible()

  await page
    .getByTestId('photo-input')
    .setInputFiles([await rampImage(page, 'a.png'), await rampImage(page, 'b.png', 800, 1200)])
  await expect(page.getByRole('button', { name: 'Photos' })).toBeVisible()
  await expect(page.getByText('Saved on this device')).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: 'Photos' })).toBeVisible()

  await page.getByRole('button', { name: 'Background' }).click()
  await page.getByRole('button', { name: 'Colour #f7e27a' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Redo' })).toBeEnabled()

  expect(await exportPng(page)).toHaveLength(4)
})

test('a file that is not an image is reported, and the rest are still added', async ({ page }) => {
  await createBlank(page, 1)
  await page
    .getByTestId('photo-input')
    .setInputFiles([
      { name: 'broken.heic', mimeType: 'image/heic', buffer: Buffer.from('nope') },
      await rampImage(page, 'fine.png'),
    ])
  await expect(page.getByRole('status')).toContainText('broken.heic')
  await expect(page.getByRole('button', { name: 'Replace' })).toBeVisible()
})

test('the home screen never scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Use Camera roll' })).toBeInViewport()
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBe(0)
})

test.describe('touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('swiping over photos pans, pinching zooms, and neither moves or selects anything', async ({
    page,
  }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Use Long way home' }).tap()
    await expect(page.getByRole('button', { name: 'Fill 2 frames' })).toBeVisible()

    const session = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: [number, number][]) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      })
    const canvas = page.getByTestId('stage')
    const start = await canvas.screenshot()

    // Both gestures start on the large empty frame, where a stray tap would open the photo picker.
    let pickerOpened = false
    page.on('filechooser', () => (pickerOpened = true))
    await touch('touchStart', [[340, 400]])
    for (let i = 1; i <= 8; i++) await touch('touchMove', [[340 - i * 25, 400]])
    await touch('touchEnd', [])
    const panned = await canvas.screenshot()
    expect(panned.equals(start)).toBe(false)

    await touch('touchStart', [
      [150, 400],
      [240, 400],
    ])
    for (let i = 1; i <= 8; i++) {
      await touch('touchMove', [
        [150 - i * 8, 400],
        [240 + i * 8, 400],
      ])
    }
    await touch('touchEnd', [])
    expect((await canvas.screenshot()).equals(panned)).toBe(false)

    expect(pickerOpened).toBe(false)
    await expect(page.getByRole('button', { name: 'Fill 2 frames' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  })
})
