import { describe, expect, it, vi } from 'vitest'
import {
  getLastBackupAt,
  getSettings,
  saveApiKey,
  saveModel,
  setLastBackupAt,
} from './settings'

describe('settings', () => {
  it('T23: reads defaults, saves trimmed API key, validates model ids, and tracks last backup', () => {
    expect(getSettings()).toEqual({
      apiKey: '',
      model: 'claude-opus-5-5',
    })
    expect(getLastBackupAt()).toBeNull()

    saveApiKey('  sk-ant-x  ')
    expect(getSettings().apiKey).toBe('sk-ant-x')

    expect(saveModel('claude-haiku-5-5')).toBe(true)
    expect(getSettings().model).toBe('claude-haiku-5-5')

    expect(saveModel('gpt-4' as never)).toBe(false)
    expect(getSettings().model).toBe('claude-haiku-5-5')

    const iso = '2026-12-11T12:34:56.000Z'
    setLastBackupAt(iso)
    expect(getLastBackupAt()).toBe(iso)
  })

  it('T24: falls back safely when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage blocked')
    })

    expect(getSettings()).toEqual({
      apiKey: '',
      model: 'claude-opus-5-5',
    })
    expect(() => saveApiKey('sk-ant-x')).not.toThrow()
    expect(() => saveModel('claude-haiku-5-5')).not.toThrow()
    expect(() => setLastBackupAt('2026-12-11T00:00:00.000Z')).not.toThrow()
    expect(getLastBackupAt()).toBeNull()
  })
})
