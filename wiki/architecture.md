# Architecture

Single-page React app, static files only. All state lives in the browser of one phone.

## Layers

| Folder | Holds | Depends on |
|---|---|---|
| `src/lib/` | Pure logic: types, networks, datetime, search, group (days, clients), booking texts, merge, ics, files, router; in-memory list state (`listView.ts`) | `src/i18n/strings.ts` |
| `src/db/` | Dexie database, booking CRUD, backup/restore | `src/lib/` |
| `src/ai/` | Image resizing, Gemini and DeepSeek requests, backup AI, rules on the answer | `src/lib/`, `src/i18n/strings.ts` |
| `src/i18n/` | `strings.ts` (all UI texts, en + vi), `useT.ts` (hooks) | `src/settings.ts` |
| `src/settings.ts` | AI keys, main AI, language, theme, last-backup time in `localStorage`; change listeners | `src/i18n/strings.ts` (types) |
| `src/components/` | `BookingForm`, `AiImportPanel`, `ClientList`, `BackButton` | all of the above |
| `src/screens/` | `BookingList`, `BookingEditor`, `Settings` | all of the above |
| `src/App.tsx` | Picks a screen from `useRoute()` | screens |
| `src/main.tsx` | Applies theme and `<html lang>` before render and on every settings change (`src/lib/theme.ts`), asks for persistent storage, renders `<App>` in StrictMode | — |

## Routes (`src/lib/router.ts:parseHash`)

| Hash | Screen |
|---|---|
| `#/` or anything unknown | `BookingList` |
| `#/new` | `BookingEditor` (create) |
| `#/booking/<id>` | `BookingEditor` (edit), keyed by id in `src/App.tsx` |
| `#/settings` | `Settings` |

Hash routing avoids 404s on GitHub Pages, which has no SPA rewrite.

## Data flow

1. Create/edit: `BookingForm` edits a `BookingInput` (`src/lib/types.ts`) → `createBooking` / `updateBooking` (`src/db/bookings.ts`) → stored `Booking` with `start = "YYYY-MM-DDTHH:mm"`.
2. AI fill: `AiImportPanel` → `prepareImage` (`src/ai/image.ts`) → `extractWithBackup` (`src/ai/extract.ts`: main AI, then the other one if it fails) → `BookingInput` draft → `mergeDraft` (`src/lib/merge.ts`) into the latest form, changed fields highlighted. Nothing is saved until the user taps Save.
3. Calendar: `buildIcs` (`src/lib/ics.ts`) → `downloadFile` (`src/lib/files.ts`) → iOS opens the `.ics`.
4. Backup: `exportBackup` (`src/db/backup.ts`) → `deliverFile` (share sheet or download). Restore: file input → `parseBackup` → confirm → `importBackup` (upsert by id).

## External services

- Gemini API (`https://generativelanguage.googleapis.com/v1beta/models/gemini-helium:generateContent`) and DeepSeek API (`https://api.deepseek.com/chat/completions`), called from the browser with `fetch`; both allow CORS. The keys are the user's own and stay in `localStorage` (`src/settings.ts`). Screenshots and chat text go to an AI only when the user taps Fill form: to the main AI, and to the backup only if the main one fails.
- Message/Call links open other apps (Instagram, Messenger, Zalo, WhatsApp, `tel:`, `sms:`), built by `src/lib/contact.ts`.
- GitHub Pages hosts the build. No other network calls.

## Build and deploy

- `vite.config.ts` sets `base: '/'`, the PWA manifest (`start_url` and `scope` `/`, `display: standalone`) and `registerType: 'autoUpdate'`.
- Custom domain `bobeo.app` is set in the repo's Pages settings (see [[gotchas]] → Custom domain).
- `.github/workflows/deploy.yml`: job `build` (Node 22, `npm ci`, `npm test`, `npm run build`, upload `dist`) → job `deploy` (`actions/deploy-pages`). Workflow permission is `contents: read`. Only `deploy` gets `pages: write` and `id-token: write`.
