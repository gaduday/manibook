import { type Lang, STRINGS } from '../i18n/strings'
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
import { holidayCalendar, mentionsHoliday } from './holidays'
import type { ImageInput } from './image'
import { type ScreenFacts, decideNetwork, looksLikeUsername, readScreenFacts } from './network'

export const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions'
export const DEEPSEEK_MODEL = 'deepseek-flash'
export const REQUEST_TIMEOUT_MS = 90_000

const NETWORK_ID_LIST = NETWORKS.map((n) => n.id).join(', ')

export const EXTRACT_SYSTEM_PROMPT = `You read screenshots and pasted text of a chat between a nail and lash salon and a client, and extract one appointment booking.
Return only a JSON object with exactly these keys: name, network, handle, phone, dateText, sentText, sentDate, date, timeText, dayPart, time, services, otherService, note, screen. services is an array of strings, screen is an object or null, all other values are strings.
- name: the client's name as shown in the chat (profile name or how they sign). Never the salon's name.
- network: where the chat happened. Must be one of: ${NETWORK_ID_LIST}. Screenshots rarely show the app's name, so judge from the layout: Messenger (facebook) has "Aa" in the message box and "Active … ago"; Instagram has the name above the username, call and video buttons, and a camera button left of "Message..."; Threads has the username above the name, only a ⋯ menu, and "+" left of "Message..."; TikTok has a "Follow" button or "following · followers" and nothing left of "Message..."; Zalo has "Tin nhắn" in the box, "Truy cập …" or "Vừa mới truy cập", and a ≡ list button. Also WhatsApp, iMessage or SMS = sms, a call log = phone. Without a screenshot, judge from the text. Use "other" if unsure.
- handle: the client's username, profile link, or phone number if visible, else "".
- phone: the client's phone number exactly as written in the chat, else "". Copy the digits; never guess, complete or invent a number. A Zalo, WhatsApp, or SMS phone may also be the handle.
- dateText: the words from the chat, copied as written, for the appointment day both sides agreed on last (for example "thứ 6 tuần sau", "mai", "27/4", "28 Tết"), else "". Never a deadline, a rough period, or a day that was turned down.
- sentText: the date label shown above the message holding dateText (for example "FRI AT 18:40", "T6 11/12", "Hôm qua", "DEC 13 AT 13:35", "14:03"), copied as written, else "".
- sentDate: the date (YYYY-MM-DD) that label stands for, else "".
- date: the appointment date as YYYY-MM-DD, else "". Look days up in the calendar given with the chat; do not count weekdays yourself.
  - A week runs from Thứ 2 (Monday) to Chủ nhật (Sunday).
  - "thứ X" or "thứ X này": that day in the current week, or next week's if it has passed. "thứ X tuần sau": that day next week. "thứ X tuần sau nữa": that day in the week after next.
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
Example JSON: {"name":"Lan","network":"instagram","handle":"@lan.nails","phone":"0912 345 678","dateText":"thứ 7 tuần sau","sentText":"","sentDate":"","date":"2026-12-26","timeText":"2h rưỡi chiều","dayPart":"chiều","time":"14:30","services":["natural","pedicure"],"otherService":"","note":"Gel, almond shape","screen":{"title":"Lan Nguyễn","subtitle":"lan.nails","headerButtons":["call","video"],"inputText":"Message...","leftOfInput":"camera","followButton":false}}`

export type ExtractErrorKind =
  | 'no-key'
  | 'empty'
  | 'offline'
  | 'bad-key'
  | 'no-balance'
  | 'busy'
  | 'refused'
  | 'bad-response'
  | 'failed'

export class ExtractError extends Error {
  readonly kind: ExtractErrorKind

  constructor(kind: ExtractErrorKind, message?: string) {
    super(message ?? extractErrorMessage(kind))
    this.name = 'ExtractError'
    this.kind = kind
  }
}

export function extractErrorMessage(
  kind: ExtractErrorKind,
  lang: Lang = 'en',
): string {
  return STRINGS[lang].extractErrors[kind]
}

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

