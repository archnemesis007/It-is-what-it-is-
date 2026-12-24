import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng } from './helpers'

/** Which rows of the slide have letters in them, so that a different line break shows up. */
const inkRows = (page: Page, png: Buffer) =>
  page.evaluate(async (base64) => {
    const response = await fetch(`data:image/png;base64,${base64}`)
    const bitmap = await createImageBitmap(await response.blob())
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const context = canvas.getContext('2d')!
    context.drawImage(bitmap, 0, 0)
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height)
    let [dark, coloured] = [0, 0]
    const rows = Array.from({ length: bitmap.height }, (_, y) => {
      let first = -1
      for (let x = 0; x < bitmap.width; x++) {
        const at = (y * bitmap.width + x) * 4
        // Letters are near black. Shadows and outlines are not.
        if (data[at]! < 40 && data[at + 2]! < 40) {
          dark++
          if (first < 0) first = x
        }
        if (data[at]! > 200 && data[at + 2]! < 160) coloured++
      }
      return first
    })
    return { rows, dark, coloured }
  }, png.toString('base64'))

test('styles change the text, and an outline and shadow never move its line breaks', async ({
  page,
}) => {
  test.slow()
  await createBlank(page, 1)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const text = page.getByRole('textbox', { name: 'Text' })
  const reopen = async () => {
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    await page.getByTestId('stage').click()
  }
  await button('Text').click()
  await text.fill('It was the long way home and none of us minded, not even once, all summer')
  await button('Justify').click()
  const plain = await inkRows(page, (await exportPng(page))[0]!.data)
  expect(plain.dark).toBeGreaterThan(1000)
  expect(plain.coloured).toBe(0)

  await reopen()
  await button('Outline').click()
  await page.getByLabel('Thickness').fill('40')
  await button('Shadow').click()
  await page.getByRole('switch', { name: 'Shadow' }).click()
  const outlined = await inkRows(page, (await exportPng(page))[0]!.data)
  expect(outlined.coloured).toBeGreaterThan(1000)
  // Every line starts in the same place. Thin tips can differ by a pixel where they meet the outline.
  const moved = plain.rows.filter((x, y) => Math.abs(x - outlined.rows[y]!) > 3)
  expect(moved.length).toBeLessThan(plain.rows.length * 0.01)

  await reopen()
  await button('Edit text').click()
  await button('Bold').click()
  await button('Italic').click()
  await button('UPPER').click()
  for (const name of ['Bold', 'Italic', 'UPPER']) {
    await expect(button(name)).toHaveAttribute('aria-pressed', 'true')
  }
  // What was typed is kept.
  await expect(text).toHaveValue(/^It was the long way/)
  const bold = await inkRows(page, (await exportPng(page))[0]!.data)
  expect(bold.dark).toBeGreaterThan(plain.dark * 1.3)

  await reopen()
  await button('Undo').click()
  await button('Undo').click()
  await button('Undo').click()
  const undone = await inkRows(page, (await exportPng(page))[0]!.data)
  expect(undone.rows).toEqual(outlined.rows)
  expect(Math.abs(undone.coloured - outlined.coloured)).toBeLessThan(outlined.coloured * 0.01)
})
