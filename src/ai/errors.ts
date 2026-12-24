import { type Lang, STRINGS } from '../i18n/strings'
import { type AiId, DEFAULT_MAIN_AI, aiInfo } from '../lib/ai'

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

interface FailedAis {
  /** The AI that failed. */
  ai?: AiId
  /** The backup AI, when it was tried and failed too. */
  backup?: AiId
}

export class ExtractError extends Error {
  readonly kind: ExtractErrorKind
  readonly ai?: AiId
  readonly backup?: AiId

  constructor(kind: ExtractErrorKind, { ai, backup }: FailedAis = {}) {
    super(extractErrorMessage({ kind, ai, backup }))
    this.name = 'ExtractError'
    this.kind = kind
    this.ai = ai
    this.backup = backup
  }
}

export function extractErrorMessage(
  { kind, ai = DEFAULT_MAIN_AI, backup }: FailedAis & { kind: ExtractErrorKind },
  lang: Lang = 'en',
): string {
  const t = STRINGS[lang]
  const message = t.extractErrors[kind](aiInfo(ai))
  return backup ? `${message} ${t.backupFailed(aiInfo(backup).label)}` : message
}

/** Turns anything thrown into an ExtractError, naming the AI when it is not named yet. */
export function toExtractError(err: unknown, ai?: AiId): ExtractError {
  if (!(err instanceof ExtractError)) return new ExtractError('failed', { ai })
  return err.ai || !ai ? err : new ExtractError(err.kind, { ai, backup: err.backup })
}
