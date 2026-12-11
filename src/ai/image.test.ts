import { describe, expect, it } from 'vitest'
import { fitWithin } from './image'

describe('fitWithin', () => {
  it('T32: scales down preserving aspect ratio without scaling up', () => {
    expect(fitWithin(1179, 2556)).toEqual({ width: 723, height: 1568 })
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 })
    expect(fitWithin(3000, 3000)).toEqual({ width: 1568, height: 1568 })
    expect(fitWithin(2000, 1000)).toEqual({ width: 1568, height: 784 })
  })
})
