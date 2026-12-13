import { describe, expect, it } from 'vitest'
import { groupBookings } from './group'
import type { Booking } from './types'

function makeBooking(id: string, start: string): Booking {
  return {
    id,
    name: `Client ${id}`,
    phone: '',
    network: 'other',
    handle: '',
    start,
    services: [],
    otherService: '',
    note: '',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  }
}

describe('groupBookings', () => {
  const today = new Date(2026, 11, 11, 14, 0)

  const baseBookings = [
    makeBooking('1', '2026-12-10T10:00'),
    makeBooking('2', '2026-12-11T09:00'),
    makeBooking('3', '2026-12-11T16:00'),
    makeBooking('4', '2026-12-13T11:00'),
    makeBooking('5', '2026-12-13T09:30'),
  ]

  it('T6: groups upcoming bookings from today onward in ascending day and time order', () => {
    const groups = groupBookings(baseBookings, today, 'upcoming')

    expect(
      groups.map((g) => ({
        date: g.date,
        starts: g.bookings.map((b) => b.start),
      })),
    ).toEqual([
      { date: '2026-12-11', starts: ['2026-12-11T09:00', '2026-12-11T16:00'] },
      { date: '2026-12-13', starts: ['2026-12-13T09:30', '2026-12-13T11:00'] },
    ])
  })

  it('T7: groups past bookings descending by day and ascending by time, and handles empty input', () => {
    const withEarlier = [
      ...baseBookings,
      makeBooking('6', '2026-12-08T15:00'),
      makeBooking('7', '2026-12-08T08:00'),
    ]

    const groups = groupBookings(withEarlier, today, 'past')

    expect(
      groups.map((g) => ({
        date: g.date,
        starts: g.bookings.map((b) => b.start),
      })),
    ).toEqual([
      { date: '2026-12-10', starts: ['2026-12-10T10:00'] },
      { date: '2026-12-08', starts: ['2026-12-08T08:00', '2026-12-08T15:00'] },
    ])

    expect(groupBookings([], today, 'upcoming')).toEqual([])
    expect(groupBookings([], today, 'past')).toEqual([])
  })
})
