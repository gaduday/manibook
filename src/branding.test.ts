/// <reference types="node" />
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function readPngDimensions(relPath: string): { width: number; height: number } {
  const buf = fs.readFileSync(path.join(ROOT, relPath))
  expect(buf.subarray(0, 8)).toEqual(PNG_SIGNATURE)
  expect(buf.toString('ascii', 12, 16)).toBe('IHDR')
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  }
}

describe('branding', () => {
  it('BE-T20: configures Béa title, manifest names, and generated PNG icons without icon.svg', () => {
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')
    const doc = new DOMParser().parseFromString(indexHtml, 'text/html')
    expect(doc.title).toBe('Béa')
    expect(
      doc
        .querySelector('meta[name="apple-mobile-web-app-title"]')
        ?.getAttribute('content'),
    ).toBe('Béa')
    const hasIconSvgLink = Array.from(doc.querySelectorAll('link')).some(
      (link) => link.getAttribute('href')?.includes('icon.svg'),
    )
    expect(hasIconSvgLink).toBe(false)

    const viteConfig = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8')
    expect(viteConfig).toMatch(/(?<![\w$])name:\s*'Béa'/)
    expect(viteConfig).toMatch(/(?<![\w$])short_name:\s*'Béa'/)

    expect(readPngDimensions('public/apple-touch-icon-180x180.png')).toEqual({
      width: 180,
      height: 180,
    })
    expect(readPngDimensions('public/pwa-192x192.png')).toEqual({
      width: 192,
      height: 192,
    })
    expect(readPngDimensions('public/pwa-512x512.png')).toEqual({
      width: 512,
      height: 512,
    })
    expect(readPngDimensions('public/maskable-icon-512x512.png')).toEqual({
      width: 512,
      height: 512,
    })

    expect(fs.existsSync(path.join(ROOT, 'public/icon.svg'))).toBe(false)
  })

  it('DOM-T1: serves from the bobeo.app root, with manifest start_url and scope at /', () => {
    const viteConfig = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8')
    expect(viteConfig).toMatch(/(?<![\w$])base:\s*'\/'/)
    expect(viteConfig).toMatch(/(?<![\w$])start_url:\s*'\/'/)
    expect(viteConfig).toMatch(/(?<![\w$])scope:\s*'\/'/)
    expect(viteConfig).not.toContain('/manibook/')

    const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8')
    expect(readme).toContain('https://bobeo.app')
    expect(readme).not.toContain('gaduday.github.io/manibook')
  })
})
