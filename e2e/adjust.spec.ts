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

const TABS = {
  Light: ['Exposure', 'Brightness', 'Contrast', 'Highlights', 'Shadows'],
  Colour: ['Saturation', 'Vibrance', 'Warmth', 'Tint'],
  Effects: ['Fade', 'Grain', 'Vignette', 'Sharpen', 'Blur'],
}

/** Opening the export window clears the selection, and the panel closes with it. */
async function openAdjust(page: Page) {
  const panel = page.getByRole('region', { name: 'Adjust' })
  if (await panel.isVisible()) return
  if (!(await dock(page, 'Adjust').isVisible())) {
    const stage = (await page.getByTestId('stage').boundingBox())!
    await page.mouse.click(stage.x + stage.width / 2 - 10, stage.y + stage.height / 2 - 10)
  }
  await expect(dock(page, 'Adjust')).toBeVisible()
  if (!(await panel.isVisible())) await dock(page, 'Adjust').click()
}

const set = async (page: Page, name: string, value: number) => {
  await openAdjust(page)
  const [tab] = Object.entries(TABS).find(([, names]) => names.includes(name))!
  await dock(page, tab).click()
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
  await expect(dock(page, 'Reset all')).toBeDisabled()
  const before = await inExport(page)

  const settings = {
    ...{ Exposure: 25, Brightness: 10, Contrast: 30, Highlights: -40, Shadows: 50 },
    ...{ Saturation: -30, Vibrance: 40, Warmth: 30, Tint: -20, Fade: 20, Vignette: 40 },
  }
  for (const [name, value] of Object.entries(settings)) await set(page, name, value)
  // Reopened, the canvas is back at the size that `inEditor` expects.
  await dock(page, 'Close panel').click()
  await expect.poll(async () => furthest(await inEditor(page), before)).toBeGreaterThan(30)
  expect(furthest(await inEditor(page), await inExport(page))).toBeLessThanOrEqual(3)

  // Each slider was one step.
  const steps = Object.keys(settings).length
  for (let i = 0; i < steps; i++) await dock(page, 'Undo').click()
  expect(await inExport(page)).toEqual(before)
  for (let i = 0; i < steps; i++) await dock(page, 'Redo').click()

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
  await dock(page, 'Reset all').click()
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

/**
 * The photo as the editor shows it and as it exports, both 288 px wide, in shades of grey. The export is
 * first shrunk to the size the photo has on screen, so that both have been through the same steps.
 */
async function bothViews(page: Page) {
  await dock(page, 'Close panel').click()
  // Long enough for the canvas to settle at the size it has without a panel.
  await page.waitForTimeout(300)
  const small = ({ base64, width }: { base64: string | null; width: number }) => {
    const shrink = (source: CanvasImageSource, from: number[], w: number) => {
      const context = new OffscreenCanvas(w, w * 0.625).getContext('2d')!
      context.imageSmoothingQuality = 'high'
      const [x, y, fromWidth, fromHeight] = from as [number, number, number, number]
      context.drawImage(source, x, y, fromWidth, fromHeight, 0, 0, w, w * 0.625)
      return context
    }
    const grey = (context: OffscreenCanvasRenderingContext2D) =>
      [...context.getImageData(0, 0, 288, 180).data].filter((_, i) => i % 4 === 0)
    if (!base64) {
      const canvas = document.querySelector<HTMLCanvasElement>('[data-testid=stage] canvas')!
      const { clientWidth, clientHeight } = canvas
      const density = canvas.width / clientWidth
      const w = 288 * Math.min((clientWidth - 64) / 360, (clientHeight - 64) / 450) * density
      const from = [(canvas.width - w) / 2, (canvas.height - w * 0.625) / 2, w, w * 0.625]
      return Promise.resolve({ view: grey(shrink(canvas, from, 288)), width: w })
    }
    return fetch(`data:image/png;base64,${base64}`)
      .then((response) => response.blob())
      .then(createImageBitmap)
      .then((bitmap) => {
        const onScreen = shrink(bitmap, [108, 405, 864, 540], width).canvas
        const from = [0, 0, onScreen.width, onScreen.height]
        return { view: grey(shrink(onScreen, from, 288)), width }
      })
  }
  const editor = await page.evaluate(small, { base64: null, width: 0 })
  const [slide] = await exportPng(page)
  await dock(page, 'Close').click()
  const exported = await page.evaluate(small, {
    base64: slide!.data.toString('base64'),
    width: Math.round(editor.width),
  })
  return { editor: editor.view, exported: exported.view }
}

const rowOf = (view: number[], y: number, from: number, to: number) =>
  view.slice(y * 288 + from, y * 288 + to)

/** Dark on the left, light on the right, and far bigger than the copy the editor works with. */
async function twoGreys(page: Page) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 3600
    canvas.height = 2250
    const context = canvas.getContext('2d')!
    context.fillStyle = 'rgb(90 90 90)'
    context.fillRect(0, 0, 1800, 2250)
    context.fillStyle = 'rgb(170 170 170)'
    context.fillRect(1800, 0, 1800, 2250)
    return canvas.toDataURL('image/png').split(',')[1]!
  })
  return { name: 'greys.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
}

