import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng, rampImage } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** One pixel of an exported slide, as a list of red, green and blue. */
const pixel = (page: Page, png: Buffer, x: number, y: number) =>
  page.evaluate(
    async ([base64, left, top]) => {
      const response = await fetch(`data:image/png;base64,${base64 as string}`)
      const bitmap = await createImageBitmap(await response.blob())
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!
      context.drawImage(bitmap, 0, 0)
      return [...context.getImageData(left as number, top as number, 1, 1).data].slice(0, 3)
    },
    [png.toString('base64'), x, y] as const,
  )

async function savedElement(page: Page) {
  // Drafts are saved a moment after the last change.
  await page.waitForTimeout(1200)
  return page.evaluate(
    () =>
      new Promise<Record<string, unknown>>((resolve) => {
        const open = indexedDB.open('carousel-studio')
        open.onsuccess = () => {
          const all = open.result.transaction('projects').objectStore('projects').getAll()
          all.onsuccess = () => {
            open.result.close()
            resolve(all.result[0].doc.elements.at(-1))
          }
        }
      }),
  )
}

test('a shape can be an outline, and then a frame for a photo', async ({ page }) => {
  await createBlank(page, 1)
  await button(page, 'Shape').click()
  await button(page, 'Heart').click()
  await page.getByRole('switch', { name: 'Fill' }).click()
  expect(await savedElement(page)).toMatchObject({ shape: 'heart', fill: null })

  await button(page, 'Turn into a photo frame').click()
  expect(await savedElement(page)).toMatchObject({ type: 'photo', mask: 'heart', assetId: null })
  await expect(button(page, 'Add photo')).toBeVisible()
})

test('a line keeps its thickness and can be made longer', async ({ page }) => {
  await createBlank(page, 1)
  await button(page, 'Shape').click()
  await button(page, 'Arrow').click()
  await page.getByRole('slider', { name: 'Size' }).fill('40')
  await expect(button(page, 'Turn into a photo frame')).toHaveCount(0)
  expect(await savedElement(page)).toMatchObject({ shape: 'line-arrow', height: 40 })
})

test('a round gradient reaches the export with the colours where they were put', async ({
  page,
}) => {
  await createBlank(page, 1)
  await button(page, 'Background').click()
  await button(page, 'Gradient').click()
  await button(page, 'Round').click()
  const colour = page.getByLabel('Custom colour')
  await colour.fill('#ff0000')
  await button(page, 'Gradient colour 2').click()
  await colour.fill('#0000ff')
  await page.getByRole('slider', { name: 'Place' }).fill('50')
  await button(page, 'Add a colour').click()
  await expect(button(page, 'Gradient colour 4')).toBeVisible()
  await button(page, 'Remove this colour').click()
  await button(page, 'Gradient colour 3').click()
  await button(page, 'Remove this colour').click()
  await expect(button(page, 'Gradient colour 3')).toHaveCount(0)

  const [slide] = await exportPng(page)
  const [middle, corner] = [
    await pixel(page, slide!.data, 540, 675),
    await pixel(page, slide!.data, 2, 2),
  ]
  expect(middle[0]).toBeGreaterThan(245)
  expect(middle[2]).toBeLessThan(10)
  expect(corner).toEqual([0, 0, 255])
})

test('a colour can be taken from the canvas without moving anything', async ({ page }) => {
  await createBlank(page, 1)
  await button(page, 'Background').click()
  await page.getByLabel('Custom colour').fill('#12ab7f')
  await button(page, 'Shape').click()
  const before = await savedElement(page)
  await button(page, 'Pick a colour from the canvas').first().click()
  const lens = page.getByTestId('eyedropper')
  await expect(lens).toContainText('Drag to a colour')
  // Near the top of the slide, where there is only the background.
  const box = (await lens.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.2)
  await page.mouse.down()
  await page.mouse.up()
  await expect(lens).toHaveCount(0)
  expect(await savedElement(page)).toEqual({ ...before, fill: '#12ab7f' })
})

test('photos added before are in the tray', async ({ page }) => {
  await createBlank(page, 1)
  await page
    .locator('input[type=file][accept*=image]')
    .first()
    .setInputFiles(await rampImage(page, 'one.png', 600, 400))
  await expect(button(page, 'Replace')).toBeVisible()
  await savedElement(page)

  await createBlank(page, 1)
  await button(page, 'Tray').click()
  await button(page, 'Added before, photo 1').click()
  await button(page, 'Add photo').click()
  const { assetId } = await savedElement(page)
  expect(assetId).toBeTruthy()
  await button(page, 'Tray').click()
  await expect(button(page, 'In this draft, photo 1')).toBeVisible()
  await expect(button(page, 'Added before, photo 1')).toHaveCount(0)
})
