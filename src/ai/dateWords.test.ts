import { describe, expect, it } from 'vitest'
import { resolveDateWords, resolveSentWords, resolveTimeWords } from './dateWords'

// Monday 2026-12-14. This week: 14–20 Dec, next week: 21–27, week after next: 28 Dec – 3 Jan.
const MONDAY = new Date(2026, 11, 14)
const SATURDAY = new Date(2026, 11, 19)

const day = (text: string, ref = MONDAY) => resolveDateWords(text, ref)
const date = (d: string) => ({ kind: 'date', date: d })
const VAGUE = { kind: 'vague' }
const UNKNOWN = { kind: 'unknown' }

describe('resolveDateWords', () => {
  it('AD-T1: weekdays with tuần này / tuần sau / tuần sau nữa, any spelling', () => {
    expect(day('thứ 6 tuần sau')).toEqual(date('2026-12-25'))
    expect(day('Thứ Sáu tuần sau')).toEqual(date('2026-12-25'))
    expect(day('thu 6 tuan sau')).toEqual(date('2026-12-25'))
    expect(day('T6 tuần sau')).toEqual(date('2026-12-25'))
    expect(day('thứ 4 tuần tới')).toEqual(date('2026-12-23'))
    expect(day('sang tuần thứ 3')).toEqual(date('2026-12-22'))
    expect(day('thứ 2 tuần sau nữa')).toEqual(date('2026-12-28'))
    expect(day('chủ nhật tuần sau nữa')).toEqual(date('2027-01-03'))
    expect(day('CN tuần sau')).toEqual(date('2026-12-27'))
    expect(day('thứ 7 này')).toEqual(date('2026-12-19'))
    expect(day('thu 7 nay')).toEqual(date('2026-12-19'))
    expect(day('thứ 6')).toEqual(date('2026-12-18'))
    expect(day('Chủ nhật')).toEqual(date('2026-12-20'))
    expect(day('chủ nhựt')).toEqual(date('2026-12-20'))
  })

  it('AD-T2: a weekday that has passed this week means the next one; today or a past "tuần này" is left to the AI', () => {
    expect(day('thứ 6 này', SATURDAY)).toEqual(date('2026-12-25'))
    expect(day('thứ 2', SATURDAY)).toEqual(date('2026-12-21'))
    expect(day('thứ 2 tuần sau', SATURDAY)).toEqual(date('2026-12-21'))
    expect(day('thứ 7', SATURDAY)).toEqual(UNKNOWN)
    expect(day('thứ 2 tuần này', SATURDAY)).toEqual(UNKNOWN)
  })

  it('AD-T3: hôm nay, mai, mốt, ngày kia, ngày kìa', () => {
    expect(day('mai')).toEqual(date('2026-12-15'))
    expect(day('chiều mai')).toEqual(date('2026-12-15'))
    expect(day('Ngày mai')).toEqual(date('2026-12-15'))
    expect(day('mốt')).toEqual(date('2026-12-16'))
    expect(day('mốt, 2h nha')).toEqual(date('2026-12-16'))
    expect(day('ngày kia')).toEqual(date('2026-12-16'))
    expect(day('ngày kìa')).toEqual(date('2026-12-17'))
    expect(day('tối nay')).toEqual(date('2026-12-14'))
    expect(day('hôm nay')).toEqual(date('2026-12-14'))
    expect(day('mai thứ 3')).toEqual(date('2026-12-15'))
    expect(day('mai thứ 4')).toEqual(UNKNOWN)
    expect(day('mai hoặc mốt')).toEqual(VAGUE)
  })

  it('AD-T4: numeric dates take the next year when the day has passed', () => {
    expect(day('27/4')).toEqual(date('2027-04-27'))
    expect(day('chốt 27/4 nha')).toEqual(date('2027-04-27'))
    expect(day('19/12')).toEqual(date('2026-12-19'))
    expect(day('19-12')).toEqual(date('2026-12-19'))
    expect(day('14/12')).toEqual(date('2026-12-14'))
    expect(day('26/12/2026')).toEqual(date('2026-12-26'))
    expect(day('5/1/27')).toEqual(date('2027-01-05'))
    expect(day('ngày 26 tháng 12')).toEqual(date('2026-12-26'))
    expect(day('ngày 20')).toEqual(date('2026-12-20'))
    expect(day('ngày 5')).toEqual(date('2027-01-05'))
    expect(day('thứ 7 ngày 26/12')).toEqual(date('2026-12-26'))
    expect(day('thứ sáu ngày 25/12')).toEqual(date('2026-12-25'))
    expect(day('thu sau ngay 25/12')).toEqual(date('2026-12-25'))
    expect(day('31/2')).toEqual(UNKNOWN)
    expect(day('2-3 giờ')).toEqual(UNKNOWN)
    expect(day('27/4 hay 28/4')).toEqual(UNKNOWN)
  })

  it('AD-T5: a deadline or rough period gives no date', () => {
    for (const words of [
      'trước 30/4',
      'Em cần làm trước 30/4',
      'trước Tết',
      'sau Tết',
      'sau 30/4',
      'dịp Tết',
      'cách Tết mấy ngày',
      'trước sau Tết mấy ngày',
      'tuần sau',
      'tháng sau',
      'cuối tuần này',
      'thứ 6 hoặc thứ 7',
      'tầm thứ 6',
      'khoảng 20/12',
      'từ 20/12 trở đi',
    ]) {
      expect(day(words), words).toEqual(VAGUE)
    }
  })

  it('AD-T6: holiday days and counts from a holiday, or a deadline plus the agreed day, are left to the AI', () => {
    for (const words of [
      '28 Tết',
      'mùng 2 Tết',
      'trước Tết 3 ngày',
      'cách Trung thu 1 tuần',
      'Noel',
      'rằm tháng Giêng',
      'trước 30/4, chốt 27/4',
      'gì đó',
      '',
    ]) {
      expect(day(words), words).toEqual(UNKNOWN)
    }
  })
})

