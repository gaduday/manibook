import type { Lang } from '../i18n/strings'
import { networkLabel } from './networks'
import { serviceSummary } from './services'
import type { Booking } from './types'

/** `Zalo · 0900 000 123`: the app, then the username or phone. */
export function bookingMeta(booking: Booking, lang: Lang): string {
  const contact = booking.handle || booking.phone
  return [networkLabel(booking.network, lang), contact].filter(Boolean).join(' · ')
}

/** `Pedicure · Gel`: the services, then the first line of the note. */
export function bookingDetails(booking: Booking, lang: Lang): string {
  const services = serviceSummary(booking.services, booking.otherService, lang)
  const firstNoteLine = booking.note.split(/\r?\n/)[0]?.trim() ?? ''
  return [services, firstNoteLine].filter(Boolean).join(' · ')
}
