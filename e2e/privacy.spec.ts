import { expect, test } from '@playwright/test'
import { createBlank, exportSlides } from './helpers'

/** Fake camera details, including a location, in the form phones add them to a JPG. */
function withLocation(jpeg: Buffer) {
  // Little-endian TIFF: one directory with the camera maker, and one with GPS latitude N 12°34'56".
  const tiff = Buffer.alloc(108)
  tiff.write('II*\0', 0, 'latin1')
  tiff.writeUInt32LE(8, 4)
  const entry = (at: number, tag: number, type: number, count: number, value: number) => {
    tiff.writeUInt16LE(tag, at)
    tiff.writeUInt16LE(type, at + 2)
    tiff.writeUInt32LE(count, at + 4)
    tiff.writeUInt32LE(value, at + 8)
  }
  tiff.writeUInt16LE(2, 8)
  entry(10, 0x010f, 2, 14, 38)
  entry(22, 0x8825, 4, 1, 52)
  tiff.write('PRIVATE-PHONE\0', 38, 'latin1')
  tiff.writeUInt16LE(2, 52)
  entry(54, 1, 2, 2, 'N'.charCodeAt(0))
  entry(66, 2, 5, 3, 84)
  for (const [index, value] of [12, 34, 56].entries()) {
    tiff.writeUInt32LE(value, 84 + index * 8)
    tiff.writeUInt32LE(1, 88 + index * 8)
  }
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff])
  const header = Buffer.from([0xff, 0xe1, 0, 0])
  header.writeUInt16BE(body.length + 2, 2)
  return Buffer.concat([jpeg.subarray(0, 2), header, body, jpeg.subarray(2)])
}

test('nothing leaves the device, and exports drop the location stored in photos', async ({
  page,
  baseURL,
}) => {
  const elsewhere: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    const local = url.protocol === 'blob:' || url.protocol === 'data:' || url.origin === baseURL
    if (!local || request.method() !== 'GET') elsewhere.push(request.url())
  })

  await createBlank(page, 1)
  const plain = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 800
    canvas.getContext('2d')!.fillRect(0, 0, 800, 800)
    return canvas.toDataURL('image/jpeg').split(',')[1]!
  })
  const buffer = withLocation(Buffer.from(plain, 'base64'))
  expect(buffer.includes('PRIVATE-PHONE')).toBe(true)
  await page.getByTestId('photo-input').setInputFiles({
    name: 'IMG_1234.jpg',
    mimeType: 'image/jpeg',
    buffer,
  })
  await expect(page.getByText('Saved on this device')).toBeVisible()

  const [slide] = await exportSlides(page, 'JPG')
  expect(slide!.name).toBe('slide-01.jpg')
  for (const marker of ['Exif', 'PRIVATE-PHONE', 'IMG_1234']) {
    expect(slide!.data.includes(marker)).toBe(false)
  }
  expect(elsewhere).toEqual([])
})
