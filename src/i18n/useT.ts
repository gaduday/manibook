import { useSyncExternalStore } from 'react'
import {
  type Theme,
  getLanguage,
  getTheme,
  subscribeSettings,
} from '../settings'
import { type Lang, STRINGS, type Strings } from './strings'

export function useLanguage(): Lang {
  return useSyncExternalStore(subscribeSettings, getLanguage)
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribeSettings, getTheme)
}

export function useT(): Strings {
  return STRINGS[useLanguage()]
}
