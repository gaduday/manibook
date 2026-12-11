# UI

Three screens chosen by the hash router. Styles in `src/styles.css`.

## Key files

- `src/lib/router.ts`: `parseHash` (see [[architecture]]), `navigate(path)` sets `location.hash`, `useRoute()` listens to `hashchange`.
- `src/screens/BookingList.tsx`:
  - Upcoming/Past tabs, search box, day groups with `formatDayLabel` ("Today", "Tomorrow", "Yesterday", or "Mon, Dec 15").
  - Keeps `today` fresh: on `visibilitychange`, `focus`, `pageshow`, and every 60 s, so a Home Screen app left open past midnight regroups.
- `src/screens/BookingEditor.tsx`:
  - Create (`#/new`) and edit (`#/booking/<id>`) in one screen. Holds `AiImportPanel` and `BookingForm`.
  - `handleSave`: save errors show "Could not save. Check that this phone has free storage." and keep the form. "Save & add to Calendar" ignores an `.ics` failure after a successful save and still goes to `#/`.
  - Delete asks `window.confirm('Delete this booking?')`.
- `src/screens/Settings.tsx`: API key, model radio (`MODELS`), Download backup (`deliverFile`), Restore (`parseBackup` → confirm → `importBackup`), last backup date. The last backup time is saved only when the file was shared or downloaded, not cancelled.
- `src/components/BookingForm.tsx`: controlled form for `BookingInput`, network `<select>` from `NETWORKS`, native date and time inputs.
- `src/components/AiImportPanel.tsx`: see [[modules/ai-import]].
- `src/lib/group.ts:groupBookings`: splits by local date string vs today. Upcoming sorts ascending, Past descending; bookings inside a day sort by `start`.
- `src/lib/search.ts`: `normalizeText` removes accents (and maps `đ` → `d`) so "nguyen" finds "Nguyễn". `matchesQuery` needs every word to match name, handle or note.

## Extending

- New screen: add a `Route` variant and a branch in `parseHash`, a `case` in `src/App.tsx`, and a router test in `src/lib/router.test.ts`.
- UI strings are inline English in the components. Tests match them by exact text, so change both together.

## Traps

- `src/main.tsx` renders in `StrictMode`, so effects run twice in dev only.
- A time-zone change while the list stays open does not regroup until the next refresh trigger (known, not fixed).
