import type { AiId, AiKey } from '../lib/ai'
import { isValidPhone } from '../lib/contact'
import { isValidDate, isValidTime, toLocalDateString } from '../lib/datetime'
import { NETWORKS, isNetworkId } from '../lib/networks'
import { normalizeText } from '../lib/search'
import { normalizeServices } from '../lib/services'
import type { BookingInput } from '../lib/types'
import {
  addDays,
  resolveDateWords,
  resolveSentWords,
  resolveTimeWords,
  startOfDay,
  weekIndex,
} from './dateWords'
import { deepseek } from './deepseek'
import { ExtractError, type ExtractErrorKind, toExtractError } from './errors'
import { gemini } from './gemini'
import { holidayCalendar, mentionsHoliday } from './holidays'
import type { ImageInput } from './image'
import { type ScreenFacts, decideNetwork, looksLikeUsername, readScreenFacts } from './network'
import { type AiPrompt, type AiProvider, askAi } from './provider'

const PROVIDERS: Record<AiId, AiProvider> = { gemini, deepseek }

/** The longest one AI may take in total. */
export const REQUEST_TIMEOUT_MS = 90_000
/** With a backup AI ready, the main AI gets only this long. */
export const BACKUP_AFTER_MS = 25_000

const NETWORK_ID_LIST = NETWORKS.map((n) => n.id).join(', ')

export const EXTRACT_SYSTEM_PROMPT = `You read screenshots and pasted text of a chat between a nail and lash salon and a client, and extract one appointment booking.
Return only a JSON object with exactly these keys: name, network, handle, phone, dateText, dateWeek, sentText, sentDate, date, timeText, dayPart, time, services, otherService, note, screen. services is an array of strings, screen is an object or null, all other values are strings.
- name: the client's name as shown in the chat (profile name or how they sign). Never the salon's name.
- network: where the chat happened. Must be one of: ${NETWORK_ID_LIST}. Screenshots rarely show the app's name, so judge from the layout: Messenger (facebook) has "Aa" in the message box and "Active … ago"; Instagram has the name above the username, call and video buttons, and a camera button left of "Message..."; Threads has the username above the name, only a ⋯ menu, and "+" left of "Message..."; TikTok has a "Follow" button or "following · followers" and nothing left of "Message..."; Zalo has "Tin nhắn" in the box, "Truy cập …" or "Vừa mới truy cập", and a ≡ list button. Also WhatsApp, iMessage or SMS = sms, a call log = phone. Without a screenshot, judge from the text. Use "other" if unsure.
- handle: the client's username, profile link, or phone number if visible, else "".
- phone: the client's phone number exactly as written in the chat, else "". Copy the digits; never guess, complete or invent a number. A Zalo, WhatsApp, or SMS phone may also be the handle.
- dateText: the words from the chat, copied as written, for the appointment day both sides agreed on last (for example "thứ 6 tuần sau", "mai", "27/4", "28 Tết"), else "". Never a deadline, a rough period, or a day that was turned down.
- dateWeek: when dateText names a weekday without saying its week, the week meant by earlier messages about this booking — "tuần này", "tuần sau" or "tuần sau nữa" (the client asked for "thứ 6 tuần sau", then "thứ 7" was agreed → "tuần sau"; the client asked about "tuần sau", then "thứ 5" was agreed → "tuần sau"); else "", also when no week was mentioned.
- sentText: the date label shown above the message holding dateText (for example "FRI AT 18:40", "T6 11/12", "Hôm qua", "DEC 13 AT 13:35", "14:03"), copied as written, else "".
- sentDate: the date (YYYY-MM-DD) that label stands for, else "".
- date: the appointment date as YYYY-MM-DD, else "". Look days up in the calendar given with the chat; do not count weekdays yourself.
  - A week runs from Thứ 2 (Monday) to Chủ nhật (Sunday).
  - "thứ X" or "thứ X này": that day in the current week, or next week's if it has passed. "thứ X tuần sau": that day next week. "thứ X tuần sau nữa": that day in the week after next.
  - A weekday offered instead of another one is in the same week as that one, unless a different week is said.
  - "mai" = tomorrow. "mốt" or "ngày kia" = the day after tomorrow. "hôm nay", "chiều nay", "tối nay" = today.
  - Count from sentDate when it is known, otherwise from today.
  - A day without a year is the next one that is not in the past.
  - A deadline or a rough period is not the appointment day: "trước 30/4", "trước Tết", "sau Tết", "dịp Tết", "cách Tết mấy ngày", "tuần sau" without a day. Use the exact day agreed later in the chat. If there is none, date is "" and the client's words go into note.
  - A count from a holiday needs a number and starts from the holiday's main day (mùng 1 for Tết): "trước Tết 2 ngày" is 2 days before mùng 1. Use the holiday list when one is given.
  - If the day changed during the chat, use the last day both sides agreed on.
- timeText: the words from the chat, copied as written, for the agreed start time (for example "3h chiều", "10h sáng", "5 giờ rưỡi"), else "".
- dayPart: the part of day for the agreed time — "sáng", "trưa", "chiều" or "tối" — from the agreed time words or, when they have none, from earlier messages about this booking (the client asked "8h tối", then "9h" was agreed → "tối"); else "".
- time: the start time as 24-hour HH:mm, else "". Use dayPart when the agreed words have no part of day. "sáng" is morning; "trưa" is around noon (1h trưa = 13:00); "chiều" and "tối" are afternoon and evening (3h chiều = 15:00, 7h tối = 19:00); "rưỡi" is half past. Without sáng, chiều or tối, pick the hour inside salon hours 08:00–21:00 (3h = 15:00, 9h = 09:00).
- services: an array of ids from natural (manicure on natural nails, "tay thật", "làm tay"), extensions ("tay úp", "úp móng", nail tips or extensions), pedicure ("chân", "móng chân"), lashLift ("uốn mi"), lashExtensions ("nối mi"), other (any other service); [] if unknown.
- otherService: short text for a service not in the list, else "".
- note: other details (color, shape, design, removal, number of people) in the chat's language, plus the client's words about the day when date is "". "" if none.
- screen: the chat screen exactly as seen, or null when there is no screenshot:
  - "title": the larger text on the first line of the header, copied as written.
  - "subtitle": the smaller text on the line under it, copied as written, else "".
  - "headerButtons": the icons at the top right, from "call", "video", "menu" (three dots), "list" (three lines), "info", "other".
  - "inputText": the placeholder text in the message box (for example "Aa", "Message...", "Tin nhắn"), else "".
  - "leftOfInput": the button just left of the message box: "camera", "plus", "emoji", "other", or "none".
  - "followButton": true when a "Follow" button or a "following · followers" line is shown, else false.
If several times were discussed, use the one both sides agreed on last.
Example JSON: {"name":"Lan","network":"instagram","handle":"@lan.nails","phone":"0912 345 678","dateText":"thứ 7 tuần sau","dateWeek":"","sentText":"","sentDate":"","date":"2026-12-26","timeText":"2h rưỡi chiều","dayPart":"chiều","time":"14:30","services":["natural","pedicure"],"otherService":"","note":"Gel, almond shape","screen":{"title":"Lan Nguyễn","subtitle":"lan.nails","headerButtons":["call","video"],"inputText":"Message...","leftOfInput":"camera","followButton":false}}`

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export interface BuildPromptInput {
  images: ImageInput[]
  text: string
  now: Date
  timeZone: string
  /** Holiday lines from `holidayCalendar`; sent only when the chat names a holiday. */
  holidays?: string[]
}

