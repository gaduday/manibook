import { describe, expect, it } from 'vitest'
import { solarToLunar } from './lunar'

describe('solarToLunar', () => {
  it('AD-T8: matches known Vietnamese lunar dates', () => {
    const lunar = (d: number, m: number, y: number) => solarToLunar(d, m, y)
    // Tết (mùng 1 tháng Giêng)
    expect(lunar(22, 1, 2023)).toEqual({ day: 1, month: 1, year: 2023, leap: false })
    expect(lunar(10, 2, 2024)).toEqual({ day: 1, month: 1, year: 2024, leap: false })
    expect(lunar(29, 1, 2025)).toEqual({ day: 1, month: 1, year: 2025, leap: false })
    expect(lunar(17, 2, 2026)).toEqual({ day: 1, month: 1, year: 2026, leap: false })
    // Giỗ Tổ 2025 (10/3), Trung thu 2025 (15/8)
    expect(lunar(7, 4, 2025)).toMatchObject({ day: 10, month: 3, year: 2025 })
    expect(lunar(6, 10, 2025)).toMatchObject({ day: 15, month: 8, year: 2025 })
    // Last day of lunar year 2026 (a 29-day tháng Chạp), then Tết 2027
    expect(lunar(5, 2, 2027)).toMatchObject({ day: 29, month: 12, year: 2026 })
    expect(lunar(6, 2, 2027)).toMatchObject({ day: 1, month: 1, year: 2027 })
  })
})
