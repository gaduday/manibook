import { describe, expect, it } from 'vitest'
import { holidayCalendar, mentionsHoliday } from './holidays'

describe('holidays', () => {
  it('AD-T9: mentionsHoliday finds holiday words with or without accents, and nothing else', () => {
    for (const text of ['28 Tết', 'mung 2 tet', 'rằm tháng Giêng', 'Trung thu', 'tối Noel', 'nghỉ lễ 30/4', 'Giáng sinh', 'giao thừa', 'mồng 1 Tết', 'mùng một']) {
      expect(mentionsHoliday(text), text).toBe(true)
    }
    for (const text of ['thứ 6 tuần sau', 'có lẽ mai', '27/4', 'chúc mừng sinh nhật', 'tay úp', '']) {
      expect(mentionsHoliday(text), text).toBe(false)
    }
  })

  it('AD-T10: holidayCalendar lists the next date of each holiday, sorted, with lunar Tết days', () => {
    const lines = holidayCalendar(new Date(2027, 0, 20, 10, 0))
    expect(lines).toContain('28 Tết (28 tháng Chạp): 2027-02-04 (Thursday)')
    expect(lines).toContain('Giao thừa (last day of the lunar year, the eve of Tết): 2027-02-05 (Friday)')
    expect(lines).toContain('Mùng 1 Tết (Tết Nguyên Đán, main day of Tết): 2027-02-06 (Saturday)')
    expect(lines).toContain('Mùng 2 Tết: 2027-02-07 (Sunday)')
    expect(lines).toContain('Valentine: 2027-02-14 (Sunday)')
    expect(lines).toContain('Quốc khánh (2/9): 2027-09-02 (Thursday)')
    // Tháng Chạp 2026 has 29 days: no "30 Tết".
    expect(lines.some((l) => l.startsWith('30 Tết'))).toBe(false)
    const dates = lines.map((l) => l.match(/(\d{4}-\d{2}-\d{2})/)![1])
    expect([...dates].sort()).toEqual(dates)
    expect(dates.every((d) => d >= '2027-01-20')).toBe(true)
  })

  it('AD-T11: holidayCalendar counts today and moves a passed holiday to next year', () => {
    const lines = holidayCalendar(new Date(2026, 11, 25, 9, 0))
    expect(lines).toContain('Giáng sinh (Noel, 25/12): 2026-12-25 (Friday)')
    expect(lines).toContain('Đêm Giáng sinh (đêm Noel, 24/12): 2027-12-24 (Friday)')
  })
})
