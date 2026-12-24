import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** The box around everything dark on a slide, and how much of it there is. */
const inkOf = (page: Page, png: Buffer) =>
  page.evaluate(async (base64) => {
    const response = await fetch(`data:image/png;base64,${base64}`)
    const bitmap = await createImageBitmap(await response.blob())
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const context = canvas.getContext('2d')!
    context.drawImage(bitmap, 0, 0)
    const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height)
    let [left, right, top, bottom, count] = [width, 0, height, 0, 0]
    /** Red on the left and right halves, to see a gradient. */
    const red = [0, 0]
    const inked = [0, 0]
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const at = (y * width + x) * 4
        if (data[at + 1]! > 120) continue
        count++
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
        const side = x < width / 2 ? 0 : 1
        red[side]! += data[at]!
        inked[side]!++
      }
    }
    return {
      width: right - left,
      height: bottom - top,
      middle: [(left + right) / 2 / width, (top + bottom) / 2 / height],
      count,
      red: red.map((sum, i) => sum / inked[i]!),
    }
  }, png.toString('base64'))

const slide = async (page: Page) => {
  const { data } = (await exportPng(page))[0]!
  await button(page, 'Close').click()
  return inkOf(page, data)
}

/** An export clears the selection. */
const reopen = async (page: Page, panel: string) => {
  await page.waitForTimeout(500)
  const stage = (await page.getByTestId('stage').boundingBox())!
  await page.mouse.click(stage.x + stage.width / 2, stage.y + stage.height / 2)
  // Tapping a tool that is already open closes it.
  const tool = button(page, panel)
  if ((await tool.getAttribute('aria-pressed')) !== 'true') await tool.click()
}

const fontFile = async () => ({
  name: 'My_Own-Font.woff2',
  mimeType: 'font/woff2',
  buffer: await readFile(
    'node_modules/@fontsource/shrikhand/files/shrikhand-latin-400-normal.woff2',
  ),
})

async function addText(page: Page, words: string) {
  await button(page, 'Text').click()
  await page.getByRole('textbox', { name: 'Text' }).fill(words)
}

test('text can curve, stack and run between two colours', async ({ page }) => {
  test.slow()
  await createBlank(page, 1)
  await addText(page, 'summer again')
  const straight = await slide(page)

  await reopen(page, 'Curve')
  await button(page, 'Curved').click()
  const curved = await slide(page)
  expect(curved.height).toBeGreaterThan(straight.height * 1.5)
  expect(curved.middle[0]).toBeCloseTo(0.5, 1)
  expect(curved.middle[1]).toBeCloseTo(0.5, 1)

  await reopen(page, 'Curve')
  await page.getByLabel('Bend').fill('360')
  const circle = await slide(page)
  expect(circle.width / circle.height).toBeCloseTo(1, 0)

  // The middle of a circle is still part of the text.
  await reopen(page, 'Curve')
  await button(page, 'Stacked').click()
  const stacked = await slide(page)
  expect(stacked.height).toBeGreaterThan(stacked.width * 3)

  await reopen(page, 'Curve')
  await button(page, 'Straight').click()
  await button(page, 'Edit text').click()
  await button(page, 'Gradient').click()
  const gradient = await slide(page)
  expect(gradient.height).toBeLessThan(straight.height * 1.5)
  expect(gradient.red[1]! - gradient.red[0]!).toBeGreaterThan(40)
})

test('an added font is used in the export, after a reload, and on another device', async ({
  page,
  browser,
}) => {
  test.slow()
  await createBlank(page, 1)
  await addText(page, 'Hamburg')
  const before = await slide(page)

  await reopen(page, 'Edit text')
  await page.getByRole('button', { name: /^Font/ }).click()
  await page.getByTestId('font-input').setInputFiles({
    name: 'notes.ttf',
    mimeType: 'font/ttf',
    buffer: Buffer.from('not a font'),
  })
  await expect(page.getByRole('alert')).toContainText('isn’t a font')
  await page.getByTestId('font-input').setInputFiles(await fontFile())
  await expect(page.getByRole('button', { name: 'Font My Own-Font' })).toBeVisible()
  const added = await slide(page)
  expect(added.count).toBeGreaterThan(before.count * 1.3)

  // It cannot be taken away from text that uses it.
  await reopen(page, 'Edit text')
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: /^Font/ }).click()
  await button(page, 'Remove My Own-Font').click()
  await expect(page.getByRole('alert')).toContainText('uses this font')
  // Nor from a draft, when another text is being edited.
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  const stage = (await page.getByTestId('stage').boundingBox())!
  await page.mouse.click(stage.x + 5, stage.y + 5)
  await addText(page, ' ')
  await page.getByRole('button', { name: /^Font/ }).click()
  await button(page, 'Remove My Own-Font').click()
  await expect(page.getByRole('alert')).toContainText('“Untitled carousel” uses this font')
  await button(page, 'Favourite My Own-Font').click()
  await button(page, 'Favourites').click()
  await expect(button(page, 'My Own-Font')).toBeVisible()
  await expect(button(page, 'Anton')).toHaveCount(0)
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()

  await page.goto('/')
  await button(page, 'Open Untitled carousel').click()
  await expect(page.locator('canvas').first()).toBeVisible()
  expect(await slide(page)).toEqual(added)

  await page.goto('/')
  await button(page, 'Back up').click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Save backup').click(),
  ])
  const buffer = await readFile(await download.path())
  const context = await browser.newContext()
  const fresh = await context.newPage()
  await fresh.goto('/')
  await fresh
    .getByTestId('backup-input')
    .setInputFiles({ name: 'b.carousel', mimeType: 'application/octet-stream', buffer })
  await button(fresh, 'Open Untitled carousel').click()
  await expect(fresh.locator('canvas').first()).toBeVisible()
  expect(await slide(fresh)).toEqual(added)
  await context.close()
})

test('drafts from before fonts could be added are kept', async ({ page }) => {
  await createBlank(page, 1)
  await addText(page, 'Kept')
  await page.waitForTimeout(1500)
  // A page without the app, so that nothing holds the storage open.
  await page.route('**/old', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>old</title>' }),
  )
  await page.goto('/old')
  // Puts the storage back to how version 0.1.5 made it.
  await page.evaluate(async () => {
    const done = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error!)
      })
    const current = await done(indexedDB.open('carousel-studio'))
    const [project] = await done(current.transaction('projects').objectStore('projects').getAll())
    current.close()
    await done(indexedDB.deleteDatabase('carousel-studio'))
    project.schemaVersion = 13
    for (const key of ['gradient', 'flow', 'curve']) delete project.doc.elements[0][key]
    const opening = indexedDB.open('carousel-studio', 1)
    opening.onupgradeneeded = () => {
      opening.result.createObjectStore('projects', { keyPath: 'id' }).add(project)
      opening.result.createObjectStore('assets', { keyPath: 'id' })
      opening.result.createObjectStore('thumbnails')
    }
    ;(await done(opening)).close()
  })
  await page.goto('/')
  await button(page, 'Open Untitled carousel').click()
  await expect(page.locator('canvas').first()).toBeVisible()
  await reopen(page, 'Curve')
  await expect(button(page, 'Straight')).toHaveAttribute('aria-pressed', 'true')
  expect((await slide(page)).count).toBeGreaterThan(500)
})
