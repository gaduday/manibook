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

  const blank: Booking = {
    id: 'b9',
    name: 'Nguyễn Lan',
    phone: '',
    network: 'instagram',
    handle: '',
    start: '2026-12-14T14:30',
    services: [],
    otherService: '',
    note: '',
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
  }

  it('CG-T13: finds a phone number however it was saved and however it is typed', () => {
    const saved: Array<Partial<Booking>> = [
      { phone: '+84 900 000 123' },
      { phone: '0900 000 123' },
      { phone: '84900000123' },
      { network: 'zalo', handle: '+84 900 000 123' },
    ]
    for (const fields of saved) {
      const booking = { ...blank, ...fields }
      const label = fields.phone ?? fields.handle
      for (const query of [
        '0900000123',
        '0900 000 123',
        '0900 000',
        '0900.000.123',
        '+84 900 000 123',
        '84900000123',
        '+84900',
        'lan 0900',
        'lan +84900',
        '000 123',
      ]) {
        expect(matchesQuery(booking, query), `${label} / ${query}`).toBe(true)
      }
      for (const query of ['0900000124', '0900 000 124', '+84900000124', 'mai 0900']) {
        expect(matchesQuery(booking, query), `${label} / ${query}`).toBe(false)
      }
    }
    // Part of a number must not match just because every number can start with 84.
    expect(matchesQuery({ ...blank, phone: '0900 000 123' }, '849')).toBe(false)
    expect(matchesQuery(blank, '-')).toBe(false)
  })

  it('CG-T14: finds a social account with or without @, in any letter case', () => {
    for (const handle of ['lan.nails', '@lan.nails', 'https://instagram.com/lan.nails']) {
      const booking = { ...blank, name: 'Mai', handle }
      for (const query of ['lan', 'LAN', '@lan', '@Lan.Nails', 'lan.nails', 'mai @lan']) {
        expect(matchesQuery(booking, query), `${handle} / ${query}`).toBe(true)
      }
      expect(matchesQuery(booking, '@hoa'), handle).toBe(false)
    }
    // "@" asks for an account, so a client only named Lan is not a match.
    expect(matchesQuery(blank, '@lan')).toBe(false)
  })

  it('CG-T16: does not match on the app name, and still finds services and notes', () => {
    const booking: Booking = { ...blank, name: 'Mai', network: 'threads', services: ['pedicure'], note: 'Gel đỏ' }
    expect(matchesQuery(booking, 'th')).toBe(false)
    expect(matchesQuery(booking, 'threads')).toBe(false)
    expect(matchesQuery(booking, 'chan')).toBe(true)
    expect(matchesQuery(booking, 'gel do')).toBe(true)
  })
})
