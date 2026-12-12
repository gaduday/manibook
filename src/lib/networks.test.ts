import { describe, expect, it } from 'vitest'
import { networkLabel } from './networks'

describe('networks', () => {
  it('DS-T10: translates non-brand network labels in Vietnamese and keeps English default', () => {
    expect(networkLabel('sms', 'vi')).toBe('Tin nhắn SMS')
    expect(networkLabel('instagram', 'vi')).toBe('Instagram')
    expect(networkLabel('other')).toBe('Other')
  })
})
