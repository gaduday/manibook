import { type Lang, STRINGS } from '../i18n/strings'

export const SERVICE_IDS = [
  'natural',
  'extensions',
  'pedicure',
  'lashLift',
  'lashExtensions',
  'other',
] as const

export type ServiceId = (typeof SERVICE_IDS)[number]

const SERVICE_ID_SET = new Set<string>(SERVICE_IDS)

export function isServiceId(v: unknown): v is ServiceId {
  return typeof v === 'string' && SERVICE_ID_SET.has(v)
}

export function normalizeServices(raw: unknown): ServiceId[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<ServiceId>()
  for (const item of raw) {
    if (isServiceId(item)) {
      seen.add(item)
    }
  }
  return SERVICE_IDS.filter((id) => seen.has(id))
}

export function serviceLabel(id: ServiceId, lang: Lang = 'en'): string {
  return STRINGS[lang].serviceLabels[id]
}

export function serviceSummary(
  services: readonly ServiceId[],
  otherService: string,
  lang: Lang = 'en',
): string {
  const normalized = normalizeServices(services)
  if (normalized.length === 0) return ''

  const trimmedOther = otherService.trim()
  return normalized
    .map((id) =>
      id === 'other' && trimmedOther ? trimmedOther : serviceLabel(id, lang),
    )
    .join(' + ')
}
