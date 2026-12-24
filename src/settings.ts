import { type Lang, isLang } from './i18n/strings'
import { AIS, type AiId, type AiKey, DEFAULT_MAIN_AI, isAiId } from './lib/ai'

export type Theme = 'auto' | 'light' | 'dark'

const KEY_API_KEYS: Record<AiId, string> = {
  gemini: 'manibook.geminiApiKey',
  deepseek: 'manibook.deepseekApiKey',
}
const KEY_MAIN_AI = 'manibook.mainAi'
const KEY_LANGUAGE = 'manibook.language'
const KEY_THEME = 'manibook.theme'
const KEY_LAST_BACKUP_AT = 'manibook.lastBackupAt'

const listeners = new Set<() => void>()

function isTheme(value: unknown): value is Theme {
  return value === 'auto' || value === 'light' || value === 'dark'
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

function notifyListeners(): void {
  for (const listener of listeners) {
    listener()
  }
}

export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getApiKey(ai: AiId): string {
  return readStorage(KEY_API_KEYS[ai])?.trim() ?? ''
}

export function saveApiKey(ai: AiId, key: string): boolean {
  return writeStorage(KEY_API_KEYS[ai], key.trim())
}

/** The AI asked first. The other one is the backup. */
export function getMainAi(): AiId {
  const raw = readStorage(KEY_MAIN_AI)
  return isAiId(raw) ? raw : DEFAULT_MAIN_AI
}

export function saveMainAi(ai: string): boolean {
  return isAiId(ai) && writeStorage(KEY_MAIN_AI, ai)
}

/** Every AI with its saved key ('' when none), main AI first. */
export function getAiKeys(): AiKey[] {
  const main = getMainAi()
  const order = [main, ...AIS.map((a) => a.id).filter((id) => id !== main)]
  return order.map((ai) => ({ ai, apiKey: getApiKey(ai) }))
}

export function getLanguage(): Lang {
  const raw = readStorage(KEY_LANGUAGE)
  if (isLang(raw)) return raw
  const navLang =
    typeof navigator !== 'undefined' && typeof navigator.language === 'string'
      ? navigator.language
      : ''
  return navLang.toLowerCase().startsWith('vi') ? 'vi' : 'en'
}

export function saveLanguage(lang: string): boolean {
  if (!isLang(lang)) return false
  if (!writeStorage(KEY_LANGUAGE, lang)) return false
  notifyListeners()
  return true
}

export function getTheme(): Theme {
  const raw = readStorage(KEY_THEME)
  return isTheme(raw) ? raw : 'auto'
}

export function saveTheme(theme: string): boolean {
  if (!isTheme(theme)) return false
  if (!writeStorage(KEY_THEME, theme)) return false
  notifyListeners()
  return true
}

export function getLastBackupAt(): string | null {
  return readStorage(KEY_LAST_BACKUP_AT)
}

export function setLastBackupAt(iso: string): boolean {
  return writeStorage(KEY_LAST_BACKUP_AT, iso)
}
