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

  const haystack = normalizeText(
    `${booking.name} ${booking.handle} ${booking.note}`,
  )
  return normalizedQuery.split(' ').every((word) => haystack.includes(word))
}
