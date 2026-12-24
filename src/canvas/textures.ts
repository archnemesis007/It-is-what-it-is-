import type { Rect } from '@/core/geometry'
import { EXPORT_SCALE, SLIDE_WIDTH, type TextureName } from '@/core/types'
import { releaseCanvas } from './photo'

/**
 * Textures are worked out here instead of loaded, so they cost no download, need no licence and come out
 * the same everywhere. Each is a tile one slide wide whose edges meet, made of see-through dark and light
 * marks, so it suits any colour behind it. Once the app has users, do not change how one looks.
 */
const TILE = SLIDE_WIDTH
/** Export size, so that a texture is never enlarged. */
const SIZE = TILE * EXPORT_SCALE

/** Numbers from 0 to 1 that look random but are the same every time. */
export function seeded(seed: number): () => number {
  let state = seed | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

type Field = (x: number, y: number) => number

/** Smooth hills and hollows from -1 to 1, `across` by `down` of them on a tile. */
function noise(seed: number, across: number, down = across): Field {
  const random = seeded(seed)
  const values = Float32Array.from({ length: across * down }, () => random() * 2 - 1)
  const ease = (t: number) => t * t * (3 - 2 * t)
  return (x, y) => {
    const [u, v] = [(x / SIZE) * across + across, (y / SIZE) * down + down]
    const [left, top] = [Math.floor(u), Math.floor(v)]
    const [across0, across1] = [left % across, (left + 1) % across]
    const [down0, down1] = [(top % down) * across, ((top + 1) % down) * across]
    const [s, t] = [ease(u - left), ease(v - top)]
    const upper = values[down0 + across0]! * (1 - s) + values[down0 + across1]! * s
    const lower = values[down1 + across0]! * (1 - s) + values[down1 + across1]! * s
    return upper * (1 - t) + lower * t
  }
}

/** A different number for every pixel, from -1 to 1. */
function speckle(seed: number): Field {
  const random = seeded(seed)
  return () => random() * 2 - 1
}

/**
 * Dents that meet in sharp creases, lit from one corner, like paper that was screwed up and smoothed out.
 * Each dent is a bowl, so its shade runs from light to dark and jumps where the next one starts.
 */
function creases(seed: number, across: number): Field {
  const random = seeded(seed)
  const cell = SIZE / across
  const dents = Array.from({ length: across * across }, () => {
    const light = random() * Math.PI * 2
    return { x: random(), y: random(), towardsX: Math.cos(light), towardsY: Math.sin(light) }
  })
  return (x, y) => {
    const [u, v] = [x / cell, y / cell]
    const [column, row] = [Math.floor(u), Math.floor(v)]
    let nearest = 9
    let shade = 0
    for (let j = row - 1; j <= row + 1; j++) {
      for (let i = column - 1; i <= column + 1; i++) {
        const dent = dents[((j + across) % across) * across + ((i + across) % across)]!
        const [dx, dy] = [u - i - dent.x, v - j - dent.y]
        const distance = dx * dx + dy * dy
        if (distance < nearest) {
          nearest = distance
          shade = dx * (0.7 + dent.towardsX * 0.6) + dy * (0.7 + dent.towardsY * 0.6)
        }
      }
    }
    return shade
  }
}

const sum =
  (...fields: [Field, number][]): Field =>
  (x, y) =>
    fields.reduce((total, [field, amount]) => total + field(x, y) * amount, 0)

/** Threads that pass over and under each other, each a little thicker or paler along the way. */
function weave(): Field {
  const threads = 144
  const pitch = SIZE / threads
  const [warp, weft] = [noise(31, threads, 9), noise(32, 9, threads)]
  return (x, y) => {
    const [column, row] = [Math.floor(x / pitch), Math.floor(y / pitch)]
    const over = (column + row) % 2 === 0
    const across = ((over ? x : y) % pitch) / pitch
    const along = ((over ? y : x) % pitch) / pitch
    const round = Math.sin(across * Math.PI) * (0.55 + 0.45 * Math.sin(along * Math.PI))
    return (round - 0.62) * 0.34 + (over ? warp(x, y) : weft(x, y)) * 0.2
  }
}

/** Many short marks scattered over the tile, joining up across its edges. */
function scatter(
  context: CanvasRenderingContext2D,
  seed: number,
  count: number,
  draw: (random: () => number) => void,
) {
  const random = seeded(seed)
  for (let i = 0; i < count; i++) {
    const [x, y] = [random() * SIZE, random() * SIZE]
    const mark = Math.floor(random() * 2 ** 31)
    for (const dx of [0, x < SIZE / 2 ? SIZE : -SIZE]) {
      for (const dy of [0, y < SIZE / 2 ? SIZE : -SIZE]) {
        context.save()
        context.translate(x + dx, y + dy)
        draw(seeded(mark))
        context.restore()
      }
    }
  }
}

interface Recipe {
  /** Below 0 is dark, above is light, and 1 is as strong as it gets. */
  field?: Field
  marks?: (context: CanvasRenderingContext2D) => void
}

const RECIPES: Record<TextureName, () => Recipe> = {
  paper: () => ({
    field: sum(
      [noise(1, 270), 0.07],
      [noise(2, 90), 0.05],
      [noise(3, 14), 0.04],
      [speckle(4), 0.09],
    ),
    marks: (context) =>
      scatter(context, 5, 420, (random) => {
        const length = 8 + random() * 26
        context.rotate(random() * Math.PI)
        context.strokeStyle = random() < 0.6 ? '#4a3a2822' : '#ffffff55'
        context.lineWidth = 1 + random()
        context.beginPath()
        context.moveTo(0, 0)
        context.quadraticCurveTo(length / 2, (random() - 0.5) * 16, length, 0)
        context.stroke()
      }),
  }),
  linen: () => ({ field: sum([weave(), 1], [noise(33, 12), 0.05], [speckle(34), 0.06]) }),
  concrete: () => {
    const base = sum(
      ...([[4, 0.12], [9, 0.1], [21, 0.08], [50, 0.06], [120, 0.05]] as const).map(
        ([across, amount], i): [Field, number] => [noise(41 + i, across), amount],
      ), // prettier-ignore
      [speckle(47), 0.1],
    )
    return {
      field: (x, y) => base(x, y) - 0.04,
      marks: (context) =>
        scatter(context, 48, 260, (random) => {
          const size = 1 + random() ** 3 * 7
          context.fillStyle = '#00000055'
          context.beginPath()
          context.ellipse(0, 0, size, size * (0.5 + random() * 0.5), random() * 3, 0, 7)
          context.fill()
          context.fillStyle = '#ffffff3a'
          context.beginPath()
          context.ellipse(size * 0.5, size * 0.6, size * 0.7, size * 0.3, 0.7, 0, 7)
          context.fill()
        }),
    }
  },
  grain: () => ({ field: sum([noise(21, 540), 0.34], [speckle(22), 0.2]) }),
  notebook: () => ({
    field: sum([noise(1, 270), 0.03], [speckle(52), 0.04]),
    marks: (context) => {
      context.fillStyle = '#5b86c8a0'
      // 24 divides the tile's height, so the lines carry on evenly below it.
      for (let y = 20; y < TILE; y += 24) context.fillRect(0, y * EXPORT_SCALE, SIZE, 2.5)
      context.fillStyle = '#d8607099'
      context.fillRect(40 * EXPORT_SCALE, 0, 2.5, SIZE)
    },
  }),
  crumpled: () => ({
    field: sum(
      [creases(61, 4), 0.2],
      [creases(71, 7), 0.15],
      [creases(81, 15), 0.08],
      [noise(3, 40), 0.03],
      [speckle(4), 0.05],
    ),
  }),
}

function build(name: TextureName): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const context = canvas.getContext('2d')!
  const { field, marks } = RECIPES[name]()
  if (field) {
    const image = context.createImageData(SIZE, SIZE)
    for (let y = 0, at = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++, at += 4) {
        const value = field(x, y)
        if (value > 0) image.data[at] = image.data[at + 1] = image.data[at + 2] = 255
        image.data[at + 3] = Math.abs(value) * 255
      }
    }
    context.putImageData(image, 0, 0)
  }
  marks?.(context)
  return canvas
}

