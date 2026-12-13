import { type Lang, STRINGS } from '../i18n/strings'
import { splitStart } from './datetime'
import { networkLabel } from './networks'
import { normalizeText } from './search'
import { serviceSummary } from './services'
import type { Booking } from './types'

const encoder = new TextEncoder()

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n')
}

function formatUtcTimestamp(d: Date): string {
  return (
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` +
    `T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`
  )
}

function formatFloatingDateTime(start: string, addMinutes: number): string {
  const { date, time } = splitStart(start)
  const [y, m, d] = date.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d, h, min + addMinutes, 0))
  return (
    `${dt.getUTCFullYear()}${pad2(dt.getUTCMonth() + 1)}${pad2(dt.getUTCDate())}` +
    `T${pad2(dt.getUTCHours())}${pad2(dt.getUTCMinutes())}00`
  )
}

function foldLine(line: string): string[] {
  if (encoder.encode(line).length <= 75) return [line]

  const out: string[] = []
  let current = ''
  let currentBytes = 0

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length
    if (currentBytes + chBytes > 75) {
      out.push(current)
      current = ` ${ch}`
      currentBytes = 1 + chBytes
    } else {
      current += ch
      currentBytes += chBytes
    }
  }
  if (current) out.push(current)
  return out
}

export interface BuildIcsOptions {
  now: Date
  durationMin?: number
  alarmMinBefore?: number
  lang?: Lang
}

export function buildIcs(
  booking: Booking,
  { now, durationMin = 60, alarmMinBefore = 60, lang = 'en' }: BuildIcsOptions,
): string {
  const net = networkLabel(booking.network, lang)
  const headerLine = booking.handle ? `${net}: ${booking.handle}` : net
  const phoneLine = booking.phone
    ? `${STRINGS[lang].icsPhone}: ${booking.phone}`
    : ''
  const servicesLine = serviceSummary(
    booking.services,
    booking.otherService,
    lang,
  )
  const rawDescription = [headerLine, phoneLine, servicesLine, booking.note]
    .filter((line) => line !== '')
    .join('\n')

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Manibook//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@manibook`,
    `DTSTAMP:${formatUtcTimestamp(now)}`,
    `DTSTART:${formatFloatingDateTime(booking.start, 0)}`,
    `DTEND:${formatFloatingDateTime(booking.start, durationMin)}`,
    `SUMMARY:💅 ${escapeIcsText(booking.name)}`,
    `DESCRIPTION:${escapeIcsText(rawDescription)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(STRINGS[lang].reminder)}`,
    `TRIGGER:-PT${alarmMinBefore}M`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]

  return `${lines.flatMap(foldLine).join('\r\n')}\r\n`
}

export function icsFileName(booking: Booking): string {
  const { date } = splitStart(booking.start)
  const slug =
    normalizeText(booking.name)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'booking'
  return `${slug}-${date}.ics`
}