const CALENDAR_WEEKS = [
  'last week',
  'this week (tuần này)',
  'next week (tuần sau)',
  'week after next (tuần sau nữa)',
] as const
const VI_WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const

/** Four weeks, Thứ 2 to Chủ nhật, from last week to the week after next. */
export function weekCalendar(now: Date): string {
  const today = startOfDay(now)
  const monday = addDays(today, -weekIndex(today))
  const lines = CALENDAR_WEEKS.map((label, w) => {
    const days = VI_WEEKDAYS.map((name, i) => {
      const d = addDays(monday, (w - 1) * 7 + i)
      const mark = d.getTime() === today.getTime() ? ' (today)' : ''
      return `${name} ${toLocalDateString(d)}${mark}`
    })
    return `- ${label}: ${days.join(', ')}`
  })
  return `Calendar (T2 = Thứ 2 = Monday … T7 = Thứ 7 = Saturday, CN = Chủ nhật = Sunday):\n${lines.join('\n')}`
}

/** The question for the AI: the fixed instructions, the screenshots, then today's date, the calendar and the chat text. */
export function buildPrompt({
  images,
  text,
  now,
  timeZone,
  holidays,
}: BuildPromptInput): AiPrompt {
  const weekday = WEEKDAYS[now.getDay()]
  const dateStr = toLocalDateString(now)
  const timeStr = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`
  const trimmedText = text.trim()

  const parts = [
    `Today is ${weekday}, ${dateStr}, ${timeStr}, time zone ${timeZone}.\n${weekCalendar(now)}`,
  ]
  if (holidays && holidays.length > 0) {
    parts.push(`Vietnamese holidays (next dates):\n${holidays.map((h) => `- ${h}`).join('\n')}`)
  }
  if (trimmedText) parts.push(`Chat text:\n${trimmedText}`)
  return { system: EXTRACT_SYSTEM_PROMPT, images, text: parts.join('\n\n') }
}

/** The AI's answer: the checked draft plus the words it read for the day and time. */
export interface ExtractReply {
  draft: BookingInput
  dateText: string
  /** The week of that day, from earlier messages when the day words have none. */
  dateWeek: string
  timeText: string
  /** Part of day for the agreed time, from earlier messages when the time words have none. */
  dayPart: string
  sentText: string
  sentDate: string
  screen: ScreenFacts | null
}

/** Reads the AI's answer text (JSON) and checks every field. */
export function parseReply(answer: string): ExtractReply {
  let parsed: unknown
  try {
    parsed = JSON.parse(answer)
  } catch {
    throw new ExtractError('bad-response')
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new ExtractError('bad-response')
  }
  const obj = parsed as Record<string, unknown>

  const trimString = (v: unknown): string =>
    typeof v === 'string' ? v.trim() : ''

  const rawPhone = trimString(obj.phone)
  const rawDate = trimString(obj.date)
  const rawTime = trimString(obj.time)
  const rawOtherService = trimString(obj.otherService)
  const baseServices = normalizeServices(obj.services)
  const services =
    rawOtherService !== '' && !baseServices.includes('other')
      ? normalizeServices([...baseServices, 'other'])
      : baseServices

  const rawSentDate = trimString(obj.sentDate)

  return {
    draft: {
      name: trimString(obj.name),
      phone: isValidPhone(rawPhone) ? rawPhone : '',
      network: isNetworkId(obj.network) ? obj.network : 'other',
      handle: trimString(obj.handle),
      date: isValidDate(rawDate) ? rawDate : '',
      time: isValidTime(rawTime) ? rawTime : '',
      services,
      otherService: services.includes('other') ? rawOtherService : '',
      note: trimString(obj.note),
    },
    dateText: trimString(obj.dateText),
    dateWeek: trimString(obj.dateWeek),
    timeText: trimString(obj.timeText),
    dayPart: trimString(obj.dayPart),
    sentText: trimString(obj.sentText),
    sentDate: isValidDate(rawSentDate) ? rawSentDate : '',
    screen: readScreenFacts(obj.screen),
  }
}

/** The day the date words were written: from the date label (`resolveSentWords`), else the AI's sentDate. */
export function sentDay(reply: Pick<ExtractReply, 'sentText' | 'sentDate'>, now: Date): Date {
  return referenceDay(resolveSentWords(reply.sentText, now) || reply.sentDate, now)
}

/** The day the date words were written: the AI's sentDate if it is within the last 31 days, else today. */
export function referenceDay(sentDate: string, now: Date): Date {
  const today = startOfDay(now)
  if (!isValidDate(sentDate)) return today
  const [y, m, d] = sentDate.split('-').map(Number)
  const sent = new Date(y, m - 1, d)
  return sent <= today && sent >= addDays(today, -31) ? sent : today
}

/** True when the phone's digits (last 9, so +84 and 0 both match) appear in the text. */
export function phoneAppearsIn(phone: string, text: string): boolean {
  const digits = phone.replace(/\D/g, '')
  const tail = digits.length > 9 ? digits.slice(-9) : digits
  return tail !== '' && text.replace(/[\s.()+-]/g, '').includes(tail)
}

export interface FinishDraftInput {
  now: Date
  /** The pasted chat text. */
  text: string
  hasImages: boolean
}

/**
 * Applies the fixed rules on top of the AI's answer: the app from the screen
 * layout (`decideNetwork`), a missing name from the chat header, the day and
 * time from their words (`resolveDateWords`, `resolveTimeWords`), no date for
 * a deadline or rough period, and no phone number that is not in pasted text.
 */
export function finishDraft(reply: ExtractReply, { now, text, hasImages }: FinishDraftInput): BookingInput {
  const draft = { ...reply.draft }
  draft.network = decideNetwork(reply.screen, draft.network)
  // The AI sometimes leaves out a name that does not look like a person's ("Sushi"),
  // or gives the Threads username instead. The chat header shows the client's name:
  // on top, or under the username on Threads.
  if (reply.screen) {
    const { title, subtitle } = reply.screen
    const isThreads = draft.network === 'threads'
    const header = isThreads ? subtitle : title
    const noSpaces = (s: string) => normalizeText(s).replace(/\s/g, '')
    const nameIsUsername = isThreads && noSpaces(draft.name) === noSpaces(title)
    if ((!draft.name || nameIsUsername) && header && !looksLikeUsername(header)) draft.name = header
  }
  const day = resolveDateWords(reply.dateText, sentDay(reply, now), reply.dateWeek)
  if (day.kind === 'date') {
    draft.date = day.date
  } else if (day.kind === 'vague') {
    draft.date = ''
    if (!normalizeText(draft.note).includes(normalizeText(reply.dateText))) {
      draft.note = draft.note ? `${draft.note}; ${reply.dateText}` : reply.dateText
    }
  }
  const time = resolveTimeWords(reply.timeText, reply.dayPart)
  if (time) draft.time = time
  if (!hasImages && draft.phone && !phoneAppearsIn(draft.phone, text)) draft.phone = ''
  return draft
}

export interface ExtractBookingInput {
  images: ImageInput[]
  text: string
  ai: AiId
  apiKey: string
  now?: Date
  timeZone?: string
  timeoutMs?: number
}

/** Reads one booking from a chat with one AI. */
export async function extractBooking(
  {
    images,
    text,
    ai,
    apiKey,
    now = new Date(),
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
    timeoutMs = REQUEST_TIMEOUT_MS,
  }: ExtractBookingInput,
  fetchImpl: typeof fetch = fetch,
): Promise<BookingInput> {
  const trimmedKey = apiKey.trim()
  if (!trimmedKey) {
    throw new ExtractError('no-key', { ai })
  }
  if (images.length === 0 && text.trim() === '') {
    throw new ExtractError('empty', { ai })
  }

  try {
    const signal = AbortSignal.timeout(timeoutMs)
    const holidayInText = mentionsHoliday(text)
    const ask = async (holidays?: string[]) => {
      const prompt = buildPrompt({ images, text, now, timeZone, holidays })
      const askOnce = async () =>
        parseReply(await askAi(PROVIDERS[ai], prompt, trimmedKey, signal, fetchImpl))
      try {
        return await askOnce()
      } catch (err) {
        // JSON mode sometimes returns a blank reply; one retry usually fixes it.
        if (err instanceof ExtractError && err.kind === 'bad-response') return askOnce()
        throw err
      }
    }

    let reply = await ask(holidayInText ? holidayCalendar(now) : undefined)
    // The day is tied to a holiday seen only in a screenshot: ask again with the holiday list.
    if (
      !holidayInText &&
      mentionsHoliday(reply.dateText) &&
      resolveDateWords(reply.dateText, sentDay(reply, now)).kind === 'unknown'
    ) {
      try {
        reply = await ask(holidayCalendar(now))
      } catch {
        // Keep the first answer.
      }
    }
    return finishDraft(reply, { now, text, hasImages: images.length > 0 })
  } catch (err) {
    throw toExtractError(err, ai)
  }
}

/** The main AI failed and the backup answered instead. */
export interface BackupUsed {
  failed: AiId
  kind: ExtractErrorKind
  /** The AI that answered. */
  ai: AiId
}

export interface ExtractResult {
  draft: BookingInput
  /** Set when the backup AI answered; null when the main AI did. */
  backup: BackupUsed | null
}

export interface ExtractWithBackupInput {
  images: ImageInput[]
  text: string
  /** The AIs to use, main one first. Those without a key are skipped. */
  ais: AiKey[]
  now?: Date
  timeZone?: string
}

/**
 * Reads one booking with the main AI, and with the backup when the main one
 * fails for any reason. When both fail, the error is the main AI's, unless the
 * main one could not be reached at all: then the backup's says more.
 */
export async function extractWithBackup(
  { ais, ...chat }: ExtractWithBackupInput,
  fetchImpl: typeof fetch = fetch,
): Promise<ExtractResult> {
  const [main, backup] = ais.filter((a) => a.apiKey.trim() !== '')
  if (!main) throw new ExtractError('no-key')
  if (!backup) return { draft: await extractBooking({ ...chat, ...main }, fetchImpl), backup: null }

  let mainError: ExtractError
  try {
    const draft = await extractBooking({ ...chat, ...main, timeoutMs: BACKUP_AFTER_MS }, fetchImpl)
    return { draft, backup: null }
  } catch (err) {
    mainError = toExtractError(err, main.ai)
    if (mainError.kind === 'empty') throw mainError
  }

  try {
    const draft = await extractBooking({ ...chat, ...backup }, fetchImpl)
    return { draft, backup: { failed: main.ai, kind: mainError.kind, ai: backup.ai } }
  } catch (err) {
    if (mainError.kind === 'offline') throw toExtractError(err, backup.ai)
    throw new ExtractError(mainError.kind, { ai: main.ai, backup: backup.ai })
  }
}
