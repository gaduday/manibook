# Conventions

Standards the reviewer enforces, with the file that shows each pattern.

## Structure

- Pure logic goes in `src/lib/` with a unit test next to it (`foo.ts` + `foo.test.ts`). Components and screens stay thin and call it.
- Database access only through `src/db/bookings.ts` and `src/db/backup.ts`. Screens never call `db.bookings` directly.
- `localStorage` only through `src/settings.ts`, wrapped in try/catch (`readStorage`, `writeStorage`). Write helpers return `boolean`; the screen shows an error on `false`.
- Side-effect dependencies are injectable props with real defaults (`extract`, `prepare` in `src/screens/BookingEditor.tsx` and `src/components/AiImportPanel.tsx`).

## Errors

- Typed errors: an `Error` subclass with a `kind` string union (`ExtractError` in `src/ai/extract.ts`, `BackupError` in `src/db/backup.ts`).
- One map from kind to user text (`ERROR_MESSAGES` in `src/ai/extract.ts`). Messages are short, plain English, and say what to do next.
- A failure after a successful save must not lose the save or block navigation (`handleSave` in `src/screens/BookingEditor.tsx`).

## Untrusted input

- AI replies and backup files are cleaned field by field, never trusted as `Booking`:
  - unknown network → `'other'` (`isNetworkId` in `src/lib/networks.ts`)
  - AI: invalid date or time → `''` (`parseExtractResponse`)
  - backup: invalid record → skipped and counted (`sanitizeBooking`)
- Ids from outside must match `/^[A-Za-z0-9_-]{1,64}$/` (`src/db/backup.ts`).
- `decodeURIComponent` on the hash is wrapped in try/catch (`src/lib/router.ts:parseHash`).

## Dates and times

- Store and compare `YYYY-MM-DD` / `HH:mm` strings. Use `toLocalDateString`, `toStart`, `splitStart`, `isValidDate`, `isValidTime` from `src/lib/datetime.ts`.
- Do not parse `start` with `new Date(start)` for logic. Format for display with `formatDayLabel` / `formatTime`.

## Secrets and privacy

- The Claude API key never leaves `localStorage` except in the request to Claude. It is never in backups, logs or test fixtures (tests use fake keys like `sk-ant-x`).
- No analytics and no other network calls.

## Recipes

- New network: [[modules/ai-import]] → Extending.
- New field: [[modules/ai-import]] → Extending.
- New screen: [[modules/ui]] → Extending.
- DB schema change: [[modules/storage]] → Extending.
