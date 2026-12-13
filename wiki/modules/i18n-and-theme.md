# Language and theme

English/Vietnamese UI and Auto/Light/Dark appearance, both chosen in Settings and stored on the phone.

## Key files

- `src/i18n/strings.ts`: `Lang = 'en' | 'vi'`, `LANGS` (labels always `English` / `Tiếng Việt`), `isLang`, `interface Strings`, `STRINGS: Record<Lang, Strings>`.
  - Plain strings plus functions for counts and values: `filled(n)`, `screenshotAlt(n)`, `lastBackup(date)`, `restoreConfirm(n)`, `restoreResult(a,u,s)`.
  - Nested maps: `networks` (brand names unchanged; `sms`/`phone`/`other` translated), `extractErrors` (one per `ExtractErrorKind`), and `serviceLabels` (one per `ServiceId`; read through `serviceLabel(id, lang)` in `src/lib/services.ts`).
  - `appName` is `Béa` in both languages.
  - `locale`: `en-US` / `vi-VN`, used by `formatDayLabel`, `formatTime`, and the backup date.
- `src/i18n/useT.ts`: `useLanguage()` and `useTheme()` via `useSyncExternalStore(subscribeSettings, getLanguage|getTheme)`; `useT()` = `STRINGS[useLanguage()]`. No provider: components work in tests without wrappers.
- `src/settings.ts`: `getLanguage`/`saveLanguage`, `getTheme`/`saveTheme`, `subscribeSettings` (see [[modules/storage]]).
- `src/lib/theme.ts`:
  - `applyTheme('dark'|'light')` sets `html[data-theme]`; `'auto'` removes it.
  - Both `<meta name="theme-color">` tags in `index.html` (media light `#f7edec`, media dark `#120e0e`) get the forced color, or their own color in auto.
  - `applyLanguage(lang)` sets `<html lang>`.
- `src/main.tsx`: applies both before the first render and again on every settings change.
- `src/styles.css`: Béa palette tokens (see [[modules/branding]]). Dark tokens under `@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) }` and again under `:root[data-theme='dark']`. Text on an accent background uses `var(--on-accent)` (white in light, near-black in dark, because the dark accent is blush).

## Other places that take `lang`

- `formatDayLabel(date, today, lang)`, `formatTime(time, lang)` (`src/lib/datetime.ts`). Vietnamese time is 24-hour (`14:30`, `9:05`).
- `networkLabel(id, lang)` (`src/lib/networks.ts`).
- `buildIcs(booking, { now, lang })` (`src/lib/ics.ts`): network label and alarm text (`Reminder` / `Nhắc lịch`).
- The AI prompt stays English; the model writes the note in the chat's language.

## Extending

- New language: add it to `Lang`, `LANGS`, `isLang`, and a full `STRINGS` entry; the DS-T7 test checks that keys match.
- New color: define the token in `:root`, both dark blocks, and check pressed/disabled states in both themes.
