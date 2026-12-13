import { serviceLabel } from './services'
import type { Booking } from './types'

export function normalizeText(s: string): string {
  return s
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function matchesQuery(booking: Booking, query: string): boolean {
  const normalizedQuery = normalizeText(query)
  if (!normalizedQuery) return true

  const phoneDigits = booking.phone.replace(/\D/g, '')
  const serviceLabels = booking.services.flatMap((id) => [
    serviceLabel(id, 'en'),
    serviceLabel(id, 'vi'),
  ])

  const haystack = normalizeText(
    [
      booking.name,
      booking.phone,
      phoneDigits,
      booking.handle,
      ...serviceLabels,
      booking.otherService,
      booking.note,
    ].join(' '),
  )
  return normalizedQuery.split(' ').every((word) => haystack.includes(word))
}
