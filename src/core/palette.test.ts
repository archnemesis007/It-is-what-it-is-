import { expect, it } from 'vitest'
import { extractPalette, isLight } from './palette'

const pixels = (...groups: [number[], number][]) =>
  groups.flatMap(([rgba, count]) => Array.from({ length: count }, () => rgba).flat())

it('finds the main colours and ignores transparent pixels', () => {
  const data = pixels([[255, 0, 0, 255], 60], [[0, 0, 255, 255], 60], [[0, 255, 0, 0], 500])
  expect(extractPalette(data, 2).toSorted()).toEqual(['#0000ff', '#ff0000'])
})

it('handles a flat and an empty image', () => {
  expect(extractPalette(pixels([[10, 20, 30, 255], 9]))).toEqual(['#0a141e'])
  expect(extractPalette([])).toEqual([])
})

it('tells light colours from dark ones', () => {
  expect(['#ffffff', '#f7e27a', '#c8321f', '#15181a'].map(isLight)).toEqual([
    true,
    true,
    false,
    false,
  ])
})
