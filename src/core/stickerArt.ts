/**
 * The drawings. Each is a function of its size, so tape gets longer and paper gets taller without its
 * pattern stretching. Everything has to stay inside 0 to w and 0 to h, or it will be cut off.
 *
 * Drafts store only a sticker's id. Once the app has users, do not change a drawing or rename it; add a
 * new one.
 */

/** main and second are the sticker's own colours. dark and light shade them, whatever they are. */
export type Paint = 'main' | 'second' | 'dark' | 'light'

export interface PathPart {
  /** SVG path data. */
  path: string
  fill?: Paint
  stroke?: Paint
  /** Thickness of the stroke. */
  line?: number
  opacity?: number
}

export interface TextPart {
  text: string
  /** The middle of the text. */
  x: number
  y: number
  size: number
  font: string
  bold?: boolean
  fill: Paint
  opacity?: number
}

export type Part = PathPart | TextPart

/** What a sticker may write. */
export interface Words {
  /** "7" */
  number: string
  /** "05" */
  day: string
  /** "12" */
  monthNumber: string
  /** "Dec" */
  month: string
  /** "2026" */
  year: string
}

export type StickerCategory =
  'Tape' | 'Paper' | 'Film' | 'Arrows' | 'Dates' | 'Numbers' | 'Doodles' | 'Camera'

export interface Sticker {
  /** Stored in drafts. */
  id: string
  name: string
  category: StickerCategory
  /** Other words people may search for. */
  words: string
  width: number
  height: number
  /** One or two starting colours. */
  colors: string[]
  /**
   * Lets it be made longer or taller freely. The pattern then keeps the scale of its height, or of
   * whichever side has grown less. Without this it keeps its proportions.
   */
  stretch?: 'height' | 'smaller'
  /** Mostly empty, so taps inside it reach what is behind. */
  hollow?: boolean
  /** Starts with a soft shadow. */
  raised?: boolean
  /** Shows a date that can be changed. */
  dated?: boolean
  /** Shows a number that can be changed. */
  numbered?: boolean
  /** A long thin strip: fewer handles, and a Thickness slider. */
  thin?: boolean
  draw: (w: number, h: number, words: Words) => Part[]
}

type Pair = readonly [number, number]

const round = (value: number) => Math.round(value * 100) / 100
const line = (points: Pair[]) => 'M' + points.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')
const shape = (points: Pair[]) => line(points) + 'Z'
const rect = (x: number, y: number, w: number, h: number) =>
  `M${round(x)} ${round(y)}h${round(w)}v${round(h)}h${round(-w)}Z`
const circle = (x: number, y: number, r: number) =>
  `M${round(x - r)} ${round(y)}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`
