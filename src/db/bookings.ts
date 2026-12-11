import { isValidDate, isValidTime, toStart } from '../lib/datetime'
import type { Booking, BookingInput } from '../lib/types'
import { db } from './db'

export interface BookingValidationErrors {
  name?: string
  date?: string
  time?: string
}

export type ValidationResult =
  | { ok: true }
  | { ok: false; errors: BookingValidationErrors }

export function validateBookingInput(input: BookingInput): ValidationResult {
  const errors: BookingValidationErrors = {}

  if (input.name.trim() === '') {
    errors.name = 'Enter a name'
  }
  if (!isValidDate(input.date)) {
    errors.date = 'Pick a date'
  }
  if (!isValidTime(input.time)) {
    errors.time = 'Pick a time'
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors }
  }
  return { ok: true }
}

export async function createBooking(
  input: BookingInput,
  now = new Date(),
): Promise<Booking> {
  const validation = validateBookingInput(input)
  if (!validation.ok) {
    throw new Error('Invalid booking input')
  }

  const iso = now.toISOString()
  const booking: Booking = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    network: input.network,
    handle: input.handle.trim(),
    start: toStart(input.date.trim(), input.time.trim()),
    note: input.note.trim(),
    createdAt: iso,
    updatedAt: iso,
  }

  await db.bookings.add(booking)
  return booking
}

export async function updateBooking(
  id: string,
  input: BookingInput,
  now = new Date(),
): Promise<Booking> {
  const validation = validateBookingInput(input)
  if (!validation.ok) {
    throw new Error('Invalid booking input')
  }

  return db.transaction('rw', db.bookings, async () => {
    const existing = await db.bookings.get(id)
    if (!existing) {
      throw new Error('Booking not found')
    }

    const updated: Booking = {
      id: existing.id,
      name: input.name.trim(),
      network: input.network,
      handle: input.handle.trim(),
      start: toStart(input.date.trim(), input.time.trim()),
      note: input.note.trim(),
      createdAt: existing.createdAt,
      updatedAt: now.toISOString(),
    }

    await db.bookings.put(updated)
    return updated
  })
}

export async function deleteBooking(id: string): Promise<void> {
  await db.bookings.delete(id)
}

export async function getBooking(id: string): Promise<Booking | undefined> {
  return db.bookings.get(id)
}

export async function listBookings(): Promise<Booking[]> {
  return db.bookings.orderBy('start').toArray()
}