describe('resolveTimeWords', () => {
  it('AD-T7: sáng, trưa, chiều, tối, rưỡi, kém, and salon hours without a part of day', () => {
    const cases: Array<[string, string | null]> = [
      ['3h chiều', '15:00'],
      ['3h chieu', '15:00'],
      ['chiều 5h', '17:00'],
      ['10h sáng', '10:00'],
      ['7h tối', '19:00'],
      ['8 giờ tối', '20:00'],
      ['1h trưa', '13:00'],
      ['11h trưa', '11:00'],
      ['12h trưa', '12:00'],
      ['5 giờ rưỡi', '17:30'],
      ['2 rưỡi chiều', '14:30'],
      ['2h rưỡi chiều', '14:30'],
      ['15h30', '15:30'],
      ['3h30', '15:30'],
      ['14:30', '14:30'],
      ['5g', '17:00'],
      ['3h', '15:00'],
      ['lúc 2h nha', '14:00'],
      ['tầm 3h', '15:00'],
      ['9h', '09:00'],
      ['8h', '08:00'],
      ['12h', '12:00'],
      ['3h kém 15', '14:45'],
      ['3 chiều', '15:00'],
      ['26/12 2h chiều', '14:00'],
      ['2-3h', null],
      ['2h hoặc 3h', null],
      ['trưa', null],
      ['', null],
      ['25h', null],
    ]
    for (const [words, want] of cases) {
      expect(resolveTimeWords(words), words).toBe(want)
    }
  })
})

