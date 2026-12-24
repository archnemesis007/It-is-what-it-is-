import type { OverlayElement, OverlayId } from '@/core/types'
import { releaseCanvas } from './photo'
import { paintTexture, seeded } from './textures'

/**
 * How each overlay is drawn, from its top left corner. Nothing is painted where it changes nothing, so an
 * overlay is see-through there even with its blend mode set to Normal.
 */
type Draw = (
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  colors: string[],
) => void

/** A patch of light. Everything but `turn` and `strength` is a fraction of the overlay's own size. */
interface Glow {
  x: number
  y: number
  across: number
  down: number
  color: string
  strength: number
  /** Degrees. */
  turn?: number
}

const withAlpha = (color: string, alpha: number) =>
  color + Math.round(alpha * 255).toString(16).padStart(2, '0') // prettier-ignore

/** How a glow fades from its middle to its edge. */
const FADE = [1, 0.93, 0.76, 0.54, 0.34, 0.18, 0.08, 0.02, 0]

function glows(context: CanvasRenderingContext2D, w: number, h: number, list: Glow[]) {
  for (const { x, y, across, down, color, strength, turn = 0 } of list) {
    context.save()
    context.translate(x * w, y * h)
    context.rotate((turn * Math.PI) / 180)
    context.scale(across * w, down * h)
    const fill = context.createRadialGradient(0, 0, 0, 0, 0, 1)
    FADE.forEach((amount, i) =>
      fill.addColorStop(i / (FADE.length - 1), withAlpha(color, amount * strength)),
    )
    context.fillStyle = fill
    context.fillRect(-1, -1, 2, 2)
    context.restore()
  }
}

/** Calls `draw` for every square of a grid over the box, each with its own numbers. */
function eachSquare(
  w: number,
  h: number,
  size: number,
  seed: number,
  draw: (x: number, y: number, random: () => number) => void,
) {
  for (let row = 0; row * size < h; row++) {
    for (let column = 0; column * size < w; column++) {
      draw(column * size, row * size, seeded(seed + column * 7919 + row * 104729))
    }
  }
}

interface Layer {
  /** How soft its edges are. */
  soft: number
  /** Paints what is in the shade, in any solid colour. */
  shape: (context: CanvasRenderingContext2D, width: number, height: number) => void
}

const shadows = new Map<string, HTMLCanvasElement>()
const KEEP = 10

/**
 * Soft shadows, kept as a picture because blurring is slow. One pixel for each unit is enough, as nothing in
 * them is sharp. This uses a canvas shadow for the blur, because Safari has no `context.filter`.
 */
function softly(id: string, ...layers: Layer[]): Draw {
  return (context, w, h, [color]) => {
    const scale = Math.min(1, 4096 / Math.max(w, h))
    const [width, height] = [Math.ceil(w * scale), Math.ceil(h * scale)]
    const key = [id, width, height, color].join()
    let picture = shadows.get(key)
    shadows.delete(key)
    if (!picture) {
      picture = document.createElement('canvas')
      picture.width = width
      picture.height = height
      const out = picture.getContext('2d')!
      for (const { soft, shape } of layers) {
        // Room around the edges, or they would fade as if the shadow ended there.
        const room = Math.ceil(soft * 2)
        const sharp = document.createElement('canvas')
        sharp.width = width + room * 2
        sharp.height = height + room * 2
        const inner = sharp.getContext('2d')!
        inner.translate(room, room)
        inner.scale(scale, scale)
        shape(inner, w, h)
        out.shadowColor = color!
        out.shadowBlur = soft * scale
        out.shadowOffsetX = sharp.width * 2
        // Off the canvas, so that only its shadow lands on it.
        out.drawImage(sharp, -room - sharp.width * 2, -room)
        releaseCanvas(sharp)
      }
    }
    shadows.set(key, picture)
    if (shadows.size > KEEP) {
      const [oldest, canvas] = shadows.entries().next().value!
      shadows.delete(oldest)
      releaseCanvas(canvas)
    }
    context.imageSmoothingQuality = 'high'
    context.drawImage(picture, 0, 0, w, h)
  }
}

