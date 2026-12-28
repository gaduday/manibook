import { clientPhone, phoneKey } from './contact'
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

/** The digits of a typed phone number or part of one, with `+84` as `0`. `''` when it is something else. */
function typedPhoneDigits(text: string): string {
  if (!/^[\d\s+\-.()]+$/.test(text)) return ''
  const digits = text.replace(/\D/g, '')
  if (/^(\+|00)84/.test(text)) return digits.replace(/^(00)?840?/, '0')
  return phoneKey(text) || digits
}

/**
 * True when every word of the query is in the booking's name, phone, username,
 * services or note. A phone matches in any format, and `@lan` looks only at usernames.
 * The app's name is left out on purpose: typing "th" for Thảo would list every Threads client.
 */
export function matchesQuery(booking: Booking, query: string): boolean {
  const normalizedQuery = normalizeText(query)
  if (!normalizedQuery) return true

  const handle = normalizeText(booking.handle)
  const phone = phoneKey(clientPhone(booking))
  const phoneMatches = (text: string) => {
    const digits = typedPhoneDigits(text)
    return digits !== '' && phone.includes(digits)
  }
  if (phoneMatches(normalizedQuery)) return true

  const serviceLabels = booking.services.flatMap((id) => [
    serviceLabel(id, 'en'),
    serviceLabel(id, 'vi'),
  ])
  const haystack = normalizeText(
    [
      booking.name,
      booking.phone,
      booking.phone.replace(/\D/g, ''),
      booking.handle,
      ...serviceLabels,
      booking.otherService,
      booking.note,
    ].join(' '),
  )
  return normalizedQuery
    .split(' ')
    .every(
      (word) =>
        haystack.includes(word) ||
        phoneMatches(word) ||
        (word.startsWith('@') && handle.includes(word.slice(1))),
    )
}
