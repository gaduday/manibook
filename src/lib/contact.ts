import type { NetworkId } from './networks'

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
