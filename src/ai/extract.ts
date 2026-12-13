import { type Lang, STRINGS } from '../i18n/strings'
import { isValidPhone } from '../lib/contact'
import { isValidDate, isValidTime, toLocalDateString } from '../lib/datetime'
import { NETWORKS, isNetworkId } from '../lib/networks'
import { normalizeServices } from '../lib/services'
import type { BookingInput } from '../lib/types'
import type { ImageInput } from './image'

export const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions'
export const DEEPSEEK_MODEL = 'deepseek-flash'
export const REQUEST_TIMEOUT_MS = 90_000

const NETWORK_ID_LIST = NETWORKS.map((n) => n.id).join(', ')

export const EXTRACT_SYSTEM_PROMPT = `You read screenshots and pasted text of a chat between a nail and lash salon and a client, and extract one appointment booking.
Return only a JSON object with exactly these keys: name, network, handle, phone, date, time, services, otherService, note. services is an array of strings; all other values are strings.
- name: the client's name as shown in the chat (profile name or how they sign). Never the salon's name.
- network: where the chat happened. Must be one of: ${NETWORK_ID_LIST}. Judge from the app's look in the screenshot (Messenger = facebook, Instagram, Threads, TikTok, Zalo, WhatsApp, iMessage or SMS = sms, a call log = phone) or from the text. Use "other" if unsure.
- handle: the client's username, profile link, or phone number if visible, else "".
- phone: the client's phone number if visible, else "" (a Zalo, WhatsApp, or SMS phone may also be the handle).
- date: the appointment date as YYYY-MM-DD, else "". Resolve words like "tomorrow" or "Saturday" from the date the message was sent when the screenshot shows it, otherwise from today's date given below. Do not pick a past date unless the chat clearly says so.
- time: the appointment start time as 24-hour HH:mm, else "".
- services: an array of ids from natural (manicure on natural nails, "tay thật", "làm tay"), extensions ("tay úp", "úp móng", nail tips or extensions), pedicure ("chân", "móng chân"), lashLift ("uốn mi"), lashExtensions ("nối mi"), other (any other service); [] if unknown.
- otherService: short text for a service not in the list, else "".
- note: other details (color, shape, design, removal, number of people) in the chat's language. "" if none.
If several times were discussed, use the one both sides agreed on last.
Example JSON: {"name":"Lan","network":"instagram","handle":"@lan.nails","phone":"0912 345 678","date":"2026-12-20","time":"14:30","services":["natural","pedicure"],"otherService":"","note":"Gel, almond shape"}`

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
}: BuildExtractRequestInput): DeepSeekExtractRequest {
  const weekday = WEEKDAYS[now.getDay()]
  const dateStr = toLocalDateString(now)
  const timeStr = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`
  const trimmedText = text.trim()

  const promptText = trimmedText
    ? `Today is ${weekday}, ${dateStr}, ${timeStr}, time zone ${timeZone}.\n\nChat text:\n${trimmedText}`
    : `Today is ${weekday}, ${dateStr}, ${timeStr}, time zone ${timeZone}.`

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

export function parseExtractResponse(body: unknown): BookingInput {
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

  return {
    name: trimString(obj.name),
    phone: isValidPhone(rawPhone) ? rawPhone : '',
    network: isNetworkId(obj.network) ? obj.network : 'other',
    handle: trimString(obj.handle),
    date: isValidDate(rawDate) ? rawDate : '',
    time: isValidTime(rawTime) ? rawTime : '',
    services,
    otherService: services.includes('other') ? rawOtherService : '',
    note: trimString(obj.note),
  }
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
    const requestBody = buildExtractRequest({ images, text, now, timeZone })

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

    return parseExtractResponse(body)
  } catch (err) {
    throw toExtractError(err)
  }
}
