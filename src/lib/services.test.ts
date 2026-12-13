import { describe, expect, it } from 'vitest'
import {
  SERVICE_IDS,
  isServiceId,
  normalizeServices,
  serviceLabel,
  serviceSummary,
} from './services'

describe('services', () => {
  it('BE-T1: validates, normalizes, and labels service ids in canonical order', () => {
    expect(SERVICE_IDS).toEqual([
      'natural',
      'extensions',
      'pedicure',
      'lashLift',
      'lashExtensions',
      'other',
    ])

    for (const id of SERVICE_IDS) {
      expect(isServiceId(id)).toBe(true)
    }
    expect(isServiceId('nails')).toBe(false)
    expect(isServiceId(1)).toBe(false)
    expect(isServiceId(null)).toBe(false)

    expect(
      normalizeServices(['pedicure', 'natural', 'pedicure', 'x', 3]),
    ).toEqual(['natural', 'pedicure'])
    expect(normalizeServices(['extensions', 'natural'])).toEqual([
      'natural',
      'extensions',
    ])
    expect(normalizeServices('natural')).toEqual([])

    expect(serviceLabel('natural', 'en')).toBe('Natural nails')
    expect(serviceLabel('extensions', 'en')).toBe('Nail extensions')
    expect(serviceLabel('pedicure', 'en')).toBe('Pedicure')
    expect(serviceLabel('lashLift', 'en')).toBe('Lash lift')
    expect(serviceLabel('lashExtensions', 'en')).toBe('Lash extensions')
    expect(serviceLabel('other', 'en')).toBe('Other')

    expect(serviceLabel('natural', 'vi')).toBe('Tay thật')
    expect(serviceLabel('extensions', 'vi')).toBe('Tay úp')
    expect(serviceLabel('pedicure', 'vi')).toBe('Chân')
    expect(serviceLabel('lashLift', 'vi')).toBe('Uốn mi')
    expect(serviceLabel('lashExtensions', 'vi')).toBe('Nối mi')
    expect(serviceLabel('other', 'vi')).toBe('Khác')
  })

  it('BE-T2: formats service summaries in canonical order with otherService fallback', () => {
    expect(serviceSummary(['natural', 'pedicure'], '', 'vi')).toBe(
      'Tay thật + Chân',
    )
    expect(serviceSummary(['extensions', 'natural'], '', 'en')).toBe(
      'Natural nails + Nail extensions',
    )
    expect(serviceSummary(['pedicure', 'other'], 'Đắp gel', 'en')).toBe(
      'Pedicure + Đắp gel',
    )
    expect(serviceSummary(['other'], '  ', 'vi')).toBe('Khác')
    expect(serviceSummary([], 'x', 'en')).toBe('')
  })
})
