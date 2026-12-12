import { type Lang, STRINGS } from '../i18n/strings'

export const NETWORKS = [
  { id: 'facebook', label: 'Facebook' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'threads', label: 'Threads' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'zalo', label: 'Zalo' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'sms', label: 'Text message' },
  { id: 'phone', label: 'Phone call' },
  { id: 'other', label: 'Other' },
] as const

export type NetworkId = (typeof NETWORKS)[number]['id']

const NETWORK_IDS = new Set<string>(NETWORKS.map((n) => n.id))

export function isNetworkId(x: unknown): x is NetworkId {
  return typeof x === 'string' && NETWORK_IDS.has(x)
}

export function networkLabel(id: NetworkId, lang: Lang = 'en'): string {
  return STRINGS[lang].networks[id] ?? STRINGS[lang].networks.other
}
