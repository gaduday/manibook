import { describe, expect, it } from 'vitest'
import { parseHash } from './router'

describe('router', () => {
  it('CR1-F2: returns list route when booking hash has malformed percent-encoding', () => {
    expect(parseHash('#/booking/%')).toEqual({ name: 'list' })
  })
})
