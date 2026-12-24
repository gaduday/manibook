/** The AIs that can read a chat for "Fill with AI". */
export const AIS = [
  {
    id: 'gemini',
    label: 'Gemini',
    keySite: 'aistudio.google.com',
    keyUrl: 'https://aistudio.google.com/api-keys',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek',
    keySite: 'platform.deepseek.com',
    keyUrl: 'https://platform.deepseek.com/api_keys',
  },
] as const

export type AiInfo = (typeof AIS)[number]
export type AiId = AiInfo['id']

export const DEFAULT_MAIN_AI: AiId = 'gemini'

/** An AI and the user's key for it ('' when none is saved). */
export interface AiKey {
  ai: AiId
  apiKey: string
}

export function isAiId(x: unknown): x is AiId {
  return AIS.some((a) => a.id === x)
}

export function aiInfo(id: AiId): AiInfo {
  return AIS.find((a) => a.id === id) ?? AIS[0]
}