/** A thin leaf from the origin, along x. */
function blade(context: CanvasRenderingContext2D, length: number, width: number) {
  context.beginPath()
  context.moveTo(0, 0)
  context.quadraticCurveTo(length * 0.35, -width, length, 0)
  context.quadraticCurveTo(length * 0.35, width, 0, 0)
  context.fill()
}

/** A palm leaf: `bend` is how far its stem turns from end to end, in radians. */
function frond(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  bend: number,
) {
  const count = 17
  context.save()
  context.translate(x, y)
  context.rotate(angle)
  for (let i = 0; i < count; i++) {
    const along = i / count
    const size = length * 0.46 * Math.sin(Math.PI * (0.16 + 0.8 * along))
    const spread = 1.15 - along * 0.75
    context.fillRect(-1, -length * 0.007, length / count + 2, length * 0.014)
    for (const side of [-1, 1]) {
      context.save()
      context.rotate(side * spread)
      blade(context, size, length * 0.017)
      context.restore()
    }
    context.translate(length / count, 0)
    context.rotate(bend / count)
  }
  context.restore()
}

/** A twig with leaves on both sides, and smaller twigs growing from it. */
function twig(
  context: CanvasRenderingContext2D,
  random: () => number,
  length: number,
  depth: number,
) {
  const count = 9
  const step = length / count
  context.save()
  for (let i = 0; i < count; i++) {
    const thick = length * 0.018 * (1 - i / count) + 0.6
    context.fillRect(-1, -thick / 2, step + 2, thick)
    context.translate(step, 0)
    context.rotate((random() - 0.45) * 0.24)
    const side = i % 2 ? 1 : -1
    context.save()
    context.rotate(side * (0.6 + random() * 0.4))
    if (depth > 0 && i > 1 && i % 2 === 0) twig(context, random, length * 0.5, depth - 1)
    else blade(context, step * (1.5 + random() * 0.7), step * (0.6 + random() * 0.2))
    context.restore()
  }
  blade(context, step * 1.6, step * 0.6)
  context.restore()
}

/** Things that would look wrong stretched are repeated along a wide overlay instead. */
function along(w: number, h: number, draw: (left: number, width: number, i: number) => void) {
  const count = Math.max(1, Math.round(w / (h * 0.85)))
  for (let i = 0; i < count; i++) draw((i * w) / count, w / count, i)
}

const tint: Draw = (context, w, h, [color]) => {
  context.fillStyle = color!
  context.fillRect(0, 0, w, h)
}