test('blur and grain are as strong in the export as in the editor', async ({ page }) => {
  await page.goto('/')
  await openWith(page, await twoGreys(page))
  await set(page, 'Blur', 50)
  const blurred = await bothViews(page)
  const edges = [blurred.editor, blurred.exported].map((view) => rowOf(view, 90, 124, 164))
  // Wide enough to see, and the same width in both.
  expect(edges[0]!.filter((value) => value > 100 && value < 160).length).toBeGreaterThan(4)
  edges[0]!.forEach((value, i) => expect(Math.abs(value - edges[1]![i]!)).toBeLessThanOrEqual(5))

  await openAdjust(page)
  await dock(page, 'Effects').click()
  await dock(page, 'Reset Blur').click()
  await set(page, 'Grain', 70)
  const grainy = await bothViews(page)
  const [inEditor, inFile] = [grainy.editor, grainy.exported].map((view) => {
    const values = Array.from({ length: 100 }, (_, y) => rowOf(view, y + 40, 20, 120)).flat()
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length
    return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length)
  })
  expect(inFile).toBeGreaterThan(3)
  expect(inEditor! / inFile!).toBeGreaterThan(0.83)
  expect(inEditor! / inFile!).toBeLessThan(1.2)
})

test('the vignette follows the frame, not the edges of the photo', async ({ page }) => {
  await page.goto('/')
  await openWith(page, await twoGreys(page))
  await dock(page, 'Crop').click()
  const stage = (await page.getByTestId('stage').boundingBox())!
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2)
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -200)
  await dock(page, 'Done').click()
  await set(page, 'Vignette', 100)
  for (const view of Object.values(await bothViews(page))) {
    const [corner, middle] = [rowOf(view, 4, 4, 5)[0]!, rowOf(view, 90, 120, 121)[0]!]
    expect(Math.abs(middle - 90)).toBeLessThanOrEqual(2)
    expect(corner).toBeLessThan(40)
  }
})

test('holding shows the original, and each slider has its own reset', async ({ page }) => {
  await page.goto('/')
  await openWith(page, await patches(page))
  await openAdjust(page)
  // Every pixel on the canvas, boiled down to one number.
  const canvas = () =>
    page.evaluate(() => {
      const shown = document.querySelector<HTMLCanvasElement>('[data-testid=stage] canvas')!
      const { data } = shown.getContext('2d')!.getImageData(0, 0, shown.width, shown.height)
      return data.reduce((hash, value) => (hash * 31 + value) % 1_000_000_007, 7)
    })
  const compare = dock(page, 'Hold to see original')
  await expect(compare).toBeDisabled()
  const original = await canvas()
  await set(page, 'Warmth', 80)
  await expect.poll(canvas).not.toBe(original)
  const warm = await canvas()

  await compare.hover()
  await page.mouse.down()
  await expect.poll(canvas).toBe(original)
  // Sliding off the button before letting go still ends it.
  await page.mouse.move(5, 200)
  await page.mouse.up()
  await expect.poll(canvas).toBe(warm)

  await set(page, 'Fade', 60)
  await dock(page, 'Colour').click()
  await expect(dock(page, 'Reset Tint')).toBeDisabled()
  await dock(page, 'Reset Warmth').click()
  await expect(page.getByRole('slider', { name: 'Warmth' })).toHaveValue('0')
  await dock(page, 'Effects').click()
  await expect(page.getByRole('slider', { name: 'Fade' })).toHaveValue('60')
  await dock(page, 'Undo').click()
  await expect.poll(async () => page.getByRole('slider', { name: 'Fade' }).inputValue()).toBe('60')
  await dock(page, 'Undo').click()
  await expect.poll(canvas).toBe(warm)
})
