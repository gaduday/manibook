import { ExtractError } from './errors'
import type { ImageInput } from './image'

/** One question for an AI, in no AI's own format. */
export interface AiPrompt {
  system: string
  images: ImageInput[]
  text: string
}

/** How to talk to one AI: its request format and how to read its reply. */
export interface AiProvider {
  url: string
  /** The headers that carry the key. */
  headers: (key: string) => Record<string, string>
  body: (prompt: AiPrompt) => object
  /** The answer text (JSON) from a 200 reply. Throws `refused` or `bad-response`. */
  readText: (reply: unknown) => string
  /** True when a 400 reply means the key is wrong. Most APIs use 401 or 403 instead. */
  isBadKeyReply?: (reply: unknown) => boolean
}

/** Sends one request and returns the answer text. Every failure is an ExtractError. */
export async function askAi(
  provider: AiProvider,
  prompt: AiPrompt,
  key: string,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<string> {
  let res: Response
  let reply: unknown
  try {
    res = await fetchImpl(provider.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...provider.headers(key) },
      body: JSON.stringify(provider.body(prompt)),
      signal,
    })
  } catch (err) {
    throw new ExtractError(isTimeout(err) ? 'busy' : 'offline')
  }

  try {
    reply = await res.json()
  } catch (err) {
    if (isTimeout(err)) throw new ExtractError('busy')
    if (res.ok) throw new ExtractError('bad-response')
    // An error status without a JSON body: the status alone decides.
  }

  if (!res.ok) {
    if (res.status === 400 && provider.isBadKeyReply?.(reply)) throw new ExtractError('bad-key')
    throw new ExtractError(errorKindForStatus(res.status))
  }
  return provider.readText(reply)
}

function isTimeout(err: unknown): boolean {
  return (
    (err instanceof Error || err instanceof DOMException) &&
    (err.name === 'TimeoutError' || err.name === 'AbortError')
  )
}

function errorKindForStatus(status: number) {
  switch (status) {
    case 401:
    case 403:
      return 'bad-key'
    case 402:
      return 'no-balance'
    case 429:
    case 500:
    case 502:
    case 503:
    case 504:
      return 'busy'
    default:
      return 'failed'
  }
}
