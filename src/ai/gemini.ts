import { ExtractError } from './errors'
import type { AiPrompt, AiProvider } from './provider'

export const GEMINI_MODEL = 'gemini-helium'
export const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`

function geminiRequest({ system, images, text }: AiPrompt) {
  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: [
      {
        role: 'user',
        parts: [
          ...images.map((img) => ({
            inlineData: { mimeType: img.mediaType, data: img.data },
          })),
          { text },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      // Thinking cannot be turned off on this model; "minimal" is the lowest level.
      thinkingConfig: { thinkingLevel: 'minimal' },
      // Thinking counts towards this limit.
      maxOutputTokens: 4000,
    },
  }
}

// SPII = "sensitive personal information", which a client's phone number may trigger.
const REFUSED_REASONS: ReadonlySet<unknown> = new Set([
  'SAFETY',
  'RECITATION',
  'BLOCKLIST',
  'PROHIBITED_CONTENT',
  'SPII',
])

interface GeminiReply {
  promptFeedback?: { blockReason?: unknown } | null
  candidates?: Array<{
    finishReason?: unknown
    content?: { parts?: Array<{ text?: unknown; thought?: unknown } | null> } | null
  } | null>
}

function readText(reply: unknown): string {
  const { promptFeedback, candidates } = (reply ?? {}) as GeminiReply
  const candidate = Array.isArray(candidates) ? candidates[0] : null
  if (promptFeedback?.blockReason || REFUSED_REASONS.has(candidate?.finishReason)) {
    throw new ExtractError('refused')
  }
  const parts = candidate?.content?.parts
  const text = Array.isArray(parts)
    ? parts.map((p) => (typeof p?.text === 'string' && p.thought !== true ? p.text : '')).join('')
    : ''
  if (candidate?.finishReason !== 'STOP' || text.trim() === '') {
    throw new ExtractError('bad-response')
  }
  return text
}

/** Gemini answers a wrong key with 400 and the reason API_KEY_INVALID, not 401. */
function isBadKeyReply(reply: unknown): boolean {
  const details = (reply as { error?: { details?: unknown } } | null | undefined)?.error?.details
  return (
    Array.isArray(details) &&
    details.some((d) => (d as { reason?: unknown } | null)?.reason === 'API_KEY_INVALID')
  )
}

export const gemini: AiProvider = {
  url: GEMINI_URL,
  headers: (key) => ({ 'x-goog-api-key': key }),
  body: geminiRequest,
  readText,
  isBadKeyReply,
}