const rounded = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - r * 2}a${r} ${r} 0 0 1 ${r} ${r}v${h - r * 2}a${r} ${r} 0 0 1 ${-r} ${r}` +
  `h${r * 2 - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${r * 2 - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`
/** Cuts an opening out of a shape it is in the same path as, because it runs the other way round. */
const opening = (x: number, y: number, w: number, h: number, r: number) =>
  `M${round(x + r)} ${round(y)}a${r} ${r} 0 0 0 ${-r} ${r}v${round(h - r * 2)}a${r} ${r} 0 0 0 ${r} ${r}` +
  `h${round(w - r * 2)}a${r} ${r} 0 0 0 ${r} ${-r}v${round(r * 2 - h)}a${r} ${r} 0 0 0 ${-r} ${-r}Z`
const every = (from: number, to: number, step: number) =>
  Array.from(
    { length: Math.max(0, Math.floor((to - from) / step + 1e-6) + 1) },
    (_, i) => from + i * step,
  )

/** 0 to 1, and the same every time, so an edge never changes between the editor and the export. */
const jitter = (n: number) => {
  const value = Math.sin(n * 91.7 + 47.3) * 24634.6345
  return value - Math.floor(value)
}

/** Points along a side, wandering inwards by up to `depth`. */
function ragged(length: number, step: number, depth: number, seed: number): Pair[] {
  const count = Math.max(3, Math.round(length / step))
  return Array.from({ length: count + 1 }, (_, i) => {
    const wave = 0.5 + 0.5 * Math.sin((i + seed) * 0.8)
    return [(i / count) * length, (0.6 * wave + 0.4 * jitter(i + seed)) * depth] as const
  })
}

/** A sheet with the named sides torn, `edge` in from its box. */
function sheet(w: number, h: number, torn: string, depth: number, edge = 0): Pair[] {
  const side = (name: string, length: number, seed: number): Pair[] =>
    torn.includes(name) ? ragged(length, 4, depth, seed) : [[0, 0], [length, 0]] // prettier-ignore
  const [right, bottom] = [w - edge, h - edge]
  const [across, down] = [w - edge * 2, h - edge * 2]
  return [
    ...side('t', across, 3).map(([a, d]): Pair => [edge + a, edge + d]),
    ...side('r', down, 71).map(([a, d]): Pair => [right - d, edge + a]),
    ...side('b', across, 139).map(([a, d]): Pair => [right - a, bottom - d]),
    ...side('l', down, 211).map(([a, d]): Pair => [edge + d, bottom - a]),
  ]
}

/** Tape cut on a toothed blade. */
function toothed(w: number, h: number): Pair[] {
  const teeth = 6
  const at = (i: number) => (i / (teeth * 2)) * h
  const points = Array.from({ length: teeth * 2 + 1 }, (_, i) => i)
  return [
    ...points.map((i): Pair => [w - (i % 2 ? 0 : 3), at(i)]),
    ...points.map((i): Pair => [i % 2 ? 0 : 3, h - at(i)]),
  ]
}

const tapeEdges = (w: number, h: number): Part[] => [
  { path: rect(3, 0, w - 6, 1.2), fill: 'light', opacity: 0.35 },
  { path: rect(3, h - 1.2, w - 6, 1.2), fill: 'dark', opacity: 0.1 },
]

const ink = (path: string, thickness: number): PathPart => ({
  path,
  stroke: 'main',
  line: thickness,
})

/** Which bars of a seven-bar digit are lit: top, both upper sides, middle, both lower sides, bottom. */
const LIT: Record<string, string> = {
  0: '1110111',
  1: '0010010',
  2: '1011101',
  3: '1011011',
  4: '0111010',
  5: '1101011',
  6: '1101111',
  7: '1010010',
  8: '1111111',
  9: '1111011',
}

function digit(value: string, x: number, y: number, w: number, h: number): string {
  const middle = y + h / 2
  const gap = 1.1
  const bars: [Pair, Pair][] = [
    [[x + gap, y], [x + w - gap, y]],
    [[x, y + gap], [x, middle - gap]],
    [[x + w, y + gap], [x + w, middle - gap]],
    [[x + gap, middle], [x + w - gap, middle]],
    [[x, middle + gap], [x, y + h - gap]],
    [[x + w, middle + gap], [x + w, y + h - gap]],
    [[x + gap, y + h], [x + w - gap, y + h]],
  ] // prettier-ignore
  return bars.map(([from, to], i) => (LIT[value]![i] === '1' ? line([from, to]) : '')).join('')
}

/** Makes long numbers smaller, so they stay inside. `wide` is the width of a digit at size 1. */
const fitted = (number: string, size: number, room: number, wide: number) =>
  Math.min(size, round(room / (number.length * wide)))

/** The holes along film, eight to a picture as on real 35 mm film. */
const perforations = (w: number, pictures: number, y: number, h: number) => {
  const step = w / (pictures * 8)
  return every(step * 0.25, w - step * 0.5, step)
    .map((x) => opening(x, y, step * 0.5, h, 1))
    .join('')
}

const star = (x: number, y: number, tips: number, outer: number, inner: number) =>
  shape(
    Array.from({ length: tips * 2 }, (_, i): Pair => {
      const angle = (i / tips) * Math.PI - Math.PI / 2
      const radius = i % 2 ? inner : outer
      return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]
    }),
  )

/** A four-pointed glint with hollow sides. */
const glint = (x: number, y: number, r: number) =>
  `M${x} ${y - r}Q${x + r * 0.12} ${y - r * 0.12} ${x + r} ${y}Q${x + r * 0.12} ${y + r * 0.12} ${x} ${y + r}` +
  `Q${x - r * 0.12} ${y + r * 0.12} ${x - r} ${y}Q${x - r * 0.12} ${y - r * 0.12} ${x} ${y - r}Z`

export const STICKERS: Sticker[] = [
  // Tape
  {
    id: 'tape-plain',
    name: 'Washi tape',
    category: 'Tape',
    words: 'strip masking sticky',
    ...{ width: 130, height: 28, colors: ['#e9d08b'], stretch: 'height', thin: true },
    draw: (w, h) => [
      { path: shape(toothed(w, h)), fill: 'main', opacity: 0.88 },
      ...tapeEdges(w, h),
    ],
  },
  {
    id: 'tape-stripes',
    name: 'Striped tape',
    category: 'Tape',
    words: 'strip washi lines candy',
    ...{ width: 130, height: 28, colors: ['#f3b9ae', '#ffffff'], stretch: 'height', thin: true },
    draw: (w, h) => [
      { path: shape(toothed(w, h)), fill: 'main', opacity: 0.9 },
      {
        path: every(4, w - h * 0.6 - 9, 12)
          .map((x) =>
            shape([
              [x + h * 0.6, 0],
              [x + h * 0.6 + 5, 0],
              [x + 5, h],
              [x, h],
            ]),
          ) // prettier-ignore
          .join(''),
        fill: 'second',
        opacity: 0.8,
      },
      ...tapeEdges(w, h),
    ],
  },
  {
    id: 'tape-dots',
    name: 'Dotted tape',
    category: 'Tape',
    words: 'strip washi spots polka',
    ...{ width: 130, height: 28, colors: ['#9dbfa9', '#ffffff'], stretch: 'height', thin: true },
    draw: (w, h) => [
      { path: shape(toothed(w, h)), fill: 'main', opacity: 0.9 },
      {
        path: every(10, w - 8, 7)
          .map((x, i) => circle(x, h * (i % 2 ? 0.7 : 0.3), 2.1))
          .join(''),
        fill: 'second',
        opacity: 0.85,
      },
      ...tapeEdges(w, h),
    ],
  },
  {
    id: 'tape-check',
    name: 'Checked tape',
    category: 'Tape',
    words: 'strip washi gingham squares picnic',
    ...{ width: 130, height: 28, colors: ['#ffffff', '#5b82b8'], stretch: 'height', thin: true },
    draw: (w, h) => [
      { path: shape(toothed(w, h)), fill: 'main', opacity: 0.92 },
      {
        path: every(4, w - 3 - h / 4, h / 2)
          .map((x) => rect(x, 0, h / 4, h))
          .join(''),
        fill: 'second',
        opacity: 0.4,
      },
      {
        path: rect(3, h / 8, w - 6, h / 4) + rect(3, h * 0.625, w - 6, h / 4),
        fill: 'second',
        opacity: 0.4,
      },
      ...tapeEdges(w, h),
    ],
  },
  {
    id: 'tape-clear',
    name: 'Clear tape',
    category: 'Tape',
    words: 'strip sellotape transparent see-through',
    ...{ width: 120, height: 30, colors: ['#f2efe2'], stretch: 'height', thin: true },
    draw: (w, h) => [
      { path: shape(toothed(w, h)), fill: 'main', opacity: 0.45 },
      { path: rect(3, h * 0.22, w - 6, h * 0.1), fill: 'light', opacity: 0.35 },
      { path: rect(3, h * 0.6, w - 6, h * 0.05), fill: 'light', opacity: 0.3 },
      { path: line([[3, 0.4], [w - 3, 0.4]]), stroke: 'dark', line: 0.8, opacity: 0.12 }, // prettier-ignore
      { path: line([[3, h - 0.4], [w - 3, h - 0.4]]), stroke: 'dark', line: 0.8, opacity: 0.18 }, // prettier-ignore
    ],
  },

  // Paper
  {
    id: 'paper-torn',
    name: 'Torn paper',
    category: 'Paper',
    words: 'ripped scrap card note',
    ...{ width: 170, height: 110, colors: ['#f4ead6'], stretch: 'smaller', raised: true },
    draw: (w, h) => [
      // Paper is white inside, so a tear has a pale rim.
      { path: shape(sheet(w, h, 'trbl', 4)), fill: 'main' },
      { path: shape(sheet(w, h, 'trbl', 4)), fill: 'light', opacity: 0.6 },
      { path: shape(sheet(w, h, 'trbl', 5, 2.5)), fill: 'main' },
    ],
  },
  {
    id: 'paper-note',
    name: 'Sticky note',
    category: 'Paper',
    words: 'post memo reminder square',
    ...{ width: 120, height: 120, colors: ['#f7e27a'], stretch: 'smaller', raised: true },
    draw: (w, h) => {
      const fold = 20
      return [
        { path: shape([[0, 0], [w, 0], [w, h - fold], [w - fold, h], [0, h]]), fill: 'main' }, // prettier-ignore
        { path: rect(0, 0, w, 18), fill: 'dark', opacity: 0.05 },
        { path: shape([[w, h - fold], [w - fold, h], [w - fold - 1, h - fold - 1]]), fill: 'main' }, // prettier-ignore
        { path: shape([[w, h - fold], [w - fold, h], [w - fold - 1, h - fold - 1]]), fill: 'dark', opacity: 0.16 }, // prettier-ignore
      ]
    },
  },
  {
    id: 'paper-lined',
    name: 'Notebook page',
    category: 'Paper',
    words: 'lined ruled school diary journal',
    ...{
      width: 140,
      height: 180,
      colors: ['#ffffff', '#8fb4e8'],
      stretch: 'smaller',
      raised: true,
    },
    draw: (w, h) => [
      { path: shape(sheet(w, h, 'l', 5)), fill: 'main' },
      {
        path: every(26, h - 8, 13).map((y) => line([[7, y], [w, y]])).join(''), // prettier-ignore
        stroke: 'second',
        line: 0.8,
        opacity: 0.8,
      },
      { path: line([[26, 0], [26, h]]), stroke: 'dark', line: 0.8, opacity: 0.25 }, // prettier-ignore
      { path: every(16, h - 8, 26).map((y) => circle(15, y, 3)).join(''), fill: 'dark', opacity: 0.22 }, // prettier-ignore
    ],
  },
  {
    id: 'paper-grid',
    name: 'Graph paper',
    category: 'Paper',
    words: 'grid squares maths torn',
    ...{
      width: 150,
      height: 130,
      colors: ['#fbf8ef', '#a9bfca'],
      stretch: 'smaller',
      raised: true,
    },
    draw: (w, h) => [
      { path: shape(sheet(w, h, 'b', 6)), fill: 'main' },
      {
        path:
          every(10, w - 5, 10).map((x) => line([[x, 0], [x, h - 6]])).join('') +
          every(10, h - 8, 10).map((y) => line([[0, y], [w, y]])).join(''), // prettier-ignore
        stroke: 'second',
        line: 0.6,
        opacity: 0.75,
      },
    ],
  },
  {
    id: 'paper-tag',
    name: 'Label tag',
    category: 'Paper',
    words: 'price gift luggage string hole',
    ...{ width: 150, height: 60, colors: ['#d9b98c'], stretch: 'height', raised: true },
    draw: (w, h) => {
      const hole = `M23 ${h / 2 - 4.5}a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0 -9Z`
      return [
        { path: shape([[16, 0], [w, 0], [w, h], [16, h], [0, h - 17], [0, 17]]) + hole, fill: 'main' }, // prettier-ignore
        { path: circle(23, h / 2, 7), stroke: 'light', line: 3, opacity: 0.7 },
        { path: rect(38, 5, w - 43, h - 10), stroke: 'dark', line: 0.8, opacity: 0.25 },
      ]
    },
  },
  {
    id: 'paper-ticket',
    name: 'Ticket',
    category: 'Paper',
    words: 'cinema concert travel stub admit',
    ...{ width: 160, height: 70, colors: ['#d8614c'], stretch: 'height', raised: true },
    draw: (w, h) => {
      const bite = 8
      const stub = w - 44
      return [
        {
          path:
            `M0 0H${round(stub - bite)}a${bite} ${bite} 0 0 0 ${bite * 2} 0H${round(w)}V${h}` +
            `H${round(stub + bite)}a${bite} ${bite} 0 0 0 ${-bite * 2} 0H0Z`,
          fill: 'main',
        },
        { path: rect(6, 6, stub - 18, h - 12), stroke: 'light', line: 1.2, opacity: 0.7 },
        {
          path: every(13, h - 14, 6).map((y) => line([[stub, y], [stub, y + 2.5]])).join(''), // prettier-ignore
          stroke: 'light',
          line: 1.4,
          opacity: 0.8,
        },
        {
          path: [0, 3, 5, 9, 11, 14, 18].map((x) => rect(w - 30 + x, 14, x % 2 ? 1 : 2, h - 28)).join(''), // prettier-ignore
          fill: 'light',
          opacity: 0.85,
        },
      ]
    },
  },

  // Film. The pictures and holes are real openings, so photos behind show through.
  {
    id: 'film-strip',
    name: 'Film strip',
    category: 'Film',
    words: 'negative 35mm analog frames cinema roll photos',
    ...{ width: 228, height: 100, colors: ['#1b1714', '#f0a63c'], stretch: 'height', hollow: true },
    draw: (w, h) => {
      const pictures = Math.max(1, Math.round(w / 76))
      const step = w / pictures
      const windows = every(0, pictures - 1, 1).map((i) => opening(i * step + 3, 22, step - 6, h - 44, 2)) // prettier-ignore
      const holes = perforations(w, pictures, 11, 7) + perforations(w, pictures, h - 18, 7)
      return [
        { path: rect(0, 0, w, h) + windows.join('') + holes, fill: 'main' },
        ...every(0, pictures - 1, 1).flatMap((i) =>
          [String(i + 1), `${i + 1}A`].map((text, j): Part => ({
            ...{ text, x: round((i + 0.25 + j * 0.5) * step), y: j ? h - 5 : 5.8, size: 7 },
            ...{ font: 'Schibsted Grotesk Variable', bold: true, fill: 'second' },
          })),
        ),
      ]
    },
  },
  {
    id: 'film-edge',
    name: 'Film edge',
    category: 'Film',
    words: 'negative 35mm analog holes border strip cinema',
    ...{ width: 190, height: 22, colors: ['#1b1714'], stretch: 'height', thin: true },
    draw: (w, h) => {
      const holes = perforations(w, Math.max(1, Math.round((w / 95) * 8) / 8), 6, h - 12)
      return [{ path: rect(0, 0, w, h) + holes, fill: 'main' }]
    },
  },
  {
    id: 'film-slide',
    name: 'Slide mount',
    category: 'Film',
    words: 'negative 35mm analog frame transparency projector photo',
    ...{ width: 130, height: 130, colors: ['#f7f4ec', '#c8321f'], hollow: true, raised: true },
    draw: (w, h) => [
      { path: rounded(0, 0, w, h, 6) + opening(17, 33, 96, 64, 4), fill: 'main' },
      { path: rounded(15, 31, 100, 68, 5), stroke: 'dark', line: 1, opacity: 0.18 },
      { path: circle(20, 115, 4.5), fill: 'second' },
      { path: line([[32, 115], [80, 115]]) + line([[17, 17], [60, 17]]), stroke: 'dark', line: 1.4, opacity: 0.3 }, // prettier-ignore
    ],
  },
  {
    id: 'film-roll',
    name: 'Film roll',
    category: 'Film',
    words: 'canister cartridge 35mm analog camera',
    ...{ width: 130, height: 92, colors: ['#f0a63c', '#1b1714'] },
    draw: () => [
      { path: rect(50, 17, 78, 64) + [21, 72].flatMap((y) => [58, 68, 78, 88, 98, 108, 118].map((x) => opening(x, y, 5, 5, 1))).join(''), fill: 'second' }, // prettier-ignore
      { path: rounded(20, 1, 18, 12, 2) + rounded(2, 8, 54, 9, 3) + rounded(2, 81, 54, 9, 3), fill: 'second' }, // prettier-ignore
      { path: rect(5, 17, 48, 64), fill: 'main' },
      { path: rect(5, 17, 8, 64) + rect(46, 17, 7, 64), fill: 'dark', opacity: 0.12 },
      { path: rect(17, 17, 5, 64), fill: 'light', opacity: 0.35 },
      { text: '400', x: 34, y: 50, size: 22, font: 'Anton', fill: 'second' },
    ],
  },
  {
    id: 'film-countdown',
    name: 'Film countdown',
    category: 'Film',
    words: 'leader cinema movie old number timer intro',
    ...{ width: 150, height: 112, colors: ['#e9e2d0', '#1b1714'], numbered: true },
    draw: (w, h, { number }) => [
      { path: rounded(0, 0, w, h, 5), fill: 'main' },
      { path: `M75 56V1H${w - 5}A5 5 0 0 1 ${w} 6V56Z`, fill: 'second', opacity: 0.16 },
      { path: line([[1, 56], [w - 1, 56]]) + line([[75, 1], [75, h - 1]]), stroke: 'second', line: 1.2, opacity: 0.6 }, // prettier-ignore
      { path: circle(75, 56, 48) + circle(75, 56, 41), stroke: 'second', line: 2, opacity: 0.75 },
      { text: number, x: 75, y: 64, size: fitted(number, 62, 70, 0.48), font: 'Anton', fill: 'second' }, // prettier-ignore
    ],
  },

  // Arrows
  {
    id: 'arrow-curve',
    name: 'Curved arrow',
    category: 'Arrows',
    words: 'pointer drawn swoop',
    ...{ width: 110, height: 76, colors: ['#15181a'] },
    draw: () => [ink('M6 10C10 48 48 66 98 58M80 44Q92 52 101 58Q90 63 83 71', 4.5)],
  },
  {
    id: 'arrow-loop',
    name: 'Loop arrow',
    category: 'Arrows',
    words: 'pointer drawn curl swirl',
    ...{ width: 130, height: 72, colors: ['#15181a'] },
    draw: () => [
      ink(
        'M5 50C22 62 54 60 66 36C74 18 62 6 52 14C42 24 54 50 80 50C96 50 108 44 120 34M104 30Q114 30 122 32Q121 42 119 51',
        4,
      ),
    ],
  },
  {
    id: 'arrow-straight',
    name: 'Hand-drawn arrow',
    category: 'Arrows',
    words: 'pointer line sketch right',
    ...{ width: 130, height: 44, colors: ['#15181a'] },
    draw: () => [ink('M5 24C36 18 82 26 122 21M102 6Q114 16 124 21Q112 28 105 39', 4.5)],
  },
  {
    id: 'arrow-bold',
    name: 'Block arrow',
    category: 'Arrows',
    words: 'pointer solid thick right next',
    ...{ width: 110, height: 70, colors: ['#c8321f'], stretch: 'height' },
    draw: (w) => [
      {
        path: shape([[2, 22], [w - 40, 22], [w - 40, 3], [w - 2, 35], [w - 40, 67], [w - 40, 48], [2, 48]]), // prettier-ignore
        fill: 'main',
      },
    ],
  },
  {
    id: 'arrow-swipe',
    name: 'Swipe arrows',
    category: 'Arrows',
    words: 'next slide chevrons right more',
    ...{ width: 92, height: 44, colors: ['#15181a'] },
    draw: () =>
      [0, 28, 56].map((x, i) => ({
        ...ink(`M${x + 6} 5L${x + 24} 22L${x + 6} 39`, 6),
        opacity: [0.35, 0.65, 1][i],
      })),
  },

  // Dates
  {
    id: 'date-camera',
    name: 'Camera date',
    category: 'Dates',
    words: 'film stamp digital orange disposable numbers time',
    ...{ width: 116, height: 26, colors: ['#ff8b2e'], dated: true },
    draw: (_w, _h, { day, monthNumber, year }) => {
      const numbers = [year.slice(2), monthNumber, day]
      const path = numbers
        .map((pair, i) =>
          [...pair].map((value, j) => digit(value, 12 + i * 37 + j * 14, 4, 9, 18)).join(''),
        )
        .join('')
      return [
        { path: path + 'M6 3L4.5 7', stroke: 'main', line: 5, opacity: 0.22 },
        { path: path + 'M6 3L4.5 7', stroke: 'main', line: 2.4 },
      ]
    },
  },
  {
    id: 'date-calendar',
    name: 'Calendar page',
    category: 'Dates',
    words: 'day month numbers planner',
    ...{ width: 90, height: 98, colors: ['#ffffff', '#c8321f'], dated: true, raised: true },
    draw: (w, h, { day, month }) => [
      { path: rounded(0, 0, w, h, 8), fill: 'main' },
      { path: `M0 30V8a8 8 0 0 1 8 -8H${w - 8}a8 8 0 0 1 8 8V30Z`, fill: 'second' },
      { text: month.toUpperCase(), x: w / 2, y: 16, size: 17, font: 'Schibsted Grotesk Variable', bold: true, fill: 'light' }, // prettier-ignore
      { text: String(Number(day)), x: w / 2, y: 64, size: 46, font: 'Anton', fill: 'dark' },
    ],
  },
  {
    id: 'date-postmark',
    name: 'Postmark',
    category: 'Dates',
    words: 'stamp post travel letter ink numbers',
    ...{ width: 150, height: 90, colors: ['#46598a'], dated: true },
    draw: (_w, _h, { day, month, year }) => [
      { ...ink(circle(45, 45, 42), 2.2), opacity: 0.85 },
      { ...ink(circle(45, 45, 29), 1.2), opacity: 0.85 },
      {
        ...ink(
          [20, 33, 46, 59, 72]
            .map((y) => `M${y === 46 ? 89 : 86} ${y}q7.5 -6 15 0t15 0t15 0t15 0`)
            .join(''),
          2,
        ),
        opacity: 0.8,
      },
      { text: `${Number(day)} ${month.toUpperCase()}`, x: 45, y: 40, size: 14, font: 'Courier Prime', fill: 'main' }, // prettier-ignore
      { text: year, x: 45, y: 54, size: 14, font: 'Courier Prime', fill: 'main' },
      { path: star(45, 9.5, 5, 4.5, 2) + star(45, 80.5, 5, 4.5, 2), fill: 'main', opacity: 0.85 },
    ],
  },
  {
    id: 'date-written',
    name: 'Written date',
    category: 'Dates',
    words: 'handwriting script diary numbers',
    ...{ width: 120, height: 56, colors: ['#15181a'], dated: true },
    draw: (_w, _h, { day, month, year }) => [
      { text: `${Number(day)} ${month} ’${year.slice(2)}`, x: 60, y: 25, size: 30, font: 'Caveat', fill: 'main' }, // prettier-ignore
      ink('M10 47C40 42 80 45 110 41', 2.6),
    ],
  },

  // Numbers
  {
    id: 'number-big',
    name: 'Big number',
    category: 'Numbers',
    words: 'plain count list step bold digit',
    ...{ width: 80, height: 92, colors: ['#15181a'], numbered: true },
    draw: (w, h, { number }) => [
      { text: number, x: w / 2, y: h / 2 + 11, size: fitted(number, 82, 76, 0.48), font: 'Anton', fill: 'main' }, // prettier-ignore
    ],
  },
  {
    id: 'number-disc',
    name: 'Number circle',
    category: 'Numbers',
    words: 'count list step round badge digit',
    ...{ width: 72, height: 72, colors: ['#c8321f', '#ffffff'], numbered: true },
    draw: (_w, _h, { number }) => [
      { path: circle(36, 36, 35), fill: 'main' },
      { text: number, x: 36, y: 38, size: fitted(number, 42, 52, 0.62), font: 'Schibsted Grotesk Variable', bold: true, fill: 'second' }, // prettier-ignore
    ],
  },
  {
    id: 'number-ringed',
    name: 'Ringed number',
    category: 'Numbers',
    words: 'count list step handwriting drawn scribble digit',
    ...{ width: 92, height: 84, colors: ['#15181a', '#c8321f'], numbered: true },
    draw: (_w, _h, { number }) => [
      { text: number, x: 43, y: 43, size: fitted(number, 62, 58, 0.46), font: 'Caveat', bold: true, fill: 'main' }, // prettier-ignore
      {
        path: 'M62 7C34 -1 5 16 4 42C3 68 28 81 50 80C74 79 89 62 88 40C87 18 66 5 38 8',
        stroke: 'second',
        line: 3,
      },
    ],
  },
  {
    id: 'number-typed',
    name: 'Typed number',
    category: 'Numbers',
    words: 'count list typewriter label no digit',
    ...{ width: 104, height: 44, colors: ['#ffffff', '#15181a'], numbered: true, raised: true },
    draw: (w, h, { number }) => [
      { path: rect(0, 0, w, h), fill: 'main' },
      { path: rect(4, 4, w - 8, h - 8), stroke: 'second', line: 1 },
      { text: `No. ${number}`, x: w / 2, y: h / 2 + 1.5, size: number.length > 2 ? 19 : 24, font: 'Courier Prime', bold: true, fill: 'second' }, // prettier-ignore
    ],
  },
  {
    id: 'number-burst',
    name: 'Number burst',
    category: 'Numbers',
    words: 'count list step star badge sale digit',
    ...{ width: 96, height: 96, colors: ['#f7e27a', '#15181a'], numbered: true },
    draw: (_w, _h, { number }) => [
      { path: star(48, 48, 14, 47, 38), fill: 'main' },
      { text: number, x: 48, y: 54, size: fitted(number, 46, 58, 0.48), font: 'Anton', fill: 'second' }, // prettier-ignore
    ],
  },
  {
    id: 'number-digital',
    name: 'Digital number',
    category: 'Numbers',
    words: 'count counter clock score timer screen digit',
    ...{ width: 100, height: 56, colors: ['#ff8b2e', '#1b1714'], numbered: true },
    draw: (w, h, { number }) => {
      // A 1 lights only the right side of its place, so make up for the gap.
      const gap = number.startsWith('1') ? 9 : 0
      const start = w / 2 - (number.length * 27 - 9 + gap) / 2
      const lit = [...number].map((value, i) => digit(value, start + i * 27, 11, 18, 34)).join('')
      return [
        { path: rounded(0, 0, w, h, 7), fill: 'second' },
        { path: lit, stroke: 'main', line: 8, opacity: 0.2 },
        { path: lit, stroke: 'main', line: 3.8 },
      ]
    },
  },

  // Doodles
  {
    id: 'doodle-sparkles',
    name: 'Sparkles',
    category: 'Doodles',
    words: 'shine glitter magic stars twinkle',
    ...{ width: 90, height: 90, colors: ['#f0a63c'] },
    draw: () => [{ path: glint(38, 50, 36) + glint(73, 19, 16) + glint(76, 74, 11), fill: 'main' }],
  },
  {
    id: 'doodle-heart',
    name: 'Heart',
    category: 'Doodles',
    words: 'love like valentine',
    ...{ width: 84, height: 76, colors: ['#d8455a'] },
    draw: () => [
      {
        path: 'M42 73C14 53 2 38 2 23C2 10 11 2 22 2C31 2 38 8 42 16C46 8 53 2 62 2C73 2 82 10 82 23C82 38 70 53 42 73Z',
        fill: 'main',
      },
      { path: 'M14 26C13 18 17 13 23 12', stroke: 'light', line: 4.5, opacity: 0.6 },
    ],
  },
  {
    id: 'doodle-star',
    name: 'Star',
    category: 'Doodles',
    words: 'favourite sketch outline',
    ...{ width: 86, height: 84, colors: ['#15181a'] },
    draw: () => [ink('M20 78L43 5L66 77L5 32L80 31L18 79', 4)],
  },
  {
    id: 'doodle-circle',
    name: 'Scribble circle',
    category: 'Doodles',
    words: 'ring highlight round mark oval',
    ...{ width: 150, height: 96, colors: ['#c8321f'], hollow: true },
    draw: () => [
      ink(
        'M104 9C62 0 8 16 5 48C2 80 52 93 92 89C128 85 147 66 144 43C140 18 92 4 46 14C30 18 18 25 12 34',
        3.6,
      ),
    ],
  },
  {
    id: 'doodle-underline',
    name: 'Underline',
    category: 'Doodles',
    words: 'line stroke highlight emphasis squiggle',
    ...{ width: 150, height: 26, colors: ['#c8321f'] },
    draw: () => [ink('M5 9C52 4 104 4 144 7C98 9 54 13 30 21C64 16 96 16 118 19', 3.6)],
  },
  {
    id: 'doodle-burst',
    name: 'Burst',
    category: 'Doodles',
    words: 'badge explosion sale new circle seal',
    ...{ width: 100, height: 100, colors: ['#f7e27a'] },
    draw: () => [{ path: star(50, 50, 16, 49, 39), fill: 'main' }],
  },

  // Camera and phone
  {
    id: 'camera-frame',
    name: 'Viewfinder',
    category: 'Camera',
    words: 'focus corners recording screen video',
    ...{ width: 180, height: 200, colors: ['#ffffff'], stretch: 'smaller', hollow: true },
    draw: (w, h) => {
      const [arm, e] = [24, 2]
      const [r, b] = [w - e, h - e]
      return [
        ink(
          line([[e, e + arm], [e, e], [e + arm, e]]) +
            line([[r - arm, e], [r, e], [r, e + arm]]) +
            line([[r, b - arm], [r, b], [r - arm, b]]) +
            line([[e + arm, b], [e, b], [e, b - arm]]) +
            line([[w / 2 - 7, h / 2], [w / 2 + 7, h / 2]]) +
            line([[w / 2, h / 2 - 7], [w / 2, h / 2 + 7]]), // prettier-ignore
          2.4,
        ),
      ]
    },
  },
  {
    id: 'camera-rec',
    name: 'Recording',
    category: 'Camera',
    words: 'rec video red dot live film',
    ...{ width: 78, height: 30, colors: ['#ffffff', '#e0342b'] },
    draw: () => [
      { path: circle(14, 15, 7), fill: 'second' },
      { text: 'REC', x: 51, y: 16, size: 22, font: 'Schibsted Grotesk Variable', bold: true, fill: 'main' }, // prettier-ignore
    ],
  },
  {
    id: 'camera-play',
    name: 'Play button',
    category: 'Camera',
    words: 'video music start triangle',
    ...{ width: 80, height: 80, colors: ['#ffffff', '#15181a'] },
    draw: () => [
      { path: circle(40, 40, 39), fill: 'main', opacity: 0.92 },
      {
        path: 'M32 24.5Q32 22 34.5 23.2L58 38Q61 40 58 42L34.5 56.8Q32 58 32 55.5Z',
        fill: 'second',
      },
    ],
  },
  {
    id: 'camera-pin',
    name: 'Location pin',
    category: 'Camera',
    words: 'map place travel marker where',
    ...{ width: 60, height: 80, colors: ['#e0342b', '#ffffff'] },
    draw: () => [
      { path: 'M30 78C16 56 3 44 3 29A27 27 0 0 1 57 29C57 44 44 56 30 78Z', fill: 'main' },
      { path: circle(30, 29, 10.5), fill: 'second' },
    ],
  },
  {
    id: 'camera-chat',
    name: 'Message bubble',
    category: 'Camera',
    words: 'chat speech text talk comment',
    ...{ width: 150, height: 66, colors: ['#3d8bf2'], stretch: 'smaller' },
    draw: (w, h) => {
      const bottom = h - 8
      return [
        {
          path:
            rounded(1, 1, w - 8, bottom - 1, 20) +
            `M${w - 27} ${bottom - 20}H${w - 7}Q${w - 8} ${bottom - 2} ${w - 1} ${h - 2}Q${w - 16} ${h} ${w - 27} ${bottom - 2}Z`,
          fill: 'main',
        },
      ]
    },
  },
  // Fasteners
  {
    id: 'pin-paperclip',
    name: 'Paperclip',
    category: 'Paper',
    words: 'clip metal office hold',
    ...{ width: 40, height: 100, colors: ['#8f979e'] },
    draw: () => [ink('M11 96V25a9 9 0 0 1 18 0v52a7 7 0 0 1-14 0V32', 4.5)],
  },
  {
    id: 'pin-pushpin',
    name: 'Pushpin',
    category: 'Paper',
    words: 'pin thumbtack tack board',
    ...{ width: 64, height: 64, colors: ['#d7263d', '#9aa3a8'] },
    draw: () => [
      { path: 'M29 38h6l1.5 21h-9Z', fill: 'second' },
      { path: 'M13 36V17a6 6 0 0 1 6-6h26a6 6 0 0 1 6 6v19Z', fill: 'main' },
      { path: rect(13, 33, 38, 3), fill: 'dark', opacity: 0.25 },
      { path: rounded(19, 13, 26, 5, 2.5), fill: 'light', opacity: 0.7 },
    ],
  },
  {
    id: 'pin-staple',
    name: 'Staple',
    category: 'Paper',
    words: 'metal join office small',
    ...{ width: 56, height: 22, colors: ['#6b7178'] },
    draw: () => [
      ink('M10 18V9a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v9', 3.5),
      { path: 'M8 20h40', stroke: 'dark', line: 1.2, opacity: 0.35 },
    ],
  },
]
