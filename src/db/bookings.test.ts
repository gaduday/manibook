import { describe, expect, it } from 'vitest'
import type { Booking, BookingInput } from '../lib/types'
import {
  createBooking,
  deleteBooking,
  getBooking,
  listBookings,
  updateBooking,
  validateBookingInput,
} from './bookings'
import { db } from './db'

const validInput: BookingInput = {
  name: '  Lan ',
  phone: '',
  network: 'instagram',
  handle: ' @lan ',
  date: '2026-12-14',
  time: '14:30',
  services: [],
  otherService: '',
  note: ' Gel ',
}

describe('bookings db', () => {
  it('T14: creates and trims a booking with UUID and timestamps and retrieves it', async () => {
    const now = new Date('2026-12-11T10:00:00.000Z')
    const created = await createBooking(validInput, now)

    expect(created.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    )
    expect(created).toEqual({
      id: created.id,
      name: 'Lan',
      phone: '',
      network: 'instagram',
      handle: '@lan',
      start: '2026-12-14T14:30',
      services: [],
      otherService: '',
      note: 'Gel',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    })

    const fetched = await getBooking(created.id)
    expect(fetched).toEqual(created)
  })

  it('T15: validates booking inputs and rejects invalid creates without writing', async () => {
    const badName = validateBookingInput({ ...validInput, name: '  ' })
    expect(badName).toEqual({ ok: false, errors: { name: 'Enter a name' } })

    const badDate = validateBookingInput({ ...validInput, date: '2026-02-30' })
    expect(badDate).toEqual({ ok: false, errors: { date: 'Pick a date' } })

    const badTime = validateBookingInput({ ...validInput, time: '' })
    expect(badTime).toEqual({ ok: false, errors: { time: 'Pick a time' } })

    expect(validateBookingInput(validInput)).toEqual({ ok: true })

    await expect(createBooking({ ...validInput, name: '  ' })).rejects.toThrow()
    expect(await listBookings()).toEqual([])
  })

  it('T16: updates a booking preserving id/createdAt and rejects missing or invalid updates', async () => {
    const t1 = new Date('2026-12-11T10:00:00.000Z')
    const t2 = new Date('2026-12-12T12:00:00.000Z')
    const created = await createBooking(validInput, t1)

    const changed: BookingInput = {
      name: 'Lan Nguyen',
      phone: '',
      network: 'facebook',
      handle: 'lan.fb',
      date: '2026-12-15',
      time: '16:00',
      services: [],
      otherService: '',
      note: 'French tips',
    }

    const updated = await updateBooking(created.id, changed, t2)
    expect(updated).toEqual({
      id: created.id,
      name: 'Lan Nguyen',
      phone: '',
      network: 'facebook',
      handle: 'lan.fb',
      start: '2026-12-15T16:00',
      services: [],
      otherService: '',
      note: 'French tips',
      createdAt: t1.toISOString(),
      updatedAt: t2.toISOString(),
    })

    await expect(updateBooking('missing', changed, t2)).rejects.toThrow()

    await expect(
      updateBooking(created.id, { ...changed, name: '  ' }, t2),
    ).rejects.toThrow()
    expect(await getBooking(created.id)).toEqual(updated)
  })

  it('T17: lists bookings sorted by start ascending and deletes by id', async () => {
    const bLate = await createBooking({
      ...validInput,
      name: 'Late',
      date: '2026-12-16',
      time: '15:00',
    })
    const bEarly = await createBooking({
      ...validInput,
      name: 'Early',
      date: '2026-12-12',
      time: '09:00',
    })
    const bMid = await createBooking({
      ...validInput,
      name: 'Mid',
      date: '2026-12-14',
      time: '11:00',
    })

    const all = await listBookings()
    expect(all.map((b) => b.id)).toEqual([bEarly.id, bMid.id, bLate.id])

    await deleteBooking(bMid.id)
    expect(await getBooking(bMid.id)).toBeUndefined()
    expect((await listBookings()).map((b) => b.id)).toEqual([bEarly.id, bLate.id])
  })

  it('CR1-O3: keeps delete effective when updateBooking and deleteBooking race', async () => {
    const created = await createBooking(validInput)

    await Promise.allSettled([
      updateBooking(created.id, { ...validInput, note: 'Concurrent edit' }),
      deleteBooking(created.id),
    ])

    expect(await getBooking(created.id)).toBeUndefined()
  })

  it('BE-T4: validates optional phone number and reports only phone error when invalid', () => {
    expect(validateBookingInput({ ...validInput, phone: '' })).toEqual({
      ok: true,
    })
    expect(
      validateBookingInput({ ...validInput, phone: '0912 345 678' }),
    ).toEqual({ ok: true })
    expect(validateBookingInput({ ...validInput, phone: '12ab' })).toEqual({
      ok: false,
      errors: { phone: 'Check the phone number' },
    })
  })

  it('BE-T5: normalizes phone, services, and otherService on create and update', async () => {
    const created = await createBooking({
      ...validInput,
      phone: ' 0912 345 678 ',
      services: ['pedicure', 'natural', 'natural'],
      otherService: ' x ',
    })

    expect(created.phone).toBe('0912 345 678')
    expect(created.services).toEqual(['natural', 'pedicure'])
    expect(created.otherService).toBe('')
    const storedAfterCreate = await db.bookings.get(created.id)
    expect(storedAfterCreate).toMatchObject({
      phone: '0912 345 678',
      services: ['natural', 'pedicure'],
      otherService: '',
    })

    const updated = await updateBooking(created.id, {
      ...validInput,
      phone: ' +84 912 000 111 ',
      services: ['other'],
      otherService: ' Đắp gel ',
    })

    expect(updated.phone).toBe('+84 912 000 111')
    expect(updated.services).toEqual(['other'])
    expect(updated.otherService).toBe('Đắp gel')
    const storedAfterUpdate = await db.bookings.get(created.id)
    expect(storedAfterUpdate).toMatchObject({
      phone: '+84 912 000 111',
      services: ['other'],
      otherService: 'Đắp gel',
    })
  })

  it('BE-T6: returns default phone, services, and otherService when reading legacy records', async () => {
    const legacy = {
      id: 'legacy-1',
      name: 'Lan',
      network: 'instagram' as const,
      handle: '@lan',
      start: '2026-12-14T14:30',
      note: 'Keep this note',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    }
    await db.bookings.put(legacy as unknown as Booking)

    const expected = {
      ...legacy,
      phone: '',
      services: [],
      otherService: '',
    }

    expect(await getBooking('legacy-1')).toEqual(expected)
    expect(await listBookings()).toEqual([expected])
  })
})
