import Anthropic from '@anthropic-ai/sdk'
import { isValidDate, isValidTime, toLocalDateString } from '../lib/datetime'
import { NETWORKS, isNetworkId } from '../lib/networks'
import type { BookingInput } from '../lib/types'
import type { ModelId } from '../settings'
import type { ImageInput } from './image'

export const EXTRACT_SYSTEM_PROMPT = `You read screenshots and pasted text of a chat between a nail salon and a client, and extract one appointment booking.
Return only JSON that matches the schema.
- name: the client's name as shown in the chat (profile name or how they sign). Never the salon's name.
- network: where the chat happened. Judge from the app's look in the screenshot (Messenger = facebook, Instagram, Threads, TikTok, Zalo, WhatsApp, iMessage or SMS = sms, a call log = phone) or from the text. Use "other" if unsure.
- handle: the client's username, profile link, or phone number if visible, else "".
- date: the appointment date as YYYY-MM-DD, else "". Resolve words like "tomorrow" or "Saturday" from the date the message was sent when the screenshot shows it, otherwise from today's date given below. Do not pick a past date unless the chat clearly says so.
- time: the appointment start time as 24-hour HH:mm, else "".
- note: a short note with the services and details the client asked for (for example shape, length, color, design, removal, number of people), in the chat's language. "" if none.
If several times were discussed, use the one both sides agreed on last.`

export const BOOKING_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['name', 'network', 'handle', 'date', 'time', 'note'],
  properties: {
    name: { type: 'string' },
    network: {
      type: 'string',
      enum: NETWORKS.map((n) => n.id),
    },
    handle: { type: 'string' },
    date: { type: 'string' },
    time: { type: 'string' },
    note: { type: 'string' },
  },
} as const

type ExtractErrorKind =
  | 'no-key'
  | 'empty'
  | 'offline'
  | 'bad-key'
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

const ERROR_MESSAGES: Record<ExtractErrorKind, string> = {
  'no-key': 'Add your Claude API key in Settings first.',
  empty: 'Add a screenshot or paste the chat first.',
  offline: "No internet connection. Try again when you're online.",
  'bad-key': 'Your Claude API key was not accepted. Check it in Settings.',
  busy: 'Claude is busy right now. Try again in a minute.',
  refused: "The AI couldn't read this chat. Please fill the form by hand.",
  'bad-response':
    "The AI reply didn't make sense. Try again or fill the form by hand.",
  failed: 'Something went wrong. Try again.',
}

export function extractErrorMessage(kind: ExtractErrorKind): string {
  return ERROR_MESSAGES[kind]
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
  model: ModelId
  now: Date
  timeZone: string
}

export function buildExtractRequest({
  images,
  text,
  model,
  now,
  timeZone,
}: BuildExtractRequestInput): Anthropic.Beta.MessageCreateParamsNonStreaming {
  const weekday = WEEKDAYS[now.getDay()]
  const dateStr = toLocalDateString(now)
  const timeStr = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`
  const trimmedText = text.trim()

  const promptText = trimmedText
    ? `Today is ${weekday}, ${dateStr}, ${timeStr}, time zone ${timeZone}.\n\nChat text:\n${trimmedText}`
    : `Today is ${weekday}, ${dateStr}, ${timeStr}, time zone ${timeZone}.`

  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...images.map((img) => ({
      type: 'image' as const,
      source: {
        type: 'base64' as const,
        media_type: img.mediaType,
        data: img.data,
      },
    })),
    {
      type: 'text' as const,
      text: promptText,
    },
  ]

  const baseParams: Anthropic.Beta.MessageCreateParamsNonStreaming = {
    model,
    max_tokens: 16000,
    system: EXTRACT_SYSTEM_PROMPT,
    output_config: {
      effort: 'medium',
      format: {
        type: 'json_schema',
        schema: BOOKING_SCHEMA as unknown as Record<string, unknown>,
      },
    },
    messages: [{ role: 'user', content }],
  }

  if (model === 'claude-opus-5-5') {
    return {
      ...baseParams,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    }
  }

  return baseParams
}

export function parseExtractResponse(message: unknown): BookingInput {
  if (typeof message !== 'object' || message === null) {
    throw new ExtractError('bad-response')
  }
  const msg = message as {
    stop_reason?: unknown
    content?: unknown
  }

  if (msg.stop_reason === 'refusal') {
    throw new ExtractError('refused')
  }
  if (msg.stop_reason === 'max_tokens') {
    throw new ExtractError('bad-response')
  }
  if (!Array.isArray(msg.content)) {
    throw new ExtractError('bad-response')
  }

  const textBlock = msg.content.find(
    (block): block is { type: 'text'; text: string } =>
      typeof block === 'object' &&
      block !== null &&
      (block as { type?: unknown }).type === 'text' &&
      typeof (block as { text?: unknown }).text === 'string',
  )
  if (!textBlock) {
    throw new ExtractError('bad-response')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(textBlock.text)
  } catch {
    throw new ExtractError('bad-response')
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new ExtractError('bad-response')
  }
  const obj = parsed as Record<string, unknown>

  const trimString = (v: unknown): string =>
    typeof v === 'string' ? v.trim() : ''

  const rawDate = trimString(obj.date)
  const rawTime = trimString(obj.time)

  return {
    name: trimString(obj.name),
    network: isNetworkId(obj.network) ? obj.network : 'other',
    handle: trimString(obj.handle),
    date: isValidDate(rawDate) ? rawDate : '',
    time: isValidTime(rawTime) ? rawTime : '',
    note: trimString(obj.note),
  }
}

export function toExtractError(err: unknown): ExtractError {
  if (err instanceof ExtractError) {
    return err
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return new ExtractError('offline')
  }
  if (err instanceof Anthropic.APIError) {
    if (err.status === 401 || err.status === 403) {
      return new ExtractError('bad-key')
    }
    if (
      err.status === 429 ||
      err.status === 500 ||
      err.status === 503 ||
      err.status === 529
    ) {
      return new ExtractError('busy')
    }
  }
  return new ExtractError('failed')
}

export interface ExtractClient {
  beta: {
    messages: {
      create(
        params: Anthropic.Beta.MessageCreateParamsNonStreaming,
      ): Promise<unknown>
    }
  }
}

export interface ExtractBookingInput {
  images: ImageInput[]
  text: string
  apiKey: string
  model: ModelId
  now?: Date
  timeZone?: string
}

export async function extractBooking(
  {
    images,
    text,
    apiKey,
    model,
    now = new Date(),
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  }: ExtractBookingInput,
  client?: ExtractClient,
): Promise<BookingInput> {
  const trimmedKey = apiKey.trim()
  if (!trimmedKey) {
    throw new ExtractError('no-key')
  }
  if (images.length === 0 && text.trim() === '') {
    throw new ExtractError('empty')
  }

  const apiClient: ExtractClient =
    client ??
    new Anthropic({
      apiKey: trimmedKey,
      dangerouslyAllowBrowser: true,
    })

  try {
    const params = buildExtractRequest({ images, text, model, now, timeZone })
    const message = await apiClient.beta.messages.create(params)
    return parseExtractResponse(message)
  } catch (err) {
    throw toExtractError(err)
  }
}
