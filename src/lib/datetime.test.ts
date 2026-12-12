import { describe, expect, it } from 'vitest'
import {
  formatDayLabel,
  formatTime,
  isValidDate,
  isValidTime,
  splitStart,
  toLocalDateString,
  toStart,
} from './datetime'

describe('datetime', () => {
  it('T1: validates calendar dates and 24-hour times', () => {
    expect(isValidDate('2026-12-14')).toBe(true)
    expect(isValidDate('2026-02-30')).toBe(false)
    expect(isValidDate('2026-2-3')).toBe(false)
    expect(isValidDate('')).toBe(false)

    expect(isValidTime('00:00')).toBe(true)
    expect(isValidTime('23:59')).toBe(true)
    expect(isValidTime('24:00')).toBe(false)
    expect(isValidTime('9:30')).toBe(false)
    expect(isValidTime('12:60')).toBe(false)
    expect(isValidTime('')).toBe(false)
  })

  it('T2: formats local date strings and joins/splits start timestamps', () => {
    expect(new Date(2026, 11, 5, 23, 30).toISOString()).toBe(
      '2026-12-06T05:30:00.000Z',
    )
    expect(toLocalDateString(new Date(2026, 11, 5, 23, 30))).toBe('2026-12-05')
    expect(toStart('2026-12-14', '09:05')).toBe('2026-12-14T09:05')
    expect(splitStart('2026-12-14T09:05')).toEqual({
      date: '2026-12-14',
      time: '09:05',
    })
  })

  it('T3: formats relative day labels and 12-hour times with ASCII spaces', () => {
    const today = new Date(2026, 11, 11, 14, 0)

    expect(formatDayLabel('2026-12-11', today)).toBe('Today')
    expect(formatDayLabel('2026-12-12', today)).toBe('Tomorrow')
    expect(formatDayLabel('2026-12-10', today)).toBe('Yesterday')
    expect(formatDayLabel('2026-12-15', today)).toBe('Tue, Dec 15')
    expect(formatDayLabel('2027-01-04', today)).toBe('Mon, Jan 4, 2027')

    const pm = formatTime('14:30')
    const am = formatTime('09:05')
    expect(pm).toBe('2:30 PM')
    expect(am).toBe('9:05 AM')
    expect(pm).not.toMatch(/[\u00a0\u202f]/)
    expect(am).not.toMatch(/[\u00a0\u202f]/)
  })

  it('DS-T10: formats relative day labels and 24-hour times in Vietnamese', () => {
    const today = new Date(2026, 11, 11, 14, 0)

    expect(formatDayLabel('2026-12-11', today, 'vi')).toBe('Hôm nay')
    expect(formatDayLabel('2026-12-12', today, 'vi')).toBe('Ngày mai')
    expect(formatDayLabel('2026-12-10', today, 'vi')).toBe('Hôm qua')
    expect(formatDayLabel('2026-12-15', today, 'vi')).toBe('Thứ 3, 15 thg 12')
    expect(formatDayLabel('2027-01-04', today, 'vi')).toBe(
      'Thứ 2, 4 thg 1, 2027',
    )
    expect(formatTime('14:30', 'vi')).toBe('14:30')
  })
})
