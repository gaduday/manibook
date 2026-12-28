import type { NetworkId } from './networks'
import type { Booking } from './types'

export interface ContactLink {
  href: string
  kind: 'message' | 'call'
}

const BARE_URL_RE = /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\/\S*$/i
const PHONE_CHARS_RE = /^[\d\s+\-.()]+$/
const USERNAME_RE = /^[A-Za-z0-9._-]{1,64}$/

export function isValidPhone(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed || !PHONE_CHARS_RE.test(trimmed)) return false
  const rawDigits = trimmed.replace(/\D/g, '')
  return rawDigits.length >= 8 && rawDigits.length <= 15
}

/**
 * One key per phone number, whatever its format: `0900 000 123`, `0900.000.123`
 * and `+84 900 000 123` all give `0900000123`. `''` when it is not a valid phone.
 */
export function phoneKey(phone: string): string {
  if (!isValidPhone(phone)) return ''
  const digits = phone.replace(/\D/g, '').replace(/^00/, '')
  const vietnam = /^840?(\d{9,10})$/.exec(digits)
  return vietnam ? `0${vietnam[1]}` : digits
}

/** Apps where the username box can hold the client's phone number. A long number on Facebook is an account id. */
const PHONE_NETWORKS = new Set<NetworkId>(['zalo', 'whatsapp', 'sms', 'phone'])

/** The client's phone as saved: the phone field, else a phone in the username box. */
export function clientPhone({
  phone,
  network,
  handle,
}: Pick<Booking, 'phone' | 'network' | 'handle'>): string {
  if (isValidPhone(phone)) return phone
  return PHONE_NETWORKS.has(network) && isValidPhone(handle) ? handle : ''
}

export function phoneLink(phone: string): ContactLink | null {
  const trimmed = phone.trim()
  if (!isValidPhone(trimmed)) return null
  const rawDigits = trimmed.replace(/\D/g, '')
  const digits = trimmed.startsWith('+') ? `+${rawDigits}` : rawDigits
  return { href: `tel:${digits}`, kind: 'call' }
}

export function contactLink(
  network: NetworkId,
  handle: string,
): ContactLink | null {
  const trimmed = handle.trim()
  if (!trimmed) return null

  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed)
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return { href: trimmed, kind: 'message' }
      }
    } catch {
      return null
    }
    return null
  }

  if (BARE_URL_RE.test(trimmed)) {
    try {
      new URL(`https://${trimmed}`)
      return { href: `https://${trimmed}`, kind: 'message' }
    } catch {
      return null
    }
  }

  if (isValidPhone(trimmed)) {
    const rawDigits = trimmed.replace(/\D/g, '')
    const digits = trimmed.startsWith('+') ? `+${rawDigits}` : rawDigits
    switch (network) {
      case 'phone':
        return { href: `tel:${digits}`, kind: 'call' }
      case 'sms':
        return { href: `sms:${digits}`, kind: 'message' }
      case 'zalo':
        return { href: `https://zalo.me/${rawDigits}`, kind: 'message' }
      case 'whatsapp':
        return { href: `https://wa.me/${rawDigits}`, kind: 'message' }
      default:
        return { href: `tel:${digits}`, kind: 'call' }
    }
  }

  const username = trimmed.startsWith('@') ? trimmed.slice(1) : trimmed
  if (!USERNAME_RE.test(username)) return null

  switch (network) {
    case 'instagram':
      return { href: `https://instagram.com/${username}`, kind: 'message' }
    case 'threads':
      return { href: `https://www.threads.net/@${username}`, kind: 'message' }
    case 'tiktok':
      return { href: `https://www.tiktok.com/@${username}`, kind: 'message' }
    case 'facebook':
      return { href: `https://m.me/${username}`, kind: 'message' }
    default:
      return null
  }
}
