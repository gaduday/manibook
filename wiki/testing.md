# Testing

Vitest + jsdom + Testing Library. 143 tests in 28 files as of 2026-12-24 (after gemini). All run in a few seconds.

## Layout

- Tests sit next to the code: `src/**/<name>.test.ts(x)`.
- `src/test/setup.ts` (from `vite.config.ts` `test.setupFiles`):
  - `fake-indexeddb/auto`, so Dexie works in jsdom.
  - Before each test: clears `localStorage`, resets the list view (`resetListView`) and `location.hash`, opens the DB and clears every table.
  - After each test: `cleanup()` and `vi.restoreAllMocks()`.
  - Stubs `URL.createObjectURL` / `revokeObjectURL` when jsdom lacks them.
- `vite.config.ts` pins `test.env.TZ = 'America/Chicago'`, so date tests do not depend on the machine's zone.

## Test IDs

- Test names start with an ID: `T1`–`T41` (original spec), `CR1-*` and `CR2-*` (fixes from code reviews 1 and 2), `DS-T1`–`DS-T25` (deepseek-phone-ui: DeepSeek, i18n, theme, contact links, phone UI), `BE-T1`–`BE-T23` (bea-brand: services, phone, branding, colors, back arrow), `DOM-T1` (bea-domain: root base path and README URL), `AD-T1`–`AD-T19` (ai-dates: Vietnamese day/time words, date labels, holidays, lunar calendar, phone guard, two-request flow), `NW-T1`–`NW-T7` (ai-network: chat app from the screen layout, blank-reply retry), `FX-T1`–`FX-T2` and `AD-T20` (ai-context-fix: part of day from earlier messages, name from the header), `GM-T1`–`GM-T20`, `AD-T21`, `NW-T8`–`NW-T9` (gemini: Gemini format, backup AI, keys per AI, week from earlier messages, SMS and WhatsApp rules). Example: `it('DS-T23: merges AI draft against edits made while loading')` in `src/screens/BookingEditor.test.tsx`.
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
- AI: tests pass a fake `fetchImpl` that answers in the AI's own format or with an HTTP status. One AI: `extractBooking` (`src/ai/extract.test.ts`). Main and backup: `extractWithBackup` with `fakeAis` (`src/ai/backup.test.ts`). No network.
- Language: set `saveLanguage('vi')` before render; components re-render through `subscribeSettings`. Theme tests check `html[data-theme]` and both `theme-color` metas (`src/lib/theme.test.ts`).
- Clipboard: stub `navigator.clipboard.read` with `Object.defineProperty` and restore it in `afterEach` with `Reflect.deleteProperty` (`src/components/AiImportPanel.test.tsx`).
- Time: pass `now` explicitly (`createBooking(input, now)`, `buildIcs(b, { now })`, `buildPrompt({ now, ... })`) instead of faking timers where possible.
- `navigator.share` / `canShare`: set them with `Object.defineProperty(navigator, ...)` and restore the saved descriptors in `afterEach` (`src/screens/Settings.test.tsx`). `vi.restoreAllMocks()` does not undo `defineProperty`.
- Other browser APIs: stub with `vi.spyOn` (for example `URL.createObjectURL` in `CR2-O8`); `vi.restoreAllMocks()` in `src/test/setup.ts` undoes it.

## AI test set (live Gemini or DeepSeek, needs a key)

- `GEMINI_KEY_FILE=<file outside the repo> npm run eval:ai -- --runs 2` (or `DEEPSEEK_KEY_FILE=… npm run eval:ai -- --ai deepseek --runs 2`) runs the made-up chats in `scripts/eval-ai/cases.json` (pasted text, plus screenshots in `scripts/eval-ai/shots/`) through the real `extractBooking` and lists every wrong field. Options: `--parallel 12` (default 6; 44 chats take about 15 s), `--only E1,S2`, `--out result.json`, `--thinking low` (Gemini), `--temperature 0` (DeepSeek).
- When both AIs score 100%, add harder chats: that is how the wrong-week and Vietnamese SMS bugs were found (2026-12-24).
- Screenshots are look-alikes drawn with made-up people and no app name, in each app's layout (header order, buttons, message bar). Never commit the user's real screenshots, and never redraw one with its own words: write a new chat (other name, number, day, hour, service, wording) that tests the same rule. Keep real ones in the scratchpad and run them with a one-off script.
- Each case fixes "today" (`now`), so expected answers never change. Fields checked: `name`, `network`, `date`, `time`, `services`, `phone` (`""`) or `phoneDigitsEnd`.
- Run it on both AIs before and after any change to the prompt, `network.ts`, `dateWords.ts` or `holidays.ts`; add a case for each mistake found on the phone.
- The key is read from the file at run time only; never put it in the script, the repo, or a log.
- Scores: see [[modules/ai-import]] → Measured.

## Phone screenshots

- `npm run build && npx vite preview`, then Playwright with `chromium.launch({ channel: 'chrome' })` (the cached Playwright browser may be missing) at 390×844, `deviceScaleFactor: 2`.
- Seed data by driving the UI or by writing `localStorage` (`manibook.language`, `manibook.theme`) before `goto`.
- Many or old bookings: write them straight into IndexedDB (`manibook` → `bookings`), then reload. Include dates in another year: they are the longest labels.
- For dark mode, open a fresh context with `colorScheme: 'dark'` or set the theme setting. `emulateMedia` on an open page catches the CSS color transition halfway and looks wrong.

## Not covered by tests

- Real image decoding, iOS share sheet and `.ics` handling, `navigator.clipboard.read` permission prompt, Home Screen install, service worker behavior. Check these by hand on an iPhone.
