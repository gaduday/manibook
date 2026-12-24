# Conventions

Standards the reviewer enforces, with the file that shows each pattern.

## Structure

- Pure logic goes in `src/lib/` with a unit test next to it (`foo.ts` + `foo.test.ts`). Components and screens stay thin and call it.
- Database access only through `src/db/bookings.ts` and `src/db/backup.ts`. Screens never call `db.bookings` directly.
- `localStorage` only through `src/settings.ts`, wrapped in try/catch (`readStorage`, `writeStorage`). Write helpers return `boolean`; the screen shows an error on `false`.
- Side-effect dependencies are injectable props or parameters with real defaults (`extract`, `prepare` in `src/screens/BookingEditor.tsx` and `src/components/AiImportPanel.tsx`; `fetchImpl` in `extractBooking`).
- An async result (AI draft) merges into the latest state through a ref (`latestFormRef` in `src/screens/BookingEditor.tsx`), never into state captured when the call started.

## Errors

- Typed errors: an `Error` subclass with a `kind` string union (`ExtractError` in `src/ai/errors.ts`, `BackupError` in `src/db/backup.ts`).
- One map from kind to user text, per language (`STRINGS[lang].extractErrors`, functions of the AI's label and site, read through `extractErrorMessage(err, lang)` in `src/ai/errors.ts`). Messages are short and say what to do next.
- A failure after a successful save must not lose the save or block navigation (`handleSave` in `src/screens/BookingEditor.tsx`).

## Untrusted input

- AI replies and backup files are cleaned field by field, never trusted as `Booking`:
  - unknown network → `'other'` (`isNetworkId` in `src/lib/networks.ts`)
  - AI: invalid date or time → `''` (`parseReply`)
  - backup: invalid record → skipped and counted (`sanitizeBooking`)
- Links built from a handle go only through `contactLink` (`src/lib/contact.ts`), which emits only http(s), `tel:`, `sms:` and known chat hosts.
- Ids from outside must match `/^[A-Za-z0-9_-]{1,64}$/` (`src/db/backup.ts`).
- `decodeURIComponent` on the hash is wrapped in try/catch (`src/lib/router.ts:parseHash`).

## Dates and times

- Store and compare `YYYY-MM-DD` / `HH:mm` strings. Use `toLocalDateString`, `toStart`, `splitStart`, `isValidDate`, `isValidTime` from `src/lib/datetime.ts`.
- Do not parse `start` with `new Date(start)` for logic. Format for display with `formatDayLabel` / `formatTime`.

## Secrets and privacy

- An API key never leaves `localStorage` except in its own AI's header: `x-goog-api-key` to `generativelanguage.googleapis.com`, `Authorization` to `api.deepseek.com`. Keys are never in URLs, backups, logs, error texts or test fixtures (tests use fake keys like `sk-1`, `g-1`).
- No analytics and no other network calls.

## Text and language

- Every visible text comes from `useT()` / `STRINGS` (`src/i18n/strings.ts`) with both `en` and `vi`. No literal UI strings in components.
- Helpers that produce visible text take `lang` (`formatDayLabel`, `formatTime`, `networkLabel`, `buildIcs`).
- When a change rewords an English text, grep the tests for the old text: tests match texts exactly.

## Phone UI

Easy one-hand use on an iPhone is the top priority. The reviewer checks:

- Touch targets at least 44×44 px; `touch-action: manipulation`; a visible pressed state.
- The main action (Save) is always on screen: sticky `.action-bar` outside the form (`src/screens/BookingEditor.tsx`).
- On a validation error, focus and center the first invalid field.
- Destructive actions sit apart from the main ones (`.danger-zone`) and ask to confirm.
- Inputs use the right `type` (`date`, `time`, `tel` for phone, `password` for the key) and font size ≥ 16 px so iOS does not zoom on focus.
- Pick-from-a-list fields with few options use tappable chips (`<button aria-pressed>` in a `<fieldset>`), not a `<select>` (services in `src/components/BookingForm.tsx`).
- Icon-only buttons have an `aria-label` from `STRINGS` and an `aria-hidden` SVG (`src/components/BackButton.tsx`).
- Colors only through the tokens in `src/styles.css`; text on an accent background uses `var(--on-accent)`. Body and muted text keep ≥ 4.5:1 contrast on `--bg` and `--surface-subtle`.
- Every color works in light and dark (check the dark accent, which is blush, not black); motion has a `prefers-reduced-motion` fallback that keeps the meaning (static tint for AI-filled fields).
- UI changes are checked with phone-size screenshots (390×844, light and dark, en and vi) — see [[testing]]. List rows must keep their key text visible with long English labels.
- Visual choices (icon, colors, layout) are shown to the user as rendered previews before they decide.

## Recipes

- New network: [[modules/ai-import]] → Extending.
- New field: [[modules/ai-import]] → Extending.
- New screen: [[modules/ui]] → Extending.
- DB schema change: [[modules/storage]] → Extending.
