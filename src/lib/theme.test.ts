import { afterEach, describe, expect, it } from 'vitest'
import { applyLanguage, applyTheme } from './theme'

afterEach(() => {
  delete document.documentElement.dataset.theme
  document.documentElement.removeAttribute('lang')
  for (const meta of document.head.querySelectorAll('meta[name="theme-color"]')) {
    meta.remove()
  }
})

describe('theme', () => {
  it('DS-T11: applies data-theme, theme-color metas, and document lang safely', () => {
    const lightMeta = document.createElement('meta')
    lightMeta.name = 'theme-color'
    lightMeta.content = '#f2f2f7'
    lightMeta.media = '(prefers-color-scheme: light)'

    const darkMeta = document.createElement('meta')
    darkMeta.name = 'theme-color'
    darkMeta.content = '#000000'
    darkMeta.media = '(prefers-color-scheme: dark)'

    document.head.append(lightMeta, darkMeta)

    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(lightMeta.content).toBe('#000000')
    expect(darkMeta.content).toBe('#000000')

    applyTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(lightMeta.content).toBe('#f2f2f7')
    expect(darkMeta.content).toBe('#f2f2f7')

    applyTheme('auto')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(lightMeta.content).toBe('#f2f2f7')
    expect(darkMeta.content).toBe('#000000')

    applyLanguage('vi')
    expect(document.documentElement.lang).toBe('vi')

    lightMeta.remove()
    darkMeta.remove()
    expect(() => applyTheme('dark')).not.toThrow()
    expect(() => applyTheme('light')).not.toThrow()
    expect(() => applyTheme('auto')).not.toThrow()
  })
})
