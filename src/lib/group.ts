import { clientPhone, phoneKey } from './contact'
import { splitStart, toLocalDateString } from './datetime'
import type { Booking } from './types'

export interface BookingGroup {
  date: string
  bookings: Booking[]
}

export function groupBookings(
  bookings: Booking[],
  today: Date,
  view: 'upcoming' | 'past',
): BookingGroup[] {
  const todayStr = toLocalDateString(today)
  const byDate = new Map<string, Booking[]>()

  for (const booking of bookings) {
    const { date } = splitStart(booking.start)
    const include = view === 'upcoming' ? date >= todayStr : date < todayStr
    if (!include) continue
    const list = byDate.get(date)
    if (list) {
      list.push(booking)
    } else {
      byDate.set(date, [booking])
    }
  }

  const dates = Array.from(byDate.keys()).sort((a, b) =>
    view === 'upcoming' ? a.localeCompare(b) : b.localeCompare(a),
  )

  return dates.map((date) => ({
    date,
    bookings: byDate.get(date)!.sort((a, b) => a.start.localeCompare(b.start)),
  }))
}

export interface ClientGroup {
  /** `phoneKey` of the client's number. */
  key: string
  /** Name and phone as written in the client's latest booking. */
  name: string
  phone: string
  /** Newest first. */
  bookings: Booking[]
  /** The soonest booking from today on, or null when all are past. */
  next: Booking | null
}

/** Soonest first from today on, then past bookings with the latest first. */
function compareVisits(a: Booking, b: Booking, todayStr: string): number {
  const aPast = a.start < todayStr
  const bPast = b.start < todayStr
  if (aPast !== bPast) return aPast ? 1 : -1
  return aPast ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start)
}

/** Groups bookings by phone number. Bookings without one are never grouped, not even by name. */
export function groupClients(
  bookings: Booking[],
  today: Date,
): { clients: ClientGroup[]; noPhone: Booking[] } {
  const todayStr = toLocalDateString(today)
  const byVisit = [...bookings].sort((a, b) => compareVisits(a, b, todayStr))
  const byPhone = new Map<string, Booking[]>()
  const noPhone: Booking[] = []

  for (const booking of byVisit) {
    const key = phoneKey(clientPhone(booking))
    if (!key) {
      noPhone.push(booking)
      continue
    }
    const list = byPhone.get(key)
    if (list) list.push(booking)
    else byPhone.set(key, [booking])
  }

  // Map order is the order of each client's first visit in `byVisit`, so clients are sorted already.
  const clients = Array.from(byPhone, ([key, visits]) => {
    const newestFirst = [...visits].sort((a, b) => b.start.localeCompare(a.start))
    return {
      key,
      name: newestFirst[0].name,
      phone: clientPhone(newestFirst[0]),
      bookings: newestFirst,
      next: visits[0].start >= todayStr ? visits[0] : null,
    }
  })

  return { clients, noPhone }
}
