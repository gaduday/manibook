import type { Lang } from '../i18n/strings'
import type { Theme } from '../settings'

const LIGHT_COLOR = '#f2f2f7'
const DARK_COLOR = '#000000'

export function applyTheme(theme: Theme): void {
  const root = document.documentElement
  if (theme === 'auto') {
    delete root.dataset.theme
  } else {
    root.dataset.theme = theme
  }

  const metas = document.head.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  )
  for (const meta of metas) {
    if (theme === 'dark') {
      meta.content = DARK_COLOR
    } else if (theme === 'light') {
      meta.content = LIGHT_COLOR
    } else {
      meta.content = meta.media.includes('dark') ? DARK_COLOR : LIGHT_COLOR
    }
  }
}

export function applyLanguage(lang: Lang): void {
  document.documentElement.lang = lang
}
