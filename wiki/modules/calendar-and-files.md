# Calendar and files

`.ics` export for iPhone Calendar reminders, and how files leave the app.

## Key files

- `src/lib/ics.ts`:
  - `buildIcs(booking, { now, durationMin = 60, alarmMinBefore = 60 })`: one `VEVENT` with a `VALARM` (`TRIGGER:-PT60M`).
  - `UID` is `<booking id>@manibook`.
  - `SUMMARY` is `💅 <name>`. `DESCRIPTION` is `<Network>: <handle>` then the note.
  - `DTSTART`/`DTEND` are floating local times (`YYYYMMDDTHHmmss`, no `Z`, no `TZID`). `formatFloatingDateTime` uses `Date.UTC` only for minute arithmetic.
  - Text is escaped (`\\`, `\;`, `\,`, `\n`). Lines fold at 75 UTF-8 bytes with CRLF endings (RFC 5545).
  - `icsFileName`: `<accent-free-name-slug>-<YYYY-MM-DD>.ics`, fallback slug `booking`.
- `src/lib/files.ts`:
  - `downloadFile`: blob URL + hidden `<a download>`, revokes the URL after 1 s.
  - `deliverFile`: uses `navigator.share({ files })` when `canShare` allows it. Returns `'shared'`, `'cancelled'` (AbortError) or falls back to download (`'downloaded'`).
  - `shareOrDownload`: same, returns nothing.
- `src/screens/BookingEditor.tsx:downloadBookingIcs`: builds the file (`text/calendar;charset=utf-8`) and calls `downloadFile`.

## Traps

- Not yet checked on a real iPhone: the `.ics` download from the standalone Home Screen app, and the backup share sheet. If the download does nothing in standalone mode, try `deliverFile` (share sheet) for `.ics` too.
- jsdom has no `URL.createObjectURL`. `src/test/setup.ts` stubs it when missing.
