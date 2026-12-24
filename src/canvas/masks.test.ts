import { describe, expect, it } from 'vitest'
import { insetPolygon } from './masks'

describe('insetPolygon', () => {
  it('moves every side in by the same distance', () => {
    const square = insetPolygon(
      [
        [0, 0],
        [100, 0],
        [100, 50],
        [0, 50],
      ],
      10,
    )
    expect(square).toEqual([
      [10, 10],
      [90, 10],
      [90, 40],
      [10, 40],
    ])
  })

  it('follows a dent', () => {
    // An L. Its inner corner has to move away from the empty quarter.
    const [, , , dent] = insetPolygon(
      [
        [0, 0],
        [100, 0],
        [100, 50],
        [50, 50],
        [50, 100],
        [0, 100],
      ],
      10,
    )
    expect(dent).toEqual([40, 40])
  })
})
