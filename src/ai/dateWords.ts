// Turns the Vietnamese words for an appointment day or time ("thứ 6 tuần sau",
// "mốt", "27/4", "3h chiều") into a date or time with fixed rules, so the
// result never depends on the AI counting weekdays. Anything these rules do not
// fully understand is left to the AI's own answer.

import { toLocalDateString } from '../lib/datetime'
import { normalizeText } from '../lib/search'
import { mentionsHoliday } from './holidays'

export type DateWordsResult =
  /** The words name one exact day. */
  | { kind: 'date'; date: string }
  /** A deadline or rough period ("trước 30/4", "sau Tết", "tuần sau"): no exact day. */
  | { kind: 'vague' }
  /** Not understood, ambiguous, or a holiday: keep the AI's date. */
  | { kind: 'unknown' }

const UNKNOWN: DateWordsResult = { kind: 'unknown' }
const VAGUE: DateWordsResult = { kind: 'vague' }

/** Monday = 0 … Sunday = 6 (a Vietnamese week runs Thứ 2 → Chủ nhật). */
export function weekIndex(d: Date): number {
  return (d.getDay() + 6) % 7
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

const WEEKDAY_RE =
  /\b(?:thu\s*(2|3|4|5|6|7|hai|ba|tu|nam|sau|bay)|t([2-7])|chu\s*nh[au]t|cn)\b/g

const WEEKDAY_WORDS: Record<string, number> = {
  '2': 0,
  hai: 0,
  '3': 1,
  ba: 1,
  '4': 2,
  tu: 2,
  '5': 3,
  nam: 3,
  '6': 4,
  sau: 4,
  '7': 5,
  bay: 5,
}

function findWeekdays(folded: string): number[] {
  const found = new Set<number>()
  for (const m of folded.matchAll(WEEKDAY_RE)) {
    const word = m[1] ?? m[2]
    found.add(word === undefined ? 6 : WEEKDAY_WORDS[word])
  }
  return [...found]
}

// d/m or d-m, optional year; not a time range like "2-3 giờ".
const NUMERIC_DATE_RE =
  /\b(\d{1,2})\s*[/-]\s*(\d{1,2})(?:\s*[/-]\s*(\d{4}|\d{2}))?\b(?!\s*(?:h|g|gio|:|am|pm)\b)/g
const DAY_OF_MONTH_RE = /\bngay\s+(\d{1,2})(?:\s+thang\s+(\d{1,2}))?\b(?!\s*(?:h|g|gio|:)\b)/g

function validDate(y: number, m: number, d: number): Date | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null
  const dt = new Date(y, m - 1, d)
  return dt.getMonth() === m - 1 && dt.getDate() === d ? dt : null
}

/** Exact calendar days written with numbers ("27/4", "ngày 26 tháng 12", "ngày 19"). */
function findNumericDates(folded: string, ref: Date): Date[] | null {
  const found: Date[] = []
  let rest = folded
  for (const m of folded.matchAll(NUMERIC_DATE_RE)) {
    const d = Number(m[1])
    const mo = Number(m[2])
    let y: number
    let dt: Date | null
    if (m[3]) {
      y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
      dt = validDate(y, mo, d)
    } else {
      dt = validDate(ref.getFullYear(), mo, d)
      if (dt && dt < ref) dt = validDate(ref.getFullYear() + 1, mo, d)
    }
    if (!dt) return null
    found.push(dt)
    rest = rest.replace(m[0], ' ')
  }
  for (const m of rest.matchAll(DAY_OF_MONTH_RE)) {
    const d = Number(m[1])
    let dt: Date | null
    if (m[2]) {
      const mo = Number(m[2])
      dt = validDate(ref.getFullYear(), mo, d)
      if (dt && dt < ref) dt = validDate(ref.getFullYear() + 1, mo, d)
    } else {
      dt = validDate(ref.getFullYear(), ref.getMonth() + 1, d)
      if (dt && dt < ref) {
        const next = new Date(ref.getFullYear(), ref.getMonth() + 1, 1)
        dt = validDate(next.getFullYear(), next.getMonth() + 1, d)
      }
    }
    if (!dt) return null
    found.push(dt)
  }
  return found
}

/** Days counted from today: hôm nay, mai, mốt, ngày kia, ngày kìa. */
function findRelativeDays(lower: string, folded: string, hasWeekday: boolean): number[] {
  const found = new Set<number>()
  if (/(?<!\p{L})ngày kìa(?!\p{L})/u.test(lower)) found.add(3)
  else if (/(?<!\p{L})(mốt|ngày kia)(?!\p{L})/u.test(lower)) found.add(2)
  if (/\b(ngay mai|mai)\b/.test(folded)) found.add(1)
  // With a weekday, "nay" is "này" typed without accents ("thu 6 nay").
  if (!hasWeekday && /\b(hom|sang|trua|chieu|toi|dem|bua)\s+nay\b/.test(folded)) found.add(0)
  return [...found]
}

// Words that make the day a deadline, a range, or undecided.
const VAGUE_FOLDED_RE = /\b(truoc|dip|cach|khoang|tro di|toi da|muon nhat|cham nhat|som nhat)\b/
const VAGUE_LOWER_RE =
  /(?<!\p{L})tầm(?!\p{L})|(?<!(?:thứ|thu|tuần|tuan)\s)(?<!\p{L})sau\s+(tết|tet|lễ|le|ngày|ngay|\d)/u
