import { describe, expect, it } from 'vitest'
import { buildIcs, icsFileName } from './ics'
import type { Booking } from './types'

const baseBooking: Booking = {
  id: 'abc',
  name: 'Lan',
  phone: '',
  network: 'instagram',
  handle: '@lan',
  start: '2026-12-14T14:30',
  services: [],
  otherService: '',
  note: 'Gel',
  createdAt: '2026-12-11T00:00:00.000Z',
  updatedAt: '2026-12-11T00:00:00.000Z',
}

describe('ics', () => {
  it('T8: builds RFC 5545 calendar content with CRLF endings and exact lines', () => {
    const now = new Date('2026-12-11T20:05:00Z')
    const ics = buildIcs(baseBooking, { now })

    expect(ics.endsWith('\r\n')).toBe(true)
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)

    const lines = ics.slice(0, -2).split('\r\n')
    expect(lines).toEqual([
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Manibook//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:abc@manibook',
      'DTSTAMP:20261211T200500Z',
      'DTSTART:20261214T143000',
      'DTEND:20261214T153000',
      'SUMMARY:💅 Lan',
      'DESCRIPTION:Instagram: @lan\\nGel',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Reminder',
      'TRIGGER:-PT60M',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ])
  })

  it('T9: rolls DTEND across midnight/year boundary and respects custom duration and alarm', () => {
    const now = new Date('2026-12-11T20:05:00Z')

    const newYearIcs = buildIcs(
      { ...baseBooking, start: '2026-12-31T23:30' },
      { now },
    )
    expect(newYearIcs.slice(0, -2).split('\r\n')).toContain('DTEND:20270101T003000')

    const customIcs = buildIcs(baseBooking, {
      now,
      durationMin: 90,
      alarmMinBefore: 1440,
    })
    const customLines = customIcs.slice(0, -2).split('\r\n')
    expect(customLines).toContain('DTEND:20261214T160000')
    expect(customLines).toContain('TRIGGER:-PT1440M')
  })

  it('T10: escapes special characters and omits handle separator when handle is empty', () => {
    const now = new Date('2026-12-11T20:05:00Z')
    const ics = buildIcs(
      {
        ...baseBooking,
        name: 'Lan, Mai; A\\B',
        handle: '',
        network: 'sms',
        note: 'Gel, pink\nFrench',
      },
      { now },
    )
    const lines = ics.slice(0, -2).split('\r\n')

    expect(lines).toContain('SUMMARY:💅 Lan\\, Mai\\; A\\\\B')
    expect(lines).toContain('DESCRIPTION:Text message\\nGel\\, pink\\nFrench')
  })

  it('T11: folds lines over 75 UTF-8 octets without splitting characters or surrogate pairs', () => {
    const now = new Date('2026-12-11T20:05:00Z')
    const note = 'Gel màu hồng đỗ tiệm đẹp 💅 '.repeat(10).trim()
    expect(note.length).toBeGreaterThanOrEqual(200)

    const ics = buildIcs({ ...baseBooking, note }, { now })
    const encoder = new TextEncoder()
    const physicalLines = ics.slice(0, -2).split('\r\n')

    for (const line of physicalLines) {
      expect(encoder.encode(line).length).toBeLessThanOrEqual(75)
    }

    const descStartIndex = physicalLines.findIndex((l) => l.startsWith('DESCRIPTION:'))
    expect(descStartIndex).toBeGreaterThan(-1)
    expect(physicalLines[descStartIndex + 1]?.startsWith(' ')).toBe(true)

    const unfolded = ics.replace(/\r\n /g, '')
    const unfoldedLines = unfolded.slice(0, -2).split('\r\n')
    expect(unfoldedLines).toContain(`DESCRIPTION:Instagram: @lan\\n${note}`)
    expect(ics).not.toContain('\uFFFD')
    expect(ics).not.toMatch(
      /([\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF])/,
    )
  })

  it('T12: generates slugged .ics file names with fallback when slug is empty', () => {
    expect(
      icsFileName({
        ...baseBooking,
        name: 'Nguyễn Thị Đào',
        start: '2026-12-14T14:30',
      }),
    ).toBe('nguyen-thi-dao-2026-12-14.ics')

    expect(
      icsFileName({
        ...baseBooking,
        name: '💅💅',
        start: '2026-12-14T14:30',
      }),
    ).toBe('booking-2026-12-14.ics')
  })

  it('DS-T22: localizes network label and alarm description when lang is vi and preserves English default', () => {
    const now = new Date('2026-12-11T20:05:00Z')
    const booking: Booking = {
      ...baseBooking,
      network: 'sms',
      handle: '0901',
    }

    const viIcs = buildIcs(booking, { now, lang: 'vi' })
    const viLines = viIcs.slice(0, -2).split('\r\n')
    expect(
      viLines.some((line) => line.startsWith('DESCRIPTION:Tin nhắn SMS: 0901')),
    ).toBe(true)
    expect(viLines).toContain('DESCRIPTION:Nhắc lịch')

    const enIcs = buildIcs(booking, { now })
    const enLines = enIcs.slice(0, -2).split('\r\n')
    expect(
      enLines.some((line) => line.startsWith('DESCRIPTION:Text message: 0901')),
    ).toBe(true)
    expect(enLines).toContain('DESCRIPTION:Reminder')
  })

  it('BE-T12: includes phone and service summary lines in DESCRIPTION in en and vi, keeping legacy output when empty', () => {
    const now = new Date('2026-12-11T20:05:00Z')
    const booking: Booking = {
      ...baseBooking,
      phone: '0912 345 678',
      network: 'instagram',
      handle: '@lan',
      services: ['natural', 'other'],
      otherService: 'Đắp gel',
      note: 'Gel đỏ',
    }

    const enUnfolded = buildIcs(booking, { now, lang: 'en' })
      .replace(/\r\n /g, '')
      .slice(0, -2)
      .split('\r\n')
    expect(enUnfolded).toContain(
      'DESCRIPTION:Instagram: @lan\\nPhone: 0912 345 678\\nNatural nails + Đắp gel\\nGel đỏ',
    )

    const viUnfolded = buildIcs(booking, { now, lang: 'vi' })
      .replace(/\r\n /g, '')
      .slice(0, -2)
      .split('\r\n')
    expect(viUnfolded).toContain(
      'DESCRIPTION:Instagram: @lan\\nSĐT: 0912 345 678\\nTay thật + Đắp gel\\nGel đỏ',
    )

    const plainUnfolded = buildIcs(baseBooking, { now, lang: 'en' })
      .replace(/\r\n /g, '')
      .slice(0, -2)
      .split('\r\n')
    expect(plainUnfolded).toContain('DESCRIPTION:Instagram: @lan\\nGel')
  })
})
