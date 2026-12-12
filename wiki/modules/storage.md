# Storage

Bookings in IndexedDB through Dexie. Settings in `localStorage`. Backup and restore through a JSON file.

## Key files

- `src/db/db.ts`: database `manibook`, version 1, table `bookings` indexed `'id, start'`.
- `src/db/bookings.ts`:
  - `validateBookingInput`: errors `Enter a name`, `Pick a date`, `Pick a time`.
  - `createBooking`: id from `crypto.randomUUID()`, trims every text field, sets `createdAt` = `updatedAt`.
  - `updateBooking`: read + put inside one `db.transaction('rw', ...)`, keeps `createdAt`, throws `Booking not found`.
  - `deleteBooking`, `getBooking`, `listBookings` (ordered by `start`).
- `src/db/backup.ts`:
  - `exportBackup`: `{ app: 'manibook', version: 1, exportedAt, bookings }`, pretty JSON. Bookings only, never settings or the API key.
  - `parseBackup`: throws `BackupError('not-json')` or `BackupError('not-backup')`. Cleans each record with `sanitizeBooking`; bad records count as `skipped`.
  - `importBackup`: upsert by id in one transaction, returns `{ added, updated, skipped }`.
- `src/settings.ts`: keys `manibook.deepseekApiKey`, `manibook.language` (`en`/`vi`; default `vi` when `navigator.language` starts with `vi`, else `en`), `manibook.theme` (`auto`/`light`/`dark`, default `auto`), `manibook.lastBackupAt`. Reads fall back to defaults; writes return `false` on an invalid value or when storage throws. `subscribeSettings(listener)` fires after each successful language/theme save.
  - The old Claude keys `manibook.apiKey` and `manibook.model` are ignored.

## Booking record (`src/lib/types.ts:Booking`)

- `start` is local wall-clock time `YYYY-MM-DDTHH:mm` with no zone. Build it with `toStart`, split it with `splitStart` (`src/lib/datetime.ts`).
- `createdAt` and `updatedAt` are ISO UTC strings.
- `network` is a `NetworkId` from `src/lib/networks.ts`.

## Backup validation (`sanitizeBooking`)

- `id` must match `/^[A-Za-z0-9_-]{1,64}$/` and is stored as-is. App ids are UUIDs, which match.
- `name` non-empty, `start` must split into a valid date and time.
- Unknown `network` → `'other'`. Missing `handle`/`note` → `''`. Bad timestamps → import time.

## Extending

- Schema change: add `this.version(2).stores(...)` with an `upgrade` in `src/db/db.ts`. Do not edit version 1. Bump the backup `version` only if old files can't be read.
- Restore merges and never deletes. A "replace all" restore would need a new function and a stronger confirm.

## Traps

- All data is only on the phone. Safari can evict it if storage is not persistent. `src/main.tsx` asks `navigator.storage.persist()`. The Settings screen shows the last backup date to nudge backups.
- Tests run against `fake-indexeddb`. `src/test/setup.ts` clears every table before each test.
