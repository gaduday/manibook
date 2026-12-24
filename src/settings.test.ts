import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getAiKeys,
  getApiKey,
  getLanguage,
  getLastBackupAt,
  getMainAi,
  getTheme,
  saveApiKey,
  saveLanguage,
  saveMainAi,
  saveTheme,
  setLastBackupAt,
  subscribeSettings,
} from './settings'

const origLanguage = Object.getOwnPropertyDescriptor(navigator, 'language')

afterEach(() => {
  if (origLanguage) {
    Object.defineProperty(navigator, 'language', origLanguage)
  } else {
    Reflect.deleteProperty(navigator, 'language')
  }
})

describe('settings', () => {
  it('DS-T8: handles DeepSeek key, language/theme defaults, validation, subscriptions, and storage errors', () => {
    Object.defineProperty(navigator, 'language', {
      value: 'en-US',
      configurable: true,
    })

    expect(getApiKey('deepseek')).toBe('')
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
    expect(getApiKey('deepseek')).toBe('')

    expect(saveApiKey('deepseek', '  sk-x  ')).toBe(true)
    expect(localStorage.getItem('manibook.deepseekApiKey')).toBe('sk-x')
    expect(getApiKey('deepseek')).toBe('sk-x')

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

    expect(getApiKey('deepseek')).toBe('')
    expect(getTheme()).toBe('auto')
    expect(getLanguage()).toBe('en')
    expect(getLastBackupAt()).toBeNull()

    expect(saveApiKey('deepseek', 'sk-y')).toBe(false)
    expect(saveLanguage('en')).toBe(false)
    expect(saveTheme('light')).toBe(false)
    expect(setLastBackupAt('2026-12-12T00:00:00.000Z')).toBe(false)
    expect(listener).toHaveBeenCalledTimes(2)

    unsubscribe()
  })

  it('GM-T14: Gemini is the main AI by default; each AI keeps its own key; the main AI comes first', () => {
    // A phone that only has a DeepSeek key from before.
    localStorage.setItem('manibook.deepseekApiKey', 'sk-old')
    expect(getMainAi()).toBe('gemini')
    expect(getAiKeys()).toEqual([
      { ai: 'gemini', apiKey: '' },
      { ai: 'deepseek', apiKey: 'sk-old' },
    ])

    expect(saveApiKey('gemini', ' g-1 ')).toBe(true)
    expect(localStorage.getItem('manibook.geminiApiKey')).toBe('g-1')
    expect(getApiKey('deepseek')).toBe('sk-old')

    expect(saveMainAi('deepseek')).toBe(true)
    expect(localStorage.getItem('manibook.mainAi')).toBe('deepseek')
    expect(getAiKeys()).toEqual([
      { ai: 'deepseek', apiKey: 'sk-old' },
      { ai: 'gemini', apiKey: 'g-1' },
    ])

    expect(saveMainAi('claude')).toBe(false)
    expect(getMainAi()).toBe('deepseek')
    localStorage.setItem('manibook.mainAi', 'nope')
    expect(getMainAi()).toBe('gemini')
  })
})
