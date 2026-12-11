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
