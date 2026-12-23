import { expect, test, type Page } from '@playwright/test'
import { createBlank, exportPng, rampImage, readRow } from './helpers'

const dock = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

/** Two rows of four flat colours. The last is half see-through, and none is grey. */
const COLORS = [
  ['rgb(200 60 40)', 'rgb(40 90 160)', 'rgb(230 200 170)', 'rgb(220 60 60 / 0.5)'],
  ['rgb(30 50 40)', 'rgb(120 160 60)', 'rgb(90 20 110)', 'rgb(20 120 90 / 0.5)'],
]

async function patches(page: Page) {
  const data = await page.evaluate((rows) => {
    const canvas = document.createElement('canvas')
    canvas.width = 1600
    canvas.height = 1000
    const context = canvas.getContext('2d')!
    rows.forEach((row, y) =>
      row.forEach((color, x) => {
        context.fillStyle = color
        context.fillRect(x * 400, y * 500, 400, 500)
      }),
    )
    return canvas.toDataURL('image/png').split(',')[1]!
  }, COLORS)
  return { name: 'patches.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
}

/** Middles of the patches, in slide px. The photo is 288 by 180, centred on a 360 by 450 slide. */
const POINTS = [180, 270].flatMap((y) => [72, 144, 216, 288].map((x) => ({ x, y })))

type Color = number[]

/** The colours on the editor's own canvas, which is what the person sees. */
const inEditor = (page: Page): Promise<Color[]> =>
  page.evaluate((points) => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-testid=stage] canvas')!
    const { clientWidth: width, clientHeight: height } = canvas
    const scale = Math.min((width - 64) / 360, (height - 64) / 450)
    const density = canvas.width / width
    return points.map(({ x, y }) => [
      ...canvas
        .getContext('2d')!
        .getImageData(
          (width / 2 + (x - 180) * scale) * density,
          (height / 2 + (y - 225) * scale) * density,
          1,
          1,
        )
        .data.slice(0, 3),
    ])
  }, POINTS)

async function inExport(page: Page): Promise<Color[]> {
  const [slide] = await exportPng(page)
  await dock(page, 'Close').click()
  return page.evaluate(
    async ({ base64, points }) => {
      const response = await fetch(`data:image/png;base64,${base64}`)
      const bitmap = await createImageBitmap(await response.blob())
      const canvas = document.createElement('canvas')
      canvas.width = bitmap.width
      canvas.height = bitmap.height
      const context = canvas.getContext('2d')!
      context.drawImage(bitmap, 0, 0)
      return points.map(({ x, y }) => [
        ...context.getImageData(x * 3, y * 3, 1, 1).data.slice(0, 3),
      ])
    },
    { base64: slide!.data.toString('base64'), points: POINTS },
  )
}

const furthest = (a: Color[], b: Color[]) =>
  Math.max(...a.flatMap((color, i) => color.map((value, j) => Math.abs(value - b[i]![j]!))))

/** Opening the export window clears the selection, and the panel closes with it. */
async function openAdjust(page: Page) {
  if (await page.getByRole('slider', { name: 'Exposure' }).isVisible()) return
  if (!(await dock(page, 'Adjust').isVisible())) {
    const stage = (await page.getByTestId('stage').boundingBox())!
    await page.mouse.click(stage.x + stage.width / 2 - 10, stage.y + stage.height / 2 - 10)
  }
  await expect(dock(page, 'Adjust')).toBeVisible()
  if (await page.getByRole('slider', { name: 'Exposure' }).isVisible()) return
  await dock(page, 'Adjust').click()
}

const set = async (page: Page, name: string, value: number) => {
  await openAdjust(page)
  await page.getByRole('slider', { name }).fill(String(value))
  await page.getByRole('slider', { name }).blur()
}

async function openWith(page: Page, photo: Awaited<ReturnType<typeof patches>>) {
  await createBlank(page, 1)
  await page.getByTestId('photo-input').setInputFiles(photo)
  await expect(dock(page, 'Crop')).toBeVisible()
}

