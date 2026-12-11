# Testing

Vitest + jsdom + Testing Library. 49 tests in 16 files as of 2026-12-12. All run in a few seconds.

## Layout

- Tests sit next to the code: `src/**/<name>.test.ts(x)`.
- `src/test/setup.ts` (from `vite.config.ts` `test.setupFiles`):
  - `fake-indexeddb/auto`, so Dexie works in jsdom.
  - Before each test: clears `localStorage`, resets `location.hash`, opens the DB and clears every table.
  - After each test: `cleanup()` and `vi.restoreAllMocks()`.
  - Stubs `URL.createObjectURL` / `revokeObjectURL` when jsdom lacks them.
- `vite.config.ts` pins `test.env.TZ = 'America/Chicago'`, so date tests do not depend on the machine's zone.

## Test IDs

- Test names start with an ID: `T1`–`T41` (original spec), `CR1-*` and `CR2-*` (fixes from code reviews 1 and 2). Example: `it('CR2-O8: a calendar export failure after ...')` in `src/screens/BookingEditor.test.tsx`.
- New tests: use the next free ID, or a prefix naming the task.

## Running

- All: `npm test`.
- One file: `npx vitest run src/db/backup.test.ts`.
- One test: `npx vitest run src/db/backup.test.ts -t "T19"`.
- Watch: `npm run test:watch`.

## Patterns

- Screens: render with props that inject fakes (`extract`, `prepare`), drive with `@testing-library/user-event`, then assert on the DB (`listBookings()`) and `window.location.hash`.
- Claude: tests build fake SDK messages and pass a fake `ExtractClient` to `extractBooking` (`src/ai/extract.test.ts`). No network.
- Time: pass `now` explicitly (`createBooking(input, now)`, `buildIcs(b, { now })`, `buildExtractRequest({ now, ... })`) instead of faking timers where possible.
- `navigator.share` / `canShare`: set them with `Object.defineProperty(navigator, ...)` and restore the saved descriptors in `afterEach` (`src/screens/Settings.test.tsx`). `vi.restoreAllMocks()` does not undo `defineProperty`.
- Other browser APIs: stub with `vi.spyOn` (for example `URL.createObjectURL` in `CR2-O8`); `vi.restoreAllMocks()` in `src/test/setup.ts` undoes it.

## Not covered by tests

- Real Claude calls, real image decoding, iOS share sheet and `.ics` handling, service worker behavior. Check these by hand on an iPhone.