describe('resolveSentWords', () => {
  it('AD-T19: reads the date label above a message (Monday 2026-12-14 20:15)', () => {
    const now = new Date(2026, 11, 14, 20, 15)
    const cases: Array<[string, string]> = [
      ['FRI AT 18:40', '2026-12-11'],
      ['Friday 18:40', '2026-12-11'],
      ['T6 18:40', '2026-12-11'],
      ['Thứ 6', '2026-12-11'],
      ['thu 6 18:40', '2026-12-11'],
      ['MON AT 09:00', '2026-12-07'],
      ['SUN', '2026-12-13'],
      ['DEC 13 AT 10:20', '2026-12-13'],
      ['13 Dec', '2026-12-13'],
      ['Dec 3, 2025', '2025-12-03'],
      ['DEC 20', '2025-12-20'],
      ['T6 11/12', '2026-12-11'],
      ['11/12/2026', '2026-12-11'],
      ['20/12', '2025-12-20'],
      ['Hôm qua', '2026-12-13'],
      ['Yesterday 21:00', '2026-12-13'],
      ['Hôm nay 20:15', '2026-12-14'],
      ['Today', '2026-12-14'],
      ['14:03', '2026-12-14'],
      ['9:30 PM', '2026-12-14'],
      ['', ''],
      ['Active 1h ago', ''],
      ['FRI SAT', ''],
    ]
    for (const [label, want] of cases) {
      expect(resolveSentWords(label, now), label).toBe(want)
    }
  })
})

describe('resolveTimeWords with the part of day from earlier messages', () => {
  it('AD-T21: a weekday without its week takes the week from earlier messages', () => {
    const monday = new Date(2026, 11, 14, 21, 5)
    const day = (text: string, week?: string, ref = monday) => resolveDateWords(text, ref, week)
    // "thứ 6 tuần sau" → "thứ 6 kín, thứ 7 nha": still next week.
    expect(day('thứ 7', 'tuần sau')).toEqual({ kind: 'date', date: '2026-12-26' })
    expect(day('thu 4', 'tuần sau nữa')).toEqual({ kind: 'date', date: '2026-12-30' })
    expect(day('CN', 'tuần tới')).toEqual({ kind: 'date', date: '2026-12-27' })
    expect(day('thứ 7', 'tuần này')).toEqual({ kind: 'date', date: '2026-12-19' })
    // The agreed words' own week wins.
    expect(day('thứ 6 này', 'tuần sau')).toEqual({ kind: 'date', date: '2026-12-18' })
    expect(day('thứ 6 tuần sau nữa', 'tuần sau')).toEqual({ kind: 'date', date: '2027-01-01' })
    // No week, or something that is not a week, changes nothing.
    expect(day('thứ 7', '')).toEqual({ kind: 'date', date: '2026-12-19' })
    expect(day('thứ 7', 'tháng sau')).toEqual({ kind: 'date', date: '2026-12-19' })
    // Only weekdays take a week.
    expect(day('mai', 'tuần sau')).toEqual({ kind: 'date', date: '2026-12-15' })
    expect(day('28/12', 'tuần sau')).toEqual({ kind: 'date', date: '2026-12-28' })
    expect(day('', 'tuần sau')).toEqual({ kind: 'unknown' })
  })

  it('AD-T20: an agreed hour with no sáng/chiều/tối takes the part of day from the chat', () => {
    // The client asked for an evening hour; the salon then offered another hour without "tối".
    expect(resolveTimeWords('9h', 'tối')).toBe('21:00')
    expect(resolveTimeWords('9h', 'toi')).toBe('21:00')
    expect(resolveTimeWords('2 rưỡi', 'chiều')).toBe('14:30')
    expect(resolveTimeWords('11h', 'trưa')).toBe('11:00')
    // The agreed words' own part of day wins.
    expect(resolveTimeWords('9h sáng', 'tối')).toBe('09:00')
    // Unknown or empty part of day: salon hours as before.
    expect(resolveTimeWords('9h', '')).toBe('09:00')
    expect(resolveTimeWords('9h', 'later')).toBe('09:00')
    expect(resolveTimeWords('3h')).toBe('15:00')
  })
})
