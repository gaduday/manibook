// Decides which app a chat screenshot comes from. Screenshots rarely show the
// app's name, and the AI mixes up look-alike apps (Threads, TikTok and
// Instagram; Zalo and Messenger). So the AI only copies what it sees in the
// header and the message bar (`ScreenFacts`), and these rules pick the app.

import { type NetworkId } from '../lib/networks'
import { normalizeText } from '../lib/search'

export type HeaderButton = 'call' | 'video' | 'menu' | 'list' | 'info' | 'other'
export type LeftOfInput = 'camera' | 'plus' | 'emoji' | 'other' | 'none'

/** What the AI saw on the chat screen, copied as written. */
export interface ScreenFacts {
  /** Larger text on the first header line. */
  title: string
  /** Smaller text under it. */
  subtitle: string
  headerButtons: HeaderButton[]
  /** Placeholder in the message box ("Aa", "Message...", "Tin nhắn"). */
  inputText: string
  /** The button just left of the message box. */
  leftOfInput: LeftOfInput
  /** A "Follow" button or a "following · followers" line. */
  followButton: boolean
}

const HEADER_BUTTONS: readonly HeaderButton[] = ['call', 'video', 'menu', 'list', 'info', 'other']
const LEFT_OF_INPUT: readonly LeftOfInput[] = ['camera', 'plus', 'emoji', 'other', 'none']

/** Reads the AI's `screen` object; null when it is missing or not an object. */
export function readScreenFacts(raw: unknown): ScreenFacts | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  const buttons = Array.isArray(o.headerButtons)
    ? o.headerButtons.filter((b): b is HeaderButton => HEADER_BUTTONS.includes(b as HeaderButton))
    : []
  const left = LEFT_OF_INPUT.includes(o.leftOfInput as LeftOfInput) ? (o.leftOfInput as LeftOfInput) : 'none'
  return {
    title: str(o.title),
    subtitle: str(o.subtitle),
    headerButtons: [...new Set(buttons)],
    inputText: str(o.inputText),
    leftOfInput: left,
    followButton: o.followButton === true,
  }
}

/** A username like "bong.sua_" or "@lan.nails": no spaces, lower case, with a dot, underscore or digit. */
export function looksLikeUsername(s: string): boolean {
  const t = s.trim().replace(/^@/, '')
  return /^[a-z0-9._]{3,30}$/.test(t) && /[._\d]/.test(t)
}

// "Message...", "Nhắn tin...", "Gửi tin nhắn...", "Send a message".
function isMessagePlaceholder(folded: string): boolean {
  return /^(message|send a message|send message|nhan tin|gui tin nhan)\b/.test(folded)
}

/**
 * Picks the app from the screen facts, in this order:
 * "Aa" box → Messenger; "iMessage", "Text Message" or "Tin nhắn văn bản" box → SMS;
 * "Tin nhắn" box, "truy cập" status or ≡ list button → Zalo;
 * Follow button or followers line → TikTok;
 * username above the name → Threads; name above the username → Instagram;
 * camera left of the box → Instagram; "+" left of a "Message..." box → Threads;
 * nothing left of a "Message..." box and no call buttons → TikTok;
 * "+" left of an empty box and both call buttons → WhatsApp.
 * Otherwise the AI's own answer stays. Header text comes before icons
 * because the AI reads text reliably but sometimes mistakes an icon.
 */
export function decideNetwork(screen: ScreenFacts | null, aiNetwork: NetworkId): NetworkId {
  if (!screen) return aiNetwork
  const input = normalizeText(screen.inputText).replace(/[.…]+$/, '')
  const subtitle = normalizeText(screen.subtitle)
  const buttons = new Set(screen.headerButtons)
  const hasCall = buttons.has('call') || buttons.has('video')

  if (input === 'aa') return 'facebook'
  // Before Zalo: the iPhone's Vietnamese SMS box also starts with "Tin nhắn".
  if (/\b(imessage|text message|tin nhan van ban|sms|rcs)\b/.test(input)) return 'sms'
  if (input.startsWith('tin nhan') || /\btruy cap\b/.test(subtitle) || buttons.has('list')) return 'zalo'
  if (screen.followButton || /\b(following|followers|nguoi theo doi|dang follow)\b/.test(subtitle)) {
    return 'tiktok'
  }

  const titleIsUser = looksLikeUsername(screen.title)
  const subtitleIsUser = looksLikeUsername(screen.subtitle)
  if (titleIsUser && screen.subtitle && !subtitleIsUser) return 'threads'
  if (screen.title && !titleIsUser && subtitleIsUser) return 'instagram'

  if (screen.leftOfInput === 'camera') return 'instagram'
  if (screen.leftOfInput === 'plus' && isMessagePlaceholder(input)) return 'threads'
  if (screen.leftOfInput === 'none' && isMessagePlaceholder(input) && !hasCall) return 'tiktok'
  if (screen.leftOfInput === 'plus' && input === '' && buttons.has('call') && buttons.has('video')) {
    return 'whatsapp'
  }
  return aiNetwork
}
