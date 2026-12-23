import { readFile } from 'node:fs/promises'
import { expect, type Page } from '@playwright/test'
import JSZip from 'jszip'

/** A PNG whose red channel climbs steadily from left to right, so any seam error shows up. */
export async function rampImage(page: Page, name: string, width = 1600, height = 1000) {
  const data = await page.evaluate(
    ([w, h]) => {
      const canvas = document.createElement('canvas')
      canvas.width = w!
      canvas.height = h!
      const context = canvas.getContext('2d')!
      const gradient = context.createLinearGradient(0, 0, w!, 0)
      gradient.addColorStop(0, 'rgb(0, 90, 160)')
      gradient.addColorStop(1, 'rgb(255, 90, 160)')
      context.fillStyle = gradient
      context.fillRect(0, 0, w!, h!)
      return canvas.toDataURL('image/png').split(',')[1]!
    },
    [width, height],
  )
  return { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
}

/** Reads one row of pixels from an exported slide. */
export async function readRow(page: Page, png: Buffer, y: number) {
  return page.evaluate(
    async ({ base64, row }) => {
      const response = await fetch(`data:image/png;base64,${base64}`)
      const bitmap = await createImageBitmap(await response.blob())
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const context = canvas.getContext('2d')!
      context.drawImage(bitmap, 0, 0)
      const pixels = context.getImageData(0, row, bitmap.width, 1).data
      return {
        width: bitmap.width,
        height: bitmap.height,
        red: Array.from({ length: bitmap.width }, (_, x) => pixels[x * 4]!),
        green: Array.from({ length: bitmap.width }, (_, x) => pixels[x * 4 + 1]!),
      }
    },
    { base64: png.toString('base64'), row: y },
  )
}

export async function createBlank(page: Page, slides: number) {
  await page.goto('/')
  await page.getByRole('button', { name: 'New blank' }).click()
  for (let count = 3; count > slides; count--) {
    await page.getByRole('button', { name: 'Fewer slides' }).click()
  }
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page.locator('canvas').first()).toBeVisible()
}

export const exportPng = (page: Page, options?: { open: boolean }) =>
  exportSlides(page, 'PNG', options)

/** With `open: false`, carries on in an export window that is already open. */
export async function exportSlides(page: Page, format: 'JPG' | 'PNG', { open = true } = {}) {
  if (open) await page.getByRole('button', { name: 'Export' }).click()
  await page.getByRole('button', { name: new RegExp(format) }).click()
  const button = page.getByRole('button', { name: 'Download ZIP' })
  await expect(button).toBeEnabled({ timeout: 30_000 })
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()])
  const zip = await JSZip.loadAsync(await readFile(await download.path()))
  return Promise.all(
    Object.values(zip.files).map(async (file) => ({
      name: file.name,
      data: await file.async('nodebuffer'),
    })),
  )
}
