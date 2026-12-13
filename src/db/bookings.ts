import { isValidPhone } from '../lib/contact'
import { isValidDate, isValidTime, toStart } from '../lib/datetime'
import { normalizeServices } from '../lib/services'
import type { Booking, BookingInput } from '../lib/types'
import { db } from './db'

export interface BookingValidationErrors {
  name?: string
  phone?: string
  date?: string
  time?: string
}

export type ValidationResult =
  | { ok: true }
  | { ok: false; errors: BookingValidationErrors }

function normalizePhoneAndServices(
  phone: unknown,
  services: unknown,
  otherService: unknown,
) {
  const normalizedServices = normalizeServices(services)
  return {
    phone: typeof phone === 'string' ? phone.trim() : '',
    services: normalizedServices,
    otherService:
      normalizedServices.includes('other') && typeof otherService === 'string'
        ? otherService.trim()
        : '',
  }
}

function withBookingDefaults(record: Booking): Booking {
  return {
    ...record,
    ...normalizePhoneAndServices(
      record.phone,
      record.services,
      record.otherService,
    ),
  }
}

export function validateBookingInput(input: BookingInput): ValidationResult {
  const errors: BookingValidationErrors = {}

  if (input.name.trim() === '') {
    errors.name = 'Enter a name'
  }
  if (input.phone.trim() !== '' && !isValidPhone(input.phone)) {
    errors.phone = 'Check the phone number'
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
    ...normalizePhoneAndServices(
      input.phone,
      input.services,
      input.otherService,
    ),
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
      ...normalizePhoneAndServices(
        input.phone,
        input.services,
        input.otherService,
      ),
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
  const found = await db.bookings.get(id)
  return found ? withBookingDefaults(found) : undefined
}

export async function listBookings(): Promise<Booking[]> {
  const rows = await db.bookings.orderBy('start').toArray()
  return rows.map(withBookingDefaults)
}
