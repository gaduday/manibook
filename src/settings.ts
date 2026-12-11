export const MODELS = [
  {
    id: 'claude-opus-5-5',
    label: 'Claude Opus 5.5',
    hint: 'Most accurate · about 2¢ per import',
  },
  {
    id: 'claude-haiku-5-5',
    label: 'Claude Haiku 5.5',
    hint: 'Faster · about 0.1¢ per import',
  },
] as const

export type ModelId = (typeof MODELS)[number]['id']

const DEFAULT_MODEL: ModelId = 'claude-opus-5-5'
const KEY_API_KEY = 'manibook.apiKey'
const KEY_MODEL = 'manibook.model'
const KEY_LAST_BACKUP_AT = 'manibook.lastBackupAt'

const MODEL_IDS = new Set<string>(MODELS.map((m) => m.id))

function isModelId(value: unknown): value is ModelId {
  return typeof value === 'string' && MODEL_IDS.has(value)
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ignore storage errors (e.g., private browsing or quota exceeded)
  }
}

export function getSettings(): { apiKey: string; model: ModelId } {
  const rawKey = readStorage(KEY_API_KEY)
  const rawModel = readStorage(KEY_MODEL)
  return {
    apiKey: rawKey ? rawKey.trim() : '',
    model: isModelId(rawModel) ? rawModel : DEFAULT_MODEL,
  }
}

export function saveApiKey(key: string): void {
  writeStorage(KEY_API_KEY, key.trim())
}

export function saveModel(id: string): boolean {
  if (!isModelId(id)) return false
  writeStorage(KEY_MODEL, id)
  return true
}

export function getLastBackupAt(): string | null {
  return readStorage(KEY_LAST_BACKUP_AT)
}

export function setLastBackupAt(iso: string): void {
  writeStorage(KEY_LAST_BACKUP_AT, iso)
}