test('an adjusted photo exports in the colours the editor shows', async ({ page }) => {
  await page.goto('/')
  await openWith(page, await patches(page))
  await dock(page, 'Adjust').click()
  await expect(dock(page, 'Reset')).toBeDisabled()
  const before = await inExport(page)

  await set(page, 'Exposure', 35)
  await set(page, 'Contrast', 30)
  await set(page, 'Saturation', -40)
  // Reopened, the canvas is back at the size that `inEditor` expects.
  await dock(page, 'Close panel').click()
  await expect.poll(async () => furthest(await inEditor(page), before)).toBeGreaterThan(30)
  expect(furthest(await inEditor(page), await inExport(page))).toBeLessThanOrEqual(3)

  // Each slider was one step.
  for (let i = 0; i < 3; i++) await dock(page, 'Undo').click()
  expect(await inExport(page)).toEqual(before)
  for (let i = 0; i < 3; i++) await dock(page, 'Redo').click()

  // Saved with the draft.
  const adjusted = await inExport(page)
  await expect(page.getByText('Saved')).toBeVisible()
  await page.reload()
  await expect(page.locator('canvas').first()).toBeVisible()
  expect(await inExport(page)).toEqual(adjusted)
})

test('each slider does what it says, and Reset puts the photo back', async ({ page }) => {
  await page.goto('/')
  await openWith(page, await patches(page))
  await dock(page, 'Adjust').click()
  const before = await inExport(page)
  const total = (color: Color) => color.reduce((sum, value) => sum + value, 0)

  await set(page, 'Saturation', -100)
  for (const [r, g, b] of await inExport(page)) {
    expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!)).toBeLessThanOrEqual(1)
  }
  await openAdjust(page)
  await dock(page, 'Reset').click()
  expect(await inExport(page)).toEqual(before)

  await set(page, 'Exposure', 50)
  const brighter = await inExport(page)
  brighter.forEach((color, i) => expect(total(color)).toBeGreaterThan(total(before[i]!)))
  await set(page, 'Exposure', -50)
  const darker = await inExport(page)
  darker.forEach((color, i) => expect(total(color)).toBeLessThan(total(before[i]!)))
  await set(page, 'Exposure', 0)

  await set(page, 'Contrast', 60)
  const contrasty = await inExport(page)
  // The palest patch gets lighter and the darkest gets darker.
  expect(total(contrasty[2]!)).toBeGreaterThan(total(before[2]!))
  expect(total(contrasty[4]!)).toBeLessThan(total(before[4]!))
})

test('a photo too big for one tile has no seam where the tiles meet', async ({ page }) => {
  await page.goto('/')
  await openWith(page, await rampImage(page, 'ramp.png', 3600, 2250))
  await dock(page, 'Crop').click()
  const stage = (await page.getByTestId('stage').boundingBox())!
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2)
  // Zoomed until export needs over 2048 px of it, and moved so that the join is in the frame.
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -200)
  await page.mouse.down()
  await page.mouse.move(stage.x + stage.width / 2 - 220, stage.y + stage.height / 2, { steps: 5 })
  await page.mouse.up()
  await dock(page, 'Done').click()

  const row = async () => {
    const [slide] = await exportPng(page)
    await dock(page, 'Close').click()
    return (await readRow(page, slide!.data, 675)).red.slice(112, 968)
  }
  const plain = await row()
  // The ramp's red says where in the photo each end of the frame is, so this proves the join shows.
  const drawn = (plain.length * 255) / (plain.at(-1)! - plain[0]!)
  const join = (2048 / drawn) * 255
  expect(join).toBeGreaterThan(plain[0]! + 15)
  expect(join).toBeLessThan(plain.at(-1)! - 15)
  await set(page, 'Exposure', -20)
  const adjusted = await row()
  expect(adjusted[0]).toBeLessThan(plain[0]!)
  expect(adjusted.at(-1)).toBeGreaterThan(adjusted[0]!)
  adjusted.slice(1).forEach((value, i) => {
    expect(Math.abs(value - adjusted[i]!)).toBeLessThanOrEqual(1)
  })
})
