import { describe, expect, it } from 'vitest'
import { matchesQuery, normalizeText } from './search'
import type { Booking } from './types'

describe('search', () => {
  it('T4: normalizes case, diacritics, Vietnamese d-stroke, and whitespace', () => {
    expect(normalizeText('  Nguyễn Thị   Đào ')).toBe('nguyen thi dao')
  })

  it('T5: matches multi-word queries across name, handle, and note', () => {
    const booking: Booking = {
      id: 'b1',
      name: 'Nguyễn Thị Đào',
      network: 'instagram',
      handle: '@daonails',
      start: '2026-12-14T14:30',
      note: 'Gel French tips',
      createdAt: '2026-12-11T00:00:00.000Z',
      updatedAt: '2026-12-11T00:00:00.000Z',
    }

    expect(matchesQuery(booking, 'dao')).toBe(true)
    expect(matchesQuery(booking, 'NGUYEN')).toBe(true)
    expect(matchesQuery(booking, 'french')).toBe(true)
    expect(matchesQuery(booking, 'dao gel')).toBe(true)
    expect(matchesQuery(booking, '@daonails')).toBe(true)
    expect(matchesQuery(booking, 'daonails tips')).toBe(true)
    expect(matchesQuery(booking, 'thi nails')).toBe(true)
    expect(matchesQuery(booking, '')).toBe(true)
    expect(matchesQuery(booking, '   ')).toBe(true)
    expect(matchesQuery(booking, 'acrylic')).toBe(false)
    expect(matchesQuery(booking, 'dao acrylic')).toBe(false)
  })
})
