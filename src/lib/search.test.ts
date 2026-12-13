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
      phone: '',
      network: 'instagram',
      handle: '@daonails',
      start: '2026-12-14T14:30',
      services: [],
      otherService: '',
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

  it('BE-T11: matches phone numbers (with or without spaces), service labels in both languages, and otherService', () => {
    const booking: Booking = {
      id: 'b2',
      name: 'Lan',
      phone: '0912 345 678',
      network: 'zalo',
      handle: '',
      start: '2026-12-14T14:30',
      services: ['pedicure', 'lashExtensions'],
      otherService: '',
      note: '',
      createdAt: '2026-12-11T00:00:00.000Z',
      updatedAt: '2026-12-11T00:00:00.000Z',
    }

    expect(matchesQuery(booking, '0912345678')).toBe(true)
    expect(matchesQuery(booking, '345 678')).toBe(true)
    expect(matchesQuery(booking, 'chan')).toBe(true)
    expect(matchesQuery(booking, 'pedicure')).toBe(true)
    expect(matchesQuery(booking, 'noi mi')).toBe(true)
    expect(matchesQuery(booking, 'lash extensions')).toBe(true)
    expect(matchesQuery(booking, 'uon mi')).toBe(false)

    const otherBooking: Booking = {
      ...booking,
      id: 'b3',
      phone: '',
      services: ['other'],
      otherService: 'Đắp gel',
    }
    expect(matchesQuery(otherBooking, 'dap gel')).toBe(true)

    const formattedPhoneBooking: Booking = {
      ...booking,
      id: 'b4',
      phone: '0912-345-678',
      services: [],
      otherService: '',
    }
    expect(matchesQuery(formattedPhoneBooking, '0912-345')).toBe(true)
    expect(matchesQuery(formattedPhoneBooking, '0912345678')).toBe(true)
  })
})
