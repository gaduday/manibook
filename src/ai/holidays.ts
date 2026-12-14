// Vietnamese holidays for the AI import. The list is sent to the AI only when
// the chat mentions a holiday, so ordinary imports cost no extra tokens.

import { toLocalDateString } from '../lib/datetime'
import { solarToLunar } from '../lib/lunar'
import { normalizeText } from '../lib/search'

// Matched on accent-free text, so "Tết" and "tet" both count.
const HOLIDAY_FOLDED_RE =
  /\bmung\s*\d|\b(tet|giao thua|ong tao|ong cong|ram|trung thu|gio to|vu lan|noel|giang sinh|valentine|quoc khanh|giai phong|lao dong|phu nu|nha giao|nguyen dan|nguyen tieu)\b/
// Accent-free "le" also stands for lẽ, lẻ, lệ, and "mung" for mừng ("chúc mừng"),
// so these count only with their accents (or "mung" before a number).
const HOLIDAY_LOWER_RE = /(?<!\p{L})(lễ|mùng|mồng)(?!\p{L})/u

/** True when the text names a Vietnamese holiday (Tết, rằm, Noel, lễ…). */
export function mentionsHoliday(text: string): boolean {
  return (
    HOLIDAY_FOLDED_RE.test(normalizeText(text)) ||
    HOLIDAY_LOWER_RE.test(text.normalize('NFC').toLowerCase())
  )
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const LUNAR_HOLIDAYS: Array<{ month: number; day: number; name: string }> = [
  { month: 12, day: 23, name: 'Ông Công Ông Táo (23 tháng Chạp)' },
  { month: 12, day: 25, name: '25 Tết (25 tháng Chạp)' },
  { month: 12, day: 26, name: '26 Tết (26 tháng Chạp)' },
  { month: 12, day: 27, name: '27 Tết (27 tháng Chạp)' },
  { month: 12, day: 28, name: '28 Tết (28 tháng Chạp)' },
  { month: 12, day: 29, name: '29 Tết (29 tháng Chạp)' },
  { month: 12, day: 30, name: '30 Tết (30 tháng Chạp)' },
  { month: 1, day: 1, name: 'Mùng 1 Tết (Tết Nguyên Đán, main day of Tết)' },
  { month: 1, day: 2, name: 'Mùng 2 Tết' },
  { month: 1, day: 3, name: 'Mùng 3 Tết' },
  { month: 1, day: 4, name: 'Mùng 4 Tết' },
  { month: 1, day: 5, name: 'Mùng 5 Tết' },
  { month: 1, day: 6, name: 'Mùng 6 Tết' },
  { month: 1, day: 15, name: 'Rằm tháng Giêng (Tết Nguyên Tiêu)' },
  { month: 3, day: 10, name: 'Giỗ Tổ Hùng Vương (10/3 âm lịch)' },
  { month: 7, day: 15, name: 'Vu Lan (Rằm tháng 7)' },
  { month: 8, day: 15, name: 'Trung thu (Rằm tháng 8)' },
]

const SOLAR_HOLIDAYS: Array<{ month: number; day: number; name: string }> = [
  { month: 1, day: 1, name: 'Tết Dương lịch (Tết Tây)' },
  { month: 2, day: 14, name: 'Valentine' },
  { month: 3, day: 8, name: 'Quốc tế Phụ nữ (8/3)' },
  { month: 4, day: 30, name: 'Giải phóng miền Nam (30/4)' },
  { month: 5, day: 1, name: 'Quốc tế Lao động (1/5)' },
  { month: 9, day: 2, name: 'Quốc khánh (2/9)' },
  { month: 10, day: 20, name: 'Phụ nữ Việt Nam (20/10)' },
  { month: 11, day: 20, name: 'Nhà giáo Việt Nam (20/11)' },
  { month: 12, day: 24, name: 'Đêm Giáng sinh (đêm Noel, 24/12)' },
  { month: 12, day: 25, name: 'Giáng sinh (Noel, 25/12)' },
]

/**
 * The next date of each holiday from `now` (today included), one line each,
 * sorted by date: "28 Tết (28 tháng Chạp): 2027-02-04 (Thursday)".
 */
export function holidayCalendar(now: Date): string[] {
  const found = new Map<string, Date>()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let nextMung1: Date | null = null
  let nextRam: Date | null = null
  let tetEve: Date | null = null
  let previous: Date | null = null
  for (let i = 0; i <= 400; i++) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const lunar = solarToLunar(day.getDate(), day.getMonth() + 1, day.getFullYear())
    if (!lunar.leap) {
      for (const h of LUNAR_HOLIDAYS) {
        if (h.month === lunar.month && h.day === lunar.day && !found.has(h.name)) {
          found.set(h.name, day)
        }
      }
      if (lunar.month === 1 && lunar.day === 1 && previous && !tetEve) tetEve = previous
    }
    if (lunar.day === 1 && !nextMung1) nextMung1 = day
    if (lunar.day === 15 && !nextRam) nextRam = day
    for (const h of SOLAR_HOLIDAYS) {
      if (h.month === day.getMonth() + 1 && h.day === day.getDate() && !found.has(h.name)) {
        found.set(h.name, day)
      }
    }
    previous = day
  }
  if (tetEve) found.set('Giao thừa (last day of the lunar year, the eve of Tết)', tetEve)
  if (nextMung1) found.set('Next mùng 1 âm lịch (first day of a lunar month)', nextMung1)
  if (nextRam) found.set('Next rằm (15th day of a lunar month)', nextRam)

  return [...found.entries()]
    .sort((a, b) => a[1].getTime() - b[1].getTime())
    .map(([name, d]) => `${name}: ${toLocalDateString(d)} (${WEEKDAYS[d.getDay()]})`)
}
