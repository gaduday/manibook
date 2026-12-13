import { isValidDate, isValidTime, splitStart } from '../lib/datetime'
import { isNetworkId } from '../lib/networks'
import { normalizeServices } from '../lib/services'
import type { Booking } from '../lib/types'
import { listBookings } from './bookings'
import { db } from './db'

export type BackupErrorKind = 'not-json' | 'not-backup'

export class BackupError extends Error {
  readonly kind: BackupErrorKind

  constructor(kind: BackupErrorKind, message?: string) {
    super(message ?? kind)
    this.name = 'BackupError'
    this.kind = kind
  }
}

export async function exportBackup(now = new Date()): Promise<string> {
  const bookings = await listBookings()
  return JSON.stringify(
    {
      app: 'manibook',
      version: 1,
      exportedAt: now.toISOString(),
      bookings,
    },
    null,
    2,
  )
}

function parseIsoOrFallback(value: unknown, fallback: string): string {
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) {
    return value
  }
  return fallback
}

const VALID_BOOKING_ID = /^[A-Za-z0-9_-]{1,64}$/

function sanitizeBooking(raw: unknown, nowIso: string): Booking | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null
  }
  const obj = raw as Record<string, unknown>

  if (typeof obj.id !== 'string' || !VALID_BOOKING_ID.test(obj.id)) return null
  if (typeof obj.name !== 'string' || obj.name.trim() === '') return null
  if (typeof obj.start !== 'string') return null

  const parts = obj.start.split('T')
  if (parts.length !== 2) return null
  const { date, time } = splitStart(obj.start)
  if (!isValidDate(date) || !isValidTime(time)) return null

  const services = normalizeServices(obj.services)
  const otherService =
    services.includes('other') && typeof obj.otherService === 'string'
      ? obj.otherService.trim()
      : ''

  return {
    id: obj.id,
    name: obj.name.trim(),
    phone: typeof obj.phone === 'string' ? obj.phone.trim() : '',
    network: isNetworkId(obj.network) ? obj.network : 'other',
    handle: typeof obj.handle === 'string' ? obj.handle.trim() : '',
    start: `${date}T${time}`,
    services,
    otherService,
    note: typeof obj.note === 'string' ? obj.note.trim() : '',
    createdAt: parseIsoOrFallback(obj.createdAt, nowIso),
    updatedAt: parseIsoOrFallback(obj.updatedAt, nowIso),
  }
}

export function parseBackup(
  json: string,
  now = new Date(),
): { bookings: Booking[]; skipped: number } {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new BackupError('not-json', 'Backup file is not valid JSON')
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    Array.isArray(parsed) ||
    (parsed as Record<string, unknown>).app !== 'manibook' ||
    !Array.isArray((parsed as Record<string, unknown>).bookings)
  ) {
    throw new BackupError('not-backup', 'This file is not a Béa backup.')
  }

  const nowIso = now.toISOString()
  const rawBookings = (parsed as { bookings: unknown[] }).bookings
  const bookings: Booking[] = []
  let skipped = 0

  for (const item of rawBookings) {
    const clean = sanitizeBooking(item, nowIso)
    if (clean) {
      bookings.push(clean)
    } else {
      skipped += 1
    }
  }

  return { bookings, skipped }
}

export async function importBackup(
  json: string,
  now = new Date(),
): Promise<{ added: number; updated: number; skipped: number }> {
  const { bookings, skipped } = parseBackup(json, now)

  let added = 0
  let updated = 0

  await db.transaction('rw', db.bookings, async () => {
    for (const booking of bookings) {
      const existing = await db.bookings.get(booking.id)
      await db.bookings.put(booking)
      if (existing) {
        updated += 1
      } else {
        added += 1
      }
    }
  })

  return { added, updated, skipped }
}