const DRAWINGS: Record<OverlayId, Draw> = {
  'leak-warm': (context, w, h, [first, second]) =>
    glows(context, w, h, [
      { x: 0, y: 0.42, across: 0.62, down: 0.78, color: second!, strength: 0.9 },
      { x: -0.05, y: 0.5, across: 0.42, down: 0.62, color: first!, strength: 1 },
      { x: -0.08, y: 0.46, across: 0.2, down: 0.4, color: '#fff1cf', strength: 0.9 },
      { x: 0.86, y: 1.05, across: 0.5, down: 0.3, color: second!, strength: 0.45 },
    ]),
  'leak-corner': (context, w, h, [first, second]) =>
    glows(context, w, h, [
      { x: 1, y: 0, across: 0.95, down: 0.72, color: second!, strength: 0.8, turn: 8 },
      { x: 1.02, y: -0.02, across: 0.6, down: 0.44, color: first!, strength: 1, turn: 8 },
      { x: 1.02, y: -0.02, across: 0.28, down: 0.2, color: '#fffbe8', strength: 1 },
    ]),
  'leak-streak': (context, w, h, [first, second]) =>
    glows(context, w, h, [
      { x: 0.55, y: 0.4, across: 1.1, down: 0.3, color: second!, strength: 0.7, turn: -9 },
      { x: 0.5, y: 0.38, across: 0.9, down: 0.13, color: first!, strength: 0.95, turn: -9 },
      { x: 0.62, y: 0.35, across: 0.5, down: 0.045, color: '#fff4dc', strength: 0.95, turn: -9 },
    ]),
  'leak-prism': (context, w, h) =>
    glows(
      context,
      w,
      h,
      ['#ff3b30', '#ff9d2e', '#ffe45c', '#4fd27a', '#3aa0ff', '#8a5cff'].map((color, i) => ({
        ...{ x: 0.2 + i * 0.105, y: 0.5, across: 0.115, down: 0.95, color, strength: 0.75 },
        turn: 14,
      })),
    ),
  'leak-dusk': (context, w, h, [first, second]) =>
    glows(context, w, h, [
      { x: 0.2, y: 0, across: 0.9, down: 0.6, color: second!, strength: 0.75 },
      { x: 0.7, y: 1, across: 1, down: 0.62, color: first!, strength: 0.9 },
      { x: 0.8, y: 1.04, across: 0.5, down: 0.28, color: '#ffe2b8', strength: 0.8 },
    ]),
  'leak-bokeh': (context, w, h, colors) =>
    eachSquare(w, h, 90, 11, (x, y, random) => {
      for (let i = 0; i < 2; i++) {
        const [cx, cy, size] = [x + random() * 90, y + random() * 90, 9 + random() ** 2 * 34]
        const strength = 0.12 + random() * 0.4
        const color = colors[random() < 0.55 ? 0 : 1]!
        const fill = context.createRadialGradient(cx, cy, 0, cx, cy, size)
        fill.addColorStop(0, withAlpha(color, strength * 0.75))
        fill.addColorStop(0.82, withAlpha(color, strength))
        fill.addColorStop(1, withAlpha(color, 0))
        context.fillStyle = fill
        context.fillRect(cx - size, cy - size, size * 2, size * 2)
      }
    }),

  'dust-specks': (context, w, h, [color]) => {
    // One path for each brightness, which is far quicker than one for each speck.
    const paths = [0.35, 0.6, 1].map((alpha) => ({ alpha, path: new Path2D() }))
    eachSquare(w, h, 90, 101, (x, y, random) => {
      for (let i = 0; i < 26; i++) {
        const { path } = paths[Math.floor(random() ** 1.6 * 3)]!
        const size = 0.25 + random() ** 5 * 1.7
        const [cx, cy] = [x + random() * 90, y + random() * 90]
        path.moveTo(cx + size, cy)
        path.ellipse(cx, cy, size, size * (0.55 + random() * 0.45), 0, 0, 7)
      }
    })
    context.fillStyle = color!
    for (const { alpha, path } of paths) {
      context.globalAlpha = alpha
      context.fill(path)
    }
  },
  'dust-scratches': (context, w, h, [color]) => {
    context.strokeStyle = color!
    const random = seeded(202)
    for (let x = random() * 20; x < w; x += 5 + random() ** 2 * 60) {
      const long = random() < 0.35
      const from = long ? -5 : random() * h
      const to = long ? h + 5 : from + 12 + random() * 90
      context.globalAlpha = 0.2 + random() ** 2 * 0.8
      context.lineWidth = 0.3 + random() ** 3 * 0.9
      context.beginPath()
      context.moveTo(x, from)
      const lean = (random() - 0.5) * 5
      for (let part = 1; part <= 6; part++) {
        context.lineTo(x + lean * part * 0.2 + random() * 0.7, from + ((to - from) * part) / 6)
      }
      context.stroke()
    }
  },
  'dust-hairs': (context, w, h, [color]) => {
    context.strokeStyle = context.fillStyle = color!
    context.lineCap = 'round'
    eachSquare(w, h, 90, 303, (x, y, random) => {
      for (let i = 0; i < 2; i++) {
        const [cx, cy, reach] = [x + random() * 90, y + random() * 90, 5 + random() ** 2 * 32]
        const at = () => (random() - 0.5) * 2 * reach
        context.globalAlpha = 0.3 + random() * 0.7
        context.lineWidth = 0.35 + random() * 0.5
        context.beginPath()
        context.moveTo(cx, cy)
        context.bezierCurveTo(cx + at(), cy + at(), cx + at(), cy + at(), cx + at(), cy + at())
        context.stroke()
      }
      for (let i = 0; i < 5; i++) {
        const size = 0.3 + random() ** 4 * 1.6
        context.beginPath()
        context.arc(x + random() * 90, y + random() * 90, size, 0, 7)
        context.fill()
      }
    })
  },
  'dust-grain': (context, width, height) =>
    paintTexture(context, 'grain', { x: 0, y: 0, width, height }, 1),

  'shade-window': softly('window', {
    soft: 9,
    shape: (context, w, h) => {
      context.fillRect(-60, -60, w + 120, h + 120)
      context.globalCompositeOperation = 'destination-out'
      along(w, h, (left, width) => {
        context.save()
        context.translate(left + width * 0.2, h * 0.24)
        // The sun is low and to one side, so the light leans.
        context.transform(1, -0.2, 0.16, 1, 0, 0)
        const pane = { width: width * 0.27, height: h * 0.2 }
        for (let row = 0; row < 3; row++) {
          for (let column = 0; column < 2; column++) {
            const [x, y] = [column * pane.width * 1.12, row * pane.height * 1.1]
            context.fillRect(x, y, pane.width, pane.height)
          }
        }
        context.restore()
      })
    },
  }),
  'shade-blinds': softly('blinds', {
    soft: 6,
    shape: (context, w, h) => {
      context.fillRect(-60, -60, w + 120, h + 120)
      context.globalCompositeOperation = 'destination-out'
      along(w, h, (left, width) => {
        context.save()
        context.translate(left + width * 0.08, h * 0.16)
        context.transform(1, -0.2, 0.08, 1, 0, 0)
        const pitch = h / 19
        for (let i = 0; i < 15; i++) context.fillRect(0, i * pitch, width * 0.78, pitch * 0.58)
        context.globalCompositeOperation = 'source-over'
        for (const x of [0.16, 0.62]) context.fillRect(width * x, -9, 2.5, pitch * 15 + 9)
        context.restore()
      })
    },
  }),
  'shade-palm': softly(
    'palm',
    {
      soft: 8,
      shape: (context, w, h) =>
        along(w, h, (left, width) => {
          frond(context, left + width * 1.08, h * 0.55, -2.75, h * 0.72, -0.5)
          frond(context, left - width * 0.1, h * 0.95, -0.75, h * 0.6, 0.5)
        }),
    },
    {
      soft: 3.5,
      shape: (context, w, h) =>
        along(w, h, (left, width) => {
          frond(context, left + width * 1.02, -h * 0.06, 2.5, h * 0.86, -0.6)
          frond(context, left + width * 0.62, -h * 0.1, 1.9, h * 0.6, 0.55)
        }),
    },
  ),
  'shade-branch': softly('branch', {
    soft: 7,
    shape: (context, w, h) =>
      along(w, h, (left, width, i) => {
        const random = seeded(77 + i)
        for (const [x, y, turn, size] of [
          [-0.06, 0.1, 0.35, 0.95],
          [1.05, 0.72, 3.5, 0.75],
        ] as const) {
          context.save()
          context.translate(left + width * x, h * y)
          context.rotate(turn)
          twig(context, random, h * size, 2)
          context.restore()
        }
      }),
  }),
  'shade-edges': (context, w, h, [color]) => {
    // Bands along the sides, not one big oval, so a wide one still darkens every edge evenly.
    const reach = Math.min(w, h) * 0.55
    for (const [x0, y0, x1, y1, left, top, width, height] of [
      [0, 0, reach, 0, 0, 0, reach, h],
      [w, 0, w - reach, 0, w - reach, 0, reach, h],
      [0, 0, 0, reach, 0, 0, w, reach],
      [0, h, 0, h - reach, 0, h - reach, w, reach],
    ] as const) {
      const fill = context.createLinearGradient(x0, y0, x1, y1)
      FADE.forEach((amount, i) =>
        fill.addColorStop(i / (FADE.length - 1), withAlpha(color!, amount * 0.75)),
      )
      context.fillStyle = fill
      context.fillRect(left, top, width, height)
    }
  },

  'paper-grain': (context, width, height, colors) => {
    tint(context, width, height, colors)
    paintTexture(context, 'paper', { x: 0, y: 0, width, height }, 1)
    paintTexture(context, 'paper', { x: 0, y: 0, width, height }, 1)
  },
  'paper-crumpled': (context, width, height, colors) => {
    tint(context, width, height, colors)
    // Darkened first, so that the raised parts have something to stand out from.
    context.fillStyle = '#0000001c'
    context.fillRect(0, 0, width, height)
    paintTexture(context, 'crumpled', { x: 0, y: 0, width, height }, 1)
  },
  'paper-folded': (context, w, h, colors) => {
    tint(context, w, h, colors)
    paintTexture(context, 'paper', { x: 0, y: 0, width: w, height: h }, 1)
    const across = Math.max(2, Math.round(w / 180))
    const down = Math.max(2, Math.round(h / 225))
    const panel = { width: w / across, height: h / down }
    const shadeSide = (from: number, to: number, box: [number, number, number, number], dark: number, upright: boolean) => {
      const fill = upright
        ? context.createLinearGradient(from, 0, to, 0)
        : context.createLinearGradient(0, from, 0, to)
      fill.addColorStop(0, withAlpha('#1c1712', dark))
      fill.addColorStop(0.25, withAlpha('#1c1712', dark * 0.45))
      fill.addColorStop(1, withAlpha('#1c1712', 0))
      context.fillStyle = fill
      context.fillRect(...box)
    } // prettier-ignore
    for (let i = 1; i < across; i++) {
      const x = i * panel.width
      const wide = panel.width * 0.5
      // Folded one way and then the other, so the dark side swaps.
      const side = i % 2 ? 1 : -1
      shadeSide(x, x + side * wide, side > 0 ? [x, 0, wide, h] : [x - wide, 0, wide, h], 0.3, true)
      context.fillStyle = '#1c17124d'
      context.fillRect(x - 0.4, 0, 0.8, h)
    }
    for (let i = 1; i < down; i++) {
      const y = i * panel.height
      shadeSide(y, y + panel.height * 0.4, [0, y, w, panel.height * 0.4], 0.24, false)
      context.fillStyle = '#1c17124d'
      context.fillRect(0, y - 0.4, w, 0.8)
    }
  },
  'paper-aged': (context, w, h, colors) => {
    tint(context, w, h, colors)
    paintTexture(context, 'paper', { x: 0, y: 0, width: w, height: h }, 1)
    eachSquare(w, h, 120, 909, (x, y, random) => {
      const size = 20 + random() * 60
      const [cx, cy] = [(x + random() * 120) / w, (y + random() * 120) / h]
      const spot = { x: cx, y: cy, across: size / w, down: size / h, color: '#8a5a22' }
      glows(context, w, h, [{ ...spot, strength: 0.05 + random() * 0.12 }])
    })
    DRAWINGS['shade-edges'](context, w, h, ['#8f6a35'])
  },
}

type Drawn = Pick<OverlayElement, 'overlay' | 'width' | 'height' | 'colors'>

/** Draws with its top left corner at the origin. The library's pictures use this too. */
export function paintOverlay(
  context: CanvasRenderingContext2D,
  { overlay, width, height, colors }: Drawn,
) {
  context.save()
  context.beginPath()
  context.rect(0, 0, width, height)
  context.clip()
  DRAWINGS[overlay]?.(context, width, height, colors)
  context.restore()
}
