import { type Lang, STRINGS } from '../i18n/strings'

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function normalizeSpaces(s: string): string {
  return s.replace(/[\u00a0\u202f]/g, ' ')
}

export function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

export function isValidTime(s: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(s)) return false
  const [h, min] = s.split(':').map(Number)
  return h >= 0 && h <= 23 && min >= 0 && min <= 59
}

export function toLocalDateString(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function toStart(date: string, time: string): string {
  return `${date}T${time}`
}

export function splitStart(start: string): { date: string; time: string } {
  const [date = '', time = ''] = start.split('T')
  return { date, time }
}

export function formatDayLabel(
  date: string,
  today: Date,
  lang: Lang = 'en',
): string {
  const [y, m, d] = date.split('-').map(Number)
  const targetUtc = Date.UTC(y, m - 1, d)
  const todayUtc = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  )
  const diffDays = Math.round((targetUtc - todayUtc) / 86_400_000)

  const t = STRINGS[lang]
  if (diffDays === 0) return t.today
  if (diffDays === 1) return t.tomorrow
  if (diffDays === -1) return t.yesterday

  const localDate = new Date(y, m - 1, d)
  const options: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(y !== today.getFullYear() ? { year: 'numeric' } : {}),
  }
  return normalizeSpaces(
    new Intl.DateTimeFormat(t.locale, options).format(localDate),
  )
}

export function formatTime(time: string, lang: Lang = 'en'): string {
  const [h, min] = time.split(':').map(Number)
  const dt = new Date(2000, 0, 1, h, min)
  return normalizeSpaces(
    new Intl.DateTimeFormat(STRINGS[lang].locale, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(dt),
  )
}
