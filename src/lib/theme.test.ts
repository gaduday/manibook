/// <reference types="node" />
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { applyLanguage, applyTheme } from './theme'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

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
    lightMeta.content = '#f7edec'
    lightMeta.media = '(prefers-color-scheme: light)'

    const darkMeta = document.createElement('meta')
    darkMeta.name = 'theme-color'
    darkMeta.content = '#120e0e'
    darkMeta.media = '(prefers-color-scheme: dark)'

    document.head.append(lightMeta, darkMeta)

    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(lightMeta.content).toBe('#120e0e')
    expect(darkMeta.content).toBe('#120e0e')

    applyTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(lightMeta.content).toBe('#f7edec')
    expect(darkMeta.content).toBe('#f7edec')

    applyTheme('auto')
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(lightMeta.content).toBe('#f7edec')
    expect(darkMeta.content).toBe('#120e0e')

    applyLanguage('vi')
    expect(document.documentElement.lang).toBe('vi')

    lightMeta.remove()
    darkMeta.remove()
    expect(() => applyTheme('dark')).not.toThrow()
    expect(() => applyTheme('light')).not.toThrow()
    expect(() => applyTheme('auto')).not.toThrow()
  })

  it('BE-T21: uses Béa light (#f7edec) and dark (#120e0e) theme colors in index.html metas and applyTheme', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
    const doc = new DOMParser().parseFromString(indexHtml, 'text/html')
    const metas = Array.from(doc.querySelectorAll('meta[name="theme-color"]'))
    const mediaOf = (m: Element) =>
      (m.getAttribute('media') ?? '').replace(/\s+/g, '')
    const htmlLightMeta = metas.find(
      (m) => mediaOf(m) === '(prefers-color-scheme:light)',
    )
    const htmlDarkMeta = metas.find(
      (m) => mediaOf(m) === '(prefers-color-scheme:dark)',
    )
    expect(htmlLightMeta?.getAttribute('content')?.toLowerCase()).toBe('#f7edec')
    expect(htmlDarkMeta?.getAttribute('content')?.toLowerCase()).toBe('#120e0e')

    const lightMeta = document.createElement('meta')
    lightMeta.name = 'theme-color'
    lightMeta.content = '#f7edec'
    lightMeta.media = '(prefers-color-scheme: light)'

    const darkMeta = document.createElement('meta')
    darkMeta.name = 'theme-color'
    darkMeta.content = '#120e0e'
    darkMeta.media = '(prefers-color-scheme: dark)'

    document.head.append(lightMeta, darkMeta)

    applyTheme('light')
    expect(lightMeta.content).toBe('#f7edec')
    expect(darkMeta.content).toBe('#f7edec')

    applyTheme('dark')
    expect(lightMeta.content).toBe('#120e0e')
    expect(darkMeta.content).toBe('#120e0e')
  })
})
