# Calendar, files and contact links

`.ics` export for iPhone Calendar reminders, how files leave the app, and links that open the client's chat.

## Key files

- `src/lib/ics.ts`:
  - `buildIcs(booking, { now, durationMin = 60, alarmMinBefore = 60, lang = 'en' })`: one `VEVENT` with a `VALARM` (`TRIGGER:-PT60M`, alarm text `Reminder` / `Nhắc lịch`). `DESCRIPTION` lines, each only if non-empty: `<Network>: <handle>`, `Phone:`/`SĐT: <phone>`, `serviceSummary`, note. `PRODID`/`UID ...@manibook` unchanged on purpose (re-adding updates the same event).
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

## Contact links (`src/lib/contact.ts`)

- `isValidPhone(value)`: 8–15 digits, only digits, spaces and `+ - . ( )`; `''` → false. `phoneLink(phone)` → `{ href: 'tel:<digits, leading + kept>', kind: 'call' }` or `null`.

- `contactLink(network, handle)` → `{ href, kind: 'message' | 'call' }` or `null`. Rules in order:
  - `http(s)://` URL that parses → as-is. Bare web address (`facebook.com/x`) → `https://` + it.
  - Phone (8–15 digits, only digits/space/`+-.()`): `phone` → `tel:` (call), `sms` → `sms:`, `zalo` → `https://zalo.me/<digits>`, `whatsapp` → `https://wa.me/<digits>`, other networks → `tel:` (call).
  - Username (`@` optional, `[A-Za-z0-9._-]{1,64}`): Instagram `instagram.com/u`, Threads `threads.net/@u`, TikTok `tiktok.com/@u`, Facebook `m.me/u`; other networks → `null`.
- Never builds any other scheme from user text (`javascript:`, `data:` → `null`). Handles come from the AI, backups and typing, so this is the safety boundary.
- WhatsApp needs an international number; a local `090…` number gives a `wa.me` link that may not open the right chat.

