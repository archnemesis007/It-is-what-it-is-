import { expect, it } from 'vitest'
import { addStop, cssGradient, MAX_STOPS, removeStop, setStop, stopsOf } from './gradients'
import type { GradientBackground } from './types'

const gradient: GradientBackground = {
  type: 'gradient',
  stops: ['#000000', '#ffffff', '#ff0000'],
  angle: 0,
}

it('spreads colours evenly until one is moved', () => {
  expect(stopsOf(gradient).map(({ at }) => at)).toEqual([0, 50, 100])
  expect(stopsOf(setStop(gradient, 1, { at: 30 })).map(({ at }) => at)).toEqual([0, 30, 100])
})

it('adds a colour halfway to the next, and before the last one', () => {
  const { gradient: next, index } = addStop(gradient, 0)
  expect(index).toBe(1)
  expect(stopsOf(next)[1]).toEqual({ color: '#808080', at: 25 })
  expect(addStop(gradient, 2).index).toBe(2)
  let full = gradient
  for (let i = 0; i < 9; i++) full = addStop(full, 0).gradient
  expect(full.stops).toHaveLength(MAX_STOPS)
})

it('keeps at least two colours, and keeps them in order', () => {
  const two = removeStop(gradient, 1)
  expect(two.stops).toEqual(['#000000', '#ff0000'])
  expect(removeStop(two, 0)).toBe(two)
  expect(stopsOf(setStop(gradient, 2, { at: 10 }))[2]!.at).toBe(50)
})

it('shows the same thing as CSS', () => {
  expect(cssGradient({ ...gradient, angle: 90 })).toBe(
    'linear-gradient(180deg, #000000 0%, #ffffff 50%, #ff0000 100%)',
  )
  expect(cssGradient({ ...gradient, radial: true })).toContain('radial-gradient')
})
