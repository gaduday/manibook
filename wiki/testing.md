# Testing

Vitest + jsdom + Testing Library. 91 tests in 22 files as of 2026-12-14 (after bea-domain). All run in a few seconds.

## Layout

- Tests sit next to the code: `src/**/<name>.test.ts(x)`.
- `src/test/setup.ts` (from `vite.config.ts` `test.setupFiles`):
  - `fake-indexeddb/auto`, so Dexie works in jsdom.
  - Before each test: clears `localStorage`, resets `location.hash`, opens the DB and clears every table.
  - After each test: `cleanup()` and `vi.restoreAllMocks()`.
  - Stubs `URL.createObjectURL` / `revokeObjectURL` when jsdom lacks them.
- `vite.config.ts` pins `test.env.TZ = 'America/Chicago'`, so date tests do not depend on the machine's zone.

## Test IDs

- Test names start with an ID: `T1`–`T41` (original spec), `CR1-*` and `CR2-*` (fixes from code reviews 1 and 2), `DS-T1`–`DS-T25` (deepseek-phone-ui: DeepSeek, i18n, theme, contact links, phone UI), `BE-T1`–`BE-T23` (bea-brand: services, phone, branding, colors, back arrow), `DOM-T1` (bea-domain: root base path and README URL). Example: `it('DS-T23: merges AI draft against edits made while loading')` in `src/screens/BookingEditor.test.tsx`.
- New tests: use the next free ID, or a prefix naming the task.

## Running

- All: `npm test`.
- One file: `npx vitest run src/db/backup.test.ts`.
- One test: `npx vitest run src/db/backup.test.ts -t "T19"`.
- Watch: `npm run test:watch`.

## Patterns

- Screens: render with props that inject fakes (`extract`, `prepare`), drive with `@testing-library/user-event`, then assert on the DB (`listBookings()`) and `window.location.hash`.
- Files on disk (`src/branding.test.ts`, BE-T21 in `src/lib/theme.test.ts`): `/// <reference types="node" />` at the top (the app tsconfig only has `vite/client` types), read with `node:fs`, parse HTML with `DOMParser`, read PNG size from the IHDR chunk.
- Legacy records: put an object without the new fields straight into `db.bookings` and read it back through `getBooking`/`listBookings` (BE-T6).
- DeepSeek: tests pass a fake `fetchImpl` to `extractBooking` that returns OpenAI-format JSON or an HTTP status (`src/ai/extract.test.ts`). No network.
- Language: set `saveLanguage('vi')` before render; components re-render through `subscribeSettings`. Theme tests check `html[data-theme]` and both `theme-color` metas (`src/lib/theme.test.ts`).
- Clipboard: stub `navigator.clipboard.read` with `Object.defineProperty` and restore it in `afterEach` with `Reflect.deleteProperty` (`src/components/AiImportPanel.test.tsx`).
- Time: pass `now` explicitly (`createBooking(input, now)`, `buildIcs(b, { now })`, `buildExtractRequest({ now, ... })`) instead of faking timers where possible.
- `navigator.share` / `canShare`: set them with `Object.defineProperty(navigator, ...)` and restore the saved descriptors in `afterEach` (`src/screens/Settings.test.tsx`). `vi.restoreAllMocks()` does not undo `defineProperty`.
- Other browser APIs: stub with `vi.spyOn` (for example `URL.createObjectURL` in `CR2-O8`); `vi.restoreAllMocks()` in `src/test/setup.ts` undoes it.

## Live DeepSeek check (by hand, needs a key)

- Load the real `extractBooking` with Vite's `createServer({ server: { middlewareMode: true } })` + `ssrLoadModule('/src/ai/extract.ts')` in a Node script, then call it with a screenshot and a chat text.
- Read the key from a file passed as an argument; never put it in the script, the repo, or a log. Delete the file afterwards.
- Result on 2026-12-12 (`deepseek-flash`): screenshot 1.0 s, text 0.5 s, all fields right — see [[modules/ai-import]].

## Phone screenshots

- `npm run build && npx vite preview`, then Playwright with `chromium.launch({ channel: 'chrome' })` (the cached Playwright browser may be missing) at 390×844, `deviceScaleFactor: 2`.
- Seed data by driving the UI or by writing `localStorage` (`manibook.language`, `manibook.theme`) before `goto`.
- For dark mode, open a fresh context with `colorScheme: 'dark'` or set the theme setting. `emulateMedia` on an open page catches the CSS color transition halfway and looks wrong.

## Not covered by tests

- Real image decoding, iOS share sheet and `.ics` handling, `navigator.clipboard.read` permission prompt, Home Screen install, service worker behavior. Check these by hand on an iPhone.
