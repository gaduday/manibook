import { describe, expect, it } from 'vitest'
import { groupBookings, groupClients } from './group'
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

describe('groupClients', () => {
  const today = new Date(2026, 11, 28, 14, 0)
  const visit = (id: string, start: string, extra: Partial<Booking> = {}): Booking => ({
    ...makeBooking(id, start),
    ...extra,
  })
  const ids = (bookings: Booking[]) => bookings.map((b) => b.id)

  it('CG-T1: puts one number written in different ways in one client', () => {
    const { clients, noPhone } = groupClients(
      [
        visit('1', '2026-12-01T10:00', { phone: '0900 000 123' }),
        visit('2', '2026-12-02T10:00', { phone: '0900.000.123' }),
        visit('3', '2026-12-03T10:00', { phone: '+84 900 000 123' }),
        visit('4', '2026-12-04T10:00', { phone: '', network: 'zalo', handle: '84900000123' }),
        visit('5', '2026-12-05T10:00', { phone: '0900 000 124' }),
      ],
      today,
    )
    expect(clients.map((c) => ids(c.bookings))).toEqual([['5'], ['4', '3', '2', '1']])
    expect(noPhone).toEqual([])
  })

  it('CG-T3: lists bookings without a phone one by one, even with the same name', () => {
    const { clients, noPhone } = groupClients(
      [
        visit('past-old', '2026-11-01T10:00', { name: 'Lan' }),
        visit('past-new', '2026-12-20T10:00', { name: 'Lan' }),
        visit('later', '2027-01-05T10:00', { name: 'Lan' }),
        visit('today', '2026-12-28T09:00', { name: 'Lan', network: 'facebook', handle: '100000000000123' }),
      ],
      today,
    )
    expect(clients).toEqual([])
    expect(ids(noPhone)).toEqual(['today', 'later', 'past-new', 'past-old'])
  })

  it('CG-T5: orders visits newest first and finds the next and the last visit', () => {
    const phone = '0900 000 123'
    const [client] = groupClients(
      [
        visit('nov', '2026-11-24T10:00', { phone }),
        visit('jan', '2027-01-05T16:00', { phone }),
        visit('dec', '2026-12-29T14:30', { phone }),
      ],
      today,
    ).clients
    expect(ids(client.bookings)).toEqual(['jan', 'dec', 'nov'])
    expect(client.next?.id).toBe('dec')

    const [sameDay] = groupClients(
      [visit('am', '2026-12-28T09:00', { phone }), visit('jan', '2027-01-05T16:00', { phone })],
      today,
    ).clients
    expect(sameDay.next?.id).toBe('am')

    const [past] = groupClients([visit('nov', '2026-11-24T10:00', { phone })], today).clients
    expect(past.next).toBeNull()
  })

  it('CG-T6: sorts clients by soonest next visit, then past clients by latest visit', () => {
    const { clients } = groupClients(
      [
        visit('a', '2026-10-01T10:00', { phone: '0900 000 001' }),
        visit('b', '2026-12-20T10:00', { phone: '0900 000 002' }),
        visit('c', '2027-01-05T10:00', { phone: '0900 000 003' }),
        visit('d1', '2026-12-30T10:00', { phone: '0900 000 004' }),
        visit('d2', '2027-02-01T10:00', { phone: '0900 000 004' }),
      ],
      today,
    )
    expect(clients.map((c) => c.key)).toEqual(['0900000004', '0900000003', '0900000002', '0900000001'])
  })

  it('CG-T7: names the client and shows the phone from the latest booking', () => {
    const { clients } = groupClients(
      [
        visit('1', '2026-12-29T10:00', { name: 'Lan', phone: '+84 900 000 123' }),
        visit('2', '2026-11-01T10:00', { name: 'Mai', phone: '0900 000 123' }),
      ],
      today,
    )
    expect(clients).toHaveLength(1)
    expect(clients[0]).toMatchObject({ key: '0900000123', name: 'Lan', phone: '+84 900 000 123' })
  })
})
