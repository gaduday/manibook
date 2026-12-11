# Architecture

Single-page React app, static files only. All state lives in the browser of one phone.

## Layers

| Folder | Holds | Depends on |
|---|---|---|
| `src/lib/` | Pure logic: types, networks, datetime, search, group, merge, ics, files, router | nothing app-level |
| `src/db/` | Dexie database, booking CRUD, backup/restore | `src/lib/` |
| `src/ai/` | Image resizing, Claude request/response | `src/lib/`, `src/settings.ts` (types) |
| `src/settings.ts` | API key, model choice, last-backup time in `localStorage` | — |
| `src/components/` | `BookingForm`, `AiImportPanel` | all of the above |
| `src/screens/` | `BookingList`, `BookingEditor`, `Settings` | all of the above |
| `src/App.tsx` | Picks a screen from `useRoute()` | screens |
| `src/main.tsx` | Asks for persistent storage (`navigator.storage.persist`), renders `<App>` in StrictMode | — |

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
2. AI fill: `AiImportPanel` → `prepareImage` (`src/ai/image.ts`) → `extractBooking` (`src/ai/extract.ts`) → `BookingInput` draft → `mergeDraft` (`src/lib/merge.ts`) into the form. Nothing is saved until the user taps Save.
3. Calendar: `buildIcs` (`src/lib/ics.ts`) → `downloadFile` (`src/lib/files.ts`) → iOS opens the `.ics`.
4. Backup: `exportBackup` (`src/db/backup.ts`) → `deliverFile` (share sheet or download). Restore: file input → `parseBackup` → confirm → `importBackup` (upsert by id).

## External services

- Claude API (`api.anthropic.com`), called from the browser with `dangerouslyAllowBrowser: true`. The key is the user's own and stays in `localStorage` (`src/settings.ts`).
- GitHub Pages hosts the build. No other network calls.

## Build and deploy

- `vite.config.ts` sets `base: '/manibook/'`, the PWA manifest (`start_url` and `scope` `/manibook/`, `display: standalone`) and `registerType: 'autoUpdate'`.
- `.github/workflows/deploy.yml`: job `build` (Node 22, `npm ci`, `npm test`, `npm run build`, upload `dist`) → job `deploy` (`actions/deploy-pages`). Workflow permission is `contents: read`. Only `deploy` gets `pages: write` and `id-token: write`.
