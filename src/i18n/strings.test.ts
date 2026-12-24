import { describe, expect, it } from 'vitest'
import { type ExtractErrorKind, extractErrorMessage } from '../ai/errors'
import { STRINGS } from './strings'

function collectKeyPaths(obj: Record<string, unknown>, prefix = ''): string[] {
  const paths: string[] = []
  for (const key of Object.keys(obj).sort()) {
    const fullKey = prefix ? `${prefix}.${key}` : key
    const value = obj[key]
    if (typeof value === 'object' && value !== null) {
      paths.push(...collectKeyPaths(value as Record<string, unknown>, fullKey))
    } else {
      paths.push(fullKey)
    }
  }
  return paths
}

function assertNonEmptyStrings(obj: Record<string, unknown>) {
  for (const value of Object.values(obj)) {
    if (typeof value === 'string') {
      expect(value.trim().length).toBeGreaterThan(0)
    } else if (typeof value === 'object' && value !== null) {
      assertNonEmptyStrings(value as Record<string, unknown>)
    }
  }
}

describe('i18n strings', () => {
  it('DS-T7: keeps en and vi keys identical, non-empty, and returns expected formatted strings', () => {
    expect(collectKeyPaths(STRINGS.en as unknown as Record<string, unknown>)).toEqual(
      collectKeyPaths(STRINGS.vi as unknown as Record<string, unknown>),
    )

    for (const lang of ['en', 'vi'] as const) {
      const t = STRINGS[lang]
      assertNonEmptyStrings(t as unknown as Record<string, unknown>)

      expect(t.filled(0).trim().length).toBeGreaterThan(0)
      expect(t.filled(1).trim().length).toBeGreaterThan(0)
      expect(t.filled(3).trim().length).toBeGreaterThan(0)
      expect(t.screenshotAlt(1).trim().length).toBeGreaterThan(0)
      expect(t.lastBackup('Dec 12, 2026').trim().length).toBeGreaterThan(0)
      expect(t.restoreConfirm(2).trim().length).toBeGreaterThan(0)
      expect(t.restoreResult(1, 2, 3).trim().length).toBeGreaterThan(0)
    }

    expect(STRINGS.vi.filled(3)).toBe(
      'Đã điền 3 mục. Hãy kiểm tra rồi bấm Lưu.',
    )
    expect(STRINGS.en.filled(1)).toBe(
      'Filled 1 field. Check it, then tap Save.',
    )
    expect(STRINGS.en.filled(0)).toBe(
      'The AI found nothing to fill. Fill the form by hand.',
    )
    expect(extractErrorMessage({ kind: 'no-balance', ai: 'deepseek' }, 'vi')).toBe(
      'Tài khoản DeepSeek đã hết tiền. Hãy nạp thêm tại platform.deepseek.com.',
    )
  })

  it('GM-T13: error texts name the AI that failed, and the backup note gives the reason, in en and vi', () => {
    expect(extractErrorMessage({ kind: 'busy', ai: 'gemini' })).toBe('Gemini is busy right now. Try again in a minute.')
    expect(extractErrorMessage({ kind: 'busy', ai: 'deepseek' }, 'vi')).toBe(
      'DeepSeek đang bận. Hãy thử lại sau một phút.',
    )
    expect(extractErrorMessage({ kind: 'no-balance', ai: 'gemini' })).toContain('aistudio.google.com')
    expect(extractErrorMessage({ kind: 'no-key' })).toBe('Add an AI key in Settings first.')

    const note = (lang: 'en' | 'vi', kind: ExtractErrorKind) =>
      STRINGS[lang].backupUsed('Gemini', STRINGS[lang].failReasons[kind], 'DeepSeek')
    expect(note('en', 'bad-key')).toBe("Gemini didn't work (key not accepted). DeepSeek filled this in.")
    expect(note('vi', 'bad-key')).toBe('Gemini không được (khóa không đúng). DeepSeek đã điền thay.')
  })

  it('BE-T13: defines exact en and vi strings for Béa branding, phone, and services', () => {
    expect(STRINGS.en.appName).toBe('Béa')
    expect(STRINGS.vi.appName).toBe('Béa')

    expect(STRINGS.en.phone).toBe('Phone number')
    expect(STRINGS.vi.phone).toBe('Số điện thoại')

    expect(STRINGS.en.errPhone).toBe('Check the phone number')
    expect(STRINGS.vi.errPhone).toBe('Kiểm tra lại số điện thoại')

    expect(STRINGS.en.services).toBe('Services')
    expect(STRINGS.vi.services).toBe('Dịch vụ')

    expect(STRINGS.en.otherService).toBe('Other service')
    expect(STRINGS.vi.otherService).toBe('Dịch vụ khác')

    expect(STRINGS.en.serviceLabels).toEqual({
      natural: 'Natural nails',
      extensions: 'Nail extensions',
      pedicure: 'Pedicure',
      lashLift: 'Lash lift',
      lashExtensions: 'Lash extensions',
      other: 'Other',
    })
    expect(STRINGS.vi.serviceLabels).toEqual({
      natural: 'Tay thật',
      extensions: 'Tay úp',
      pedicure: 'Chân',
      lashLift: 'Uốn mi',
      lashExtensions: 'Nối mi',
      other: 'Khác',
    })

    expect(STRINGS.en.icsPhone).toBe('Phone')
    expect(STRINGS.vi.icsPhone).toBe('SĐT')

    expect(STRINGS.en.notBackup).toBe('This file is not a Béa backup.')
    expect(STRINGS.vi.notBackup).toBe('Tệp này không phải bản sao lưu Béa.')
  })
})
