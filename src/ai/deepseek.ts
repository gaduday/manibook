import { ExtractError } from './errors'
import type { AiPrompt, AiProvider } from './provider'

export const DEEPSEEK_URL = 'https://api.deepseek.com/chat/completions'
/** The only DeepSeek model that reads images. */
export const DEEPSEEK_MODEL = 'deepseek-flash'

export type DeepSeekContentPart =
  | { type: 'image_url'; image_url: { url: string } }
  | { type: 'text'; text: string }

export interface DeepSeekRequest {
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

export function deepseekRequest({ system, images, text }: AiPrompt): DeepSeekRequest {
  return {
    model: DEEPSEEK_MODEL,
    messages: [
      { role: 'system', content: system },
      {
        role: 'user',
        content: [
          ...images.map((img) => ({
            type: 'image_url' as const,
            image_url: { url: `data:${img.mediaType};base64,${img.data}` },
          })),
          { type: 'text' as const, text },
        ],
      },
    ],
    response_format: { type: 'json_object' },
    thinking: { type: 'disabled' },
    max_tokens: 2000,
    stream: false,
  }
}

interface DeepSeekReply {
  choices?: Array<{
    finish_reason?: unknown
    message?: { content?: unknown; refusal?: unknown } | null
  } | null>
}

function readText(reply: unknown): string {
  const choices = (reply as DeepSeekReply | null)?.choices
  const choice = Array.isArray(choices) ? choices[0] : null
  if (!choice) throw new ExtractError('bad-response')

  const refusal = choice.message?.refusal
  if (
    choice.finish_reason === 'content_filter' ||
    (typeof refusal === 'string' && refusal.trim() !== '')
  ) {
    throw new ExtractError('refused')
  }

  const content = choice.message?.content
  // JSON mode sometimes returns only spaces.
  if (choice.finish_reason === 'length' || typeof content !== 'string' || content.trim() === '') {
    throw new ExtractError('bad-response')
  }
  return content
}

export const deepseek: AiProvider = {
  url: DEEPSEEK_URL,
  headers: (key) => ({ Authorization: `Bearer ${key}` }),
  body: deepseekRequest,
  readText,
}
