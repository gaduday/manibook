import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getLanguage,
  getLastBackupAt,
  getSettings,
  getTheme,
  saveApiKey,
  saveLanguage,
  saveTheme,
  setLastBackupAt,
  subscribeSettings,
} from './settings'

const origLanguage = Object.getOwnPropertyDescriptor(navigator, 'language')

afterEach(() => {
  if (origLanguage) {
    Object.defineProperty(navigator, 'language', origLanguage)
  } else {
    delete (navigator as Partial<Navigator>).language
  }
})

describe('settings', () => {
  it('DS-T8: handles DeepSeek key, language/theme defaults, validation, subscriptions, and storage errors', () => {
    Object.defineProperty(navigator, 'language', {
      value: 'en-US',
      configurable: true,
    })

    expect(getSettings()).toEqual({ apiKey: '' })
    expect(getTheme()).toBe('auto')
    expect(getLanguage()).toBe('en')
    expect(getLastBackupAt()).toBeNull()

    Object.defineProperty(navigator, 'language', {
      value: 'vi-VN',
      configurable: true,
    })
    expect(getLanguage()).toBe('vi')

    Object.defineProperty(navigator, 'language', {
      value: 'en-US',
      configurable: true,
    })

    localStorage.setItem('manibook.apiKey', 'sk-old-claude')
    expect(getSettings()).toEqual({ apiKey: '' })

    expect(saveApiKey('  sk-x  ')).toBe(true)
    expect(localStorage.getItem('manibook.deepseekApiKey')).toBe('sk-x')
    expect(getSettings()).toEqual({ apiKey: 'sk-x' })

    const iso = '2026-12-11T12:34:56.000Z'
    expect(setLastBackupAt(iso)).toBe(true)
    expect(getLastBackupAt()).toBe(iso)

    const listener = vi.fn()
    const unsubscribe = subscribeSettings(listener)

    expect(saveLanguage('vi')).toBe(true)
    expect(localStorage.getItem('manibook.language')).toBe('vi')
    expect(getLanguage()).toBe('vi')
    expect(listener).toHaveBeenCalledTimes(1)

    expect(saveTheme('dark')).toBe(true)
    expect(localStorage.getItem('manibook.theme')).toBe('dark')
    expect(getTheme()).toBe('dark')
    expect(listener).toHaveBeenCalledTimes(2)

    expect(saveLanguage('fr')).toBe(false)
    expect(localStorage.getItem('manibook.language')).toBe('vi')
    expect(getLanguage()).toBe('vi')
    expect(listener).toHaveBeenCalledTimes(2)

    expect(saveTheme('blue')).toBe(false)
    expect(localStorage.getItem('manibook.theme')).toBe('dark')
    expect(getTheme()).toBe('dark')
    expect(listener).toHaveBeenCalledTimes(2)

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked')
    })

    expect(getSettings()).toEqual({ apiKey: '' })
    expect(getTheme()).toBe('auto')
    expect(getLanguage()).toBe('en')
    expect(getLastBackupAt()).toBeNull()

    expect(saveApiKey('sk-y')).toBe(false)
    expect(saveLanguage('en')).toBe(false)
    expect(saveTheme('light')).toBe(false)
    expect(setLastBackupAt('2026-12-12T00:00:00.000Z')).toBe(false)
    expect(listener).toHaveBeenCalledTimes(2)

    unsubscribe()
  })
})