const tiles = new Map<TextureName, HTMLCanvasElement>()
/** Copies shrunk to about the size they are being drawn at, most recently used last. */
const shrunk = new Map<string, HTMLCanvasElement>()
const KEEP = 8
const STEP = 1.25

/**
 * A tile for drawing at this many pixels per unit. Browsers skip pixels when they shrink a pattern, which
 * would make a texture look harsher in the editor than in the export, so it is shrunk smoothly first.
 */
function tileFor(name: TextureName, scale: number): HTMLCanvasElement {
  let full = tiles.get(name)
  if (!full) tiles.set(name, (full = build(name)))
  const size = Math.ceil(TILE * STEP ** Math.ceil(Math.log(scale) / Math.log(STEP)))
  if (size >= SIZE) return full
  const key = `${name} ${size}`
  let tile = shrunk.get(key)
  shrunk.delete(key)
  if (!tile) {
    tile = document.createElement('canvas')
    tile.width = tile.height = Math.max(size, 8)
    const context = tile.getContext('2d')!
    context.imageSmoothingQuality = 'high'
    context.drawImage(full, 0, 0, tile.width, tile.height)
  }
  shrunk.set(key, tile)
  if (shrunk.size > KEEP) {
    const [oldest, canvas] = shrunk.entries().next().value!
    shrunk.delete(oldest)
    releaseCanvas(canvas)
  }
  return tile
}

/** Lays a texture over a box, starting its pattern at the box's corner. `strength` is 0 to 1. */
export function paintTexture(
  context: CanvasRenderingContext2D,
  name: TextureName,
  { x, y, width, height }: Rect,
  strength: number,
) {
  if (strength <= 0) return
  const { a, b } = context.getTransform()
  const tile = tileFor(name, Math.hypot(a, b))
  const scale = TILE / tile.width
  context.save()
  context.globalAlpha *= strength
  context.translate(x, y)
  context.scale(scale, scale)
  context.fillStyle = context.createPattern(tile, 'repeat')!
  context.fillRect(0, 0, width / scale, height / scale)
  context.restore()
}
