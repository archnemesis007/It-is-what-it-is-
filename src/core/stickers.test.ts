import { describe, expect, it } from 'vitest'
import { STICKERS } from './stickerArt'
import {
  drawSticker,
  findSticker,
  searchStickers,
  STICKER_CATEGORIES,
  stickerFonts,
  today,
} from './stickers'

const pathOf = (
  id: string,
  width: number,
  height: number,
  date: string | null = '2026-12-05',
  number: number | null = null,
) => drawSticker({ sticker: id, width, height, date, number })!

describe('the sticker library', () => {
  it('has something in every category, each with its own id and name', () => {
    expect(new Set(STICKERS.map(({ category }) => category))).toEqual(new Set(STICKER_CATEGORIES))
    expect(new Set(STICKERS.map(({ id }) => id)).size).toBe(STICKERS.length)
    expect(new Set(STICKERS.map(({ name }) => name)).size).toBe(STICKERS.length)
  })

  it.each(STICKERS.map((sticker) => [sticker.id, sticker] as const))('%s draws', (id, sticker) => {
    const { parts } = pathOf(id, sticker.width, sticker.height)
    expect(parts.length).toBeGreaterThan(0)
    expect(JSON.stringify(parts)).not.toMatch(/NaN|undefined|null|Infinity/)
    // A colour nobody can change, or a picker that does nothing, would be a mistake.
    const used = new Set(
      parts.flatMap((part) => [part.fill, 'path' in part ? part.stroke : undefined]),
    )
    expect(used.has('main')).toBe(true)
    expect(used.has('second')).toBe(sticker.colors.length === 2)
  })

  it('finds stickers by the start of any word', () => {
    const names = (query: string) => searchStickers(query, null).map(({ name }) => name)
    expect(names('wash str')).toEqual(['Washi tape', 'Striped tape', 'Dotted tape', 'Checked tape'])
    expect(names('GINGHAM')).toEqual(['Checked tape'])
    expect(names('zzz')).toEqual([])
    expect(searchStickers('', 'Dates').every(({ dated }) => dated)).toBe(true)
  })
})

it('makes tape longer without stretching its pattern', () => {
  const tape = findSticker('tape-dots')!
  const short = pathOf(tape.id, tape.width, tape.height)
  const long = pathOf(tape.id, tape.width * 3, tape.height)
  expect([long.scaleX, long.scaleY]).toEqual([1, 1])
  expect(long.parts.length).toBe(short.parts.length)
  expect(JSON.stringify(long.parts).length).toBeGreaterThan(JSON.stringify(short.parts).length)
  // Twice the size all round is the same drawing, only bigger.
  const double = pathOf(tape.id, tape.width * 2, tape.height * 2)
  expect(double).toEqual({ parts: short.parts, scaleX: 2, scaleY: 2 })
})

it('writes the date it is given', () => {
  const texts = pathOf('date-calendar', 90, 98).parts.flatMap((part) =>
    'text' in part ? part.text : [],
  )
  expect(texts).toEqual(['DEC', '5'])
  expect(today(new Date(2026, 2, 7))).toBe('2026-03-07')
  expect(
    stickerFonts({ sticker: 'date-written', width: 9, height: 9, date: null, number: null }),
  ).toEqual(['Caveat'])
})

it('ignores stickers it does not know', () => {
  expect(
    drawSticker({ sticker: 'from-the-future', width: 9, height: 9, date: null, number: null }),
  ).toBeNull()
})

it('writes the number it is given, smaller when it is long, and never outside', () => {
  const textOf = (id: string, number: number) => {
    const { width, height } = findSticker(id)!
    const { parts } = pathOf(id, width, height, null, number)
    return parts.flatMap((part) => ('text' in part ? part : []))[0]!
  }
  expect(textOf('number-big', 7).text).toBe('7')
  expect(textOf('number-typed', 12).text).toBe('No. 12')
  expect(textOf('number-disc', 100).size).toBeLessThan(textOf('number-disc', 7).size)
  for (const { numbered, draw } of STICKERS) {
    const words = { day: '05', monthNumber: '12', month: 'Dec', year: '2026' }
    const [one, two] = ['1', '2'].map((number) =>
      JSON.stringify(draw(99, 99, { ...words, number })),
    )
    expect(one === two).toBe(!numbered)
  }
})

it('adds pictures to a film strip as it gets longer', () => {
  const texts = (width: number) =>
    pathOf('film-strip', width, 100).parts.flatMap((part) => ('text' in part ? part.text : []))
  expect(texts(228)).toEqual(['1', '1A', '2', '2A', '3', '3A'])
  expect(texts(228 * 2)).toHaveLength(12)
})