export interface BuildExtractRequestInput {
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

export type DeepSeekContentPart =
  | { type: 'image_url'; image_url: { url: string } }
  | { type: 'text'; text: string }

export interface DeepSeekExtractRequest {
  model: typeof DEEPSEEK_MODEL
  messages: [
    { role: 'system'; content: string },
    { role: 'user'; content: DeepSeekContentPart[] },
  ]
  response_format: { type: 'json_object' }
  thinking: { type: 'disabled' }
  max_tokens: number
  stream: false
}

export function buildExtractRequest({
  images,
  text,
  now,
  timeZone,
  holidays,
}: BuildExtractRequestInput): DeepSeekExtractRequest {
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
  const promptText = parts.join('\n\n')

  const content: DeepSeekContentPart[] = [
    ...images.map((img) => ({
      type: 'image_url' as const,
      image_url: { url: `data:${img.mediaType};base64,${img.data}` },
    })),
    {
      type: 'text' as const,
      text: promptText,
    },
  ]

  return {
    model: DEEPSEEK_MODEL,
    messages: [
      { role: 'system', content: EXTRACT_SYSTEM_PROMPT },
      { role: 'user', content },
    ],
    response_format: { type: 'json_object' },
    thinking: { type: 'disabled' },
    max_tokens: 2000,
    stream: false,
  }
}

/** The AI's answer: the checked draft plus the words it read for the day and time. */
export interface ExtractReply {
  draft: BookingInput
  dateText: string
  timeText: string
  /** Part of day for the agreed time, from earlier messages when the time words have none. */
  dayPart: string
  sentText: string
  sentDate: string
  screen: ScreenFacts | null
}

export function parseExtractResponse(body: unknown): BookingInput {
  return readExtractReply(body).draft
}

export function readExtractReply(body: unknown): ExtractReply {
  if (typeof body !== 'object' || body === null) {
    throw new ExtractError('bad-response')
  }
  const choices = (body as { choices?: unknown }).choices
  if (!Array.isArray(choices) || choices.length === 0) {
    throw new ExtractError('bad-response')
  }
  const first = choices[0]
  if (typeof first !== 'object' || first === null) {
    throw new ExtractError('bad-response')
  }

  const choice = first as {
    finish_reason?: unknown
    message?: unknown
  }

  if (choice.finish_reason === 'content_filter') {
    throw new ExtractError('refused')
  }

  const message =
    typeof choice.message === 'object' && choice.message !== null
      ? (choice.message as { content?: unknown; refusal?: unknown })
      : null

  if (
    message &&
    typeof message.refusal === 'string' &&
    message.refusal.trim() !== ''
  ) {
    throw new ExtractError('refused')
  }

  if (choice.finish_reason === 'length') {
    throw new ExtractError('bad-response')
  }

  if (
    !message ||
    typeof message.content !== 'string' ||
    message.content.trim() === ''
  ) {
    throw new ExtractError('bad-response')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(message.content)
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
 * layout (`decideNetwork`), an empty name from the chat header, the day and
 * time from their words
 * (`resolveDateWords`, `resolveTimeWords`), no date for a deadline or rough
 * period, and no phone number that is not in pasted text.
 */
export function finishDraft(reply: ExtractReply, { now, text, hasImages }: FinishDraftInput): BookingInput {
  const draft = { ...reply.draft }
  draft.network = decideNetwork(reply.screen, draft.network)
  // The AI sometimes leaves out a name that does not look like a person's ("Clone").
  // The chat header shows the client: on top, or under the username on Threads.
  if (!draft.name && reply.screen) {
    const header = draft.network === 'threads' ? reply.screen.subtitle : reply.screen.title
    if (header && !looksLikeUsername(header)) draft.name = header
  }
  const day = resolveDateWords(reply.dateText, sentDay(reply, now))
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

export function toExtractError(err: unknown): ExtractError {
  if (err instanceof ExtractError) {
    return err
  }
  return new ExtractError('failed')
}

export interface ExtractBookingInput {
  images: ImageInput[]
  text: string
  apiKey: string
  now?: Date
  timeZone?: string
}

export async function extractBooking(
  {
    images,
    text,
    apiKey,
    now = new Date(),
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  }: ExtractBookingInput,
  fetchImpl: typeof fetch = fetch,
): Promise<BookingInput> {
  const trimmedKey = apiKey.trim()
  if (!trimmedKey) {
    throw new ExtractError('no-key')
  }
  if (images.length === 0 && text.trim() === '') {
    throw new ExtractError('empty')
  }

  try {
    const holidayInText = mentionsHoliday(text)
    const ask = async (holidays?: string[]) => {
      const body = buildExtractRequest({ images, text, now, timeZone, holidays })
      try {
        return await requestReply(body, trimmedKey, fetchImpl)
      } catch (err) {
        // JSON mode sometimes returns a blank reply; one retry usually fixes it.
        if (err instanceof ExtractError && err.kind === 'bad-response') {
          return requestReply(body, trimmedKey, fetchImpl)
        }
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
    throw toExtractError(err)
  }
}

async function requestReply(
  requestBody: DeepSeekExtractRequest,
  trimmedKey: string,
  fetchImpl: typeof fetch,
): Promise<ExtractReply> {
  let res: Response
  try {
    res = await fetchImpl(DEEPSEEK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${trimmedKey}`,
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (err) {
    if (
      (err instanceof Error || err instanceof DOMException) &&
      (err.name === 'TimeoutError' || err.name === 'AbortError')
    ) {
      throw new ExtractError('busy')
    }
    throw new ExtractError('offline')
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new ExtractError('bad-key')
    }
    if (res.status === 402) {
      throw new ExtractError('no-balance')
    }
    if (
      res.status === 429 ||
      res.status === 500 ||
      res.status === 502 ||
      res.status === 503 ||
      res.status === 504
    ) {
      throw new ExtractError('busy')
    }
    throw new ExtractError('failed')
  }

  let body: unknown
  try {
    body = await res.json()
  } catch {
    throw new ExtractError('bad-response')
  }

  return readExtractReply(body)
}
