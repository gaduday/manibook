import { describe, expect, it } from 'vitest'
import { extractErrorMessage } from '../ai/extract'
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
    expect(extractErrorMessage('no-balance', 'vi')).toBe(
      'Tài khoản DeepSeek đã hết tiền. Hãy nạp thêm tại platform.deepseek.com.',
    )
  })
})