// A period with no exact day.
const PERIOD_RE = /\b(tuan|thang)\s+(sau|toi|nay)\b|\bcuoi\s+tuan\b|\bdau\s+thang\b/

/**
 * Resolves the words for the agreed appointment day.
 * `ref` is the day those words were written (the message date, else today).
 */
export function resolveDateWords(text: string, ref: Date): DateWordsResult {
  const lower = text.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()
  if (!lower) return UNKNOWN
  const folded = normalizeText(text)
  const day = startOfDay(ref)

  const holiday = mentionsHoliday(text)
  const weekdays = findWeekdays(folded)
  const numeric = findNumericDates(folded, day)
  if (numeric === null) return UNKNOWN
  const relative = findRelativeDays(lower, folded, weekdays.length > 0)
  const expressions =
    (holiday ? 1 : 0) + numeric.length + (weekdays.length > 0 ? 1 : 0) + relative.length

  // A choice between days ("thứ 6 hoặc thứ 7") is not decided yet.
  if (/\bhoac\b/.test(folded)) return VAGUE
  if (VAGUE_FOLDED_RE.test(folded) || VAGUE_LOWER_RE.test(lower)) {
    // "trước 30/4, chốt 27/4": a deadline plus the agreed day.
    if (expressions >= 2) return UNKNOWN
    // "trước Tết 3 ngày", "cách Trung thu 1 tuần": a count from a holiday.
    if (holiday && /\d+\s*(ngay|tuan|hom)\b/.test(folded)) return UNKNOWN
    return VAGUE
  }
  if (holiday) return UNKNOWN
  if (weekdays.length > 1 || numeric.length > 1 || relative.length > 1) return UNKNOWN

  if (numeric.length === 1) return { kind: 'date', date: toLocalDateString(numeric[0]) }

  if (weekdays.length === 1) {
    const monday = addDays(day, -weekIndex(day))
    let target: Date
    if (/\btuan\s+(sau|toi)\s+nua\b/.test(folded)) {
      target = addDays(monday, 14 + weekdays[0])
    } else if (/\btuan\s+(sau|toi)\b|\bsang\s+tuan\b/.test(folded)) {
      target = addDays(monday, 7 + weekdays[0])
    } else {
      target = addDays(monday, weekdays[0])
      if (target.getTime() === day.getTime()) return UNKNOWN
      if (target < day) {
        if (/\btuan\s+nay\b/.test(folded)) return UNKNOWN
        target = addDays(target, 7)
      }
    }
    if (relative.length === 1 && addDays(day, relative[0]).getTime() !== target.getTime()) {
      return UNKNOWN
    }
    return { kind: 'date', date: toLocalDateString(target) }
  }

  if (relative.length === 1) return { kind: 'date', date: toLocalDateString(addDays(day, relative[0])) }

  if (PERIOD_RE.test(folded)) return VAGUE
  return UNKNOWN
}

const TIME_RE =
  /\b(\d{1,2})\s*(?:(?:h|g|gio)(?![a-z])\s*(\d{2}|ruoi|kem\s*\d{1,2})?|:(\d{2})|\s+ruoi)(?![\d/])/g
const HOUR_WITH_PART_RE = /\b(\d{1,2})\s+(?=(sang|trua|chieu|toi|dem)\b)/g

/** Resolves the words for the agreed start time to 24-hour HH:mm, or null. */
export function resolveTimeWords(text: string): string | null {
  const folded = normalizeText(text)
  if (!folded) return null
  // A range or a choice ("2-3h", "2h hoặc 3h") is not one agreed time.
  if (/\d\s*[-–]\s*\d/.test(folded) || /\b(hoac|hay)\b/.test(folded)) return null
  const matches = [...folded.matchAll(TIME_RE)]
  let hour: number
  let minute = 0
  if (matches.length === 1) {
    const m = matches[0]
    hour = Number(m[1])
    const extra = m[2] ?? m[3]
    if (m[0].endsWith('ruoi') || extra === 'ruoi') minute = 30
    else if (extra?.startsWith('kem')) {
      minute = 60 - Number(extra.replace(/\D/g, ''))
      hour -= 1
      if (minute <= 0 || minute >= 60) return null
    } else if (extra) minute = Number(extra)
  } else if (matches.length === 0) {
    const bare = [...folded.matchAll(HOUR_WITH_PART_RE)]
    if (bare.length !== 1) return null
    hour = Number(bare[0][1])
  } else {
    return null
  }
  if (hour < 0 || hour > 23 || minute > 59) return null

  const part = folded.match(/\b(sang|trua|chieu|toi|dem)\b/)?.[1]
  if (hour < 13) {
    if (part === 'chieu' || part === 'toi' || part === 'dem') {
      if (hour === 12 || hour === 0) return null
      hour += 12
    } else if (part === 'trua') {
      if (hour <= 5) hour += 12
    } else if (part !== 'sang') {
      if (hour === 0) return null
      if (hour <= 7) hour += 12
    }
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}
