import { expect, it } from 'vitest'
import { shadowOffset, shadowReach } from './shadow'

it('falls the way its angle points', () => {
  const fall = (angle: number) => {
    const { x, y } = shadowOffset({ distance: 10, angle })
    return [Math.round(x) + 0, Math.round(y) + 0]
  }
  expect([fall(0), fall(90), fall(180), fall(270)]).toEqual([
    [10, 0],
    [0, 10],
    [-10, 0],
    [0, -10],
  ])
})

it('reaches past its element by its blur and its distance', () => {
  expect(shadowReach({ blur: 20, distance: 5 })).toBe(45)
})
