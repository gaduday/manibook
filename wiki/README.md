# Manibook wiki

Manibook is a private nail-booking PWA for one user on an iPhone Home Screen. It stores bookings (client name, social network, handle, date, time, note) in IndexedDB on the phone. It fills the booking form from chat screenshots or pasted chat text with the Claude API, called straight from the browser with the user's own key. There is no backend.

- Live site: `https://bobeo.me/manibook/`, behind Cloudflare Access. GitHub Pages repo `doaptech/manibook`, deployed by `.github/workflows/deploy.yml` on push to `main`. `doaptech.github.io/manibook/` redirects there (see [[gotchas]]).
- UI language: English. User-facing install and setup steps are in `README.md`.

## Stack

- Vite 8 + React 19 + TypeScript 7 (`package.json`, `vite.config.ts`)
- Dexie 4 over IndexedDB (`src/db/db.ts`)
- `@anthropic-ai/sdk` 1.20, browser mode (`src/ai/extract.ts`)
- `vite-plugin-pwa` 2 (manifest + service worker, `vite.config.ts`). `@vite-pwa/assets-generator` makes icons from `public/icon.svg` (`pwa-assets.config.ts`).
- Tests: Vitest 5 + jsdom 31 + fake-indexeddb + Testing Library. Lint: oxlint (`.oxlintrc.json`).

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Dev server. Open `http://localhost:5173/manibook/` (base path is `/manibook/`) |
| `npm test` | All tests once (`vitest run`) |
| `npx vitest run src/db/backup.test.ts -t "T19"` | One file, one test |
| `npm run check` | oxlint, then `tsc -b`, then `vite build` |
| `npm run icons` | Regenerate PNG icons and `favicon.ico` in `public/` |

Run `npm test` and `npm run check` before every commit. CI runs `npm ci`, `npm test`, `npm run build` on Node 22.

## Pages

- [[architecture]]: layers, data flow, external services, deploy
- [[modules/ai-import]]: screenshot/text → Claude → form draft
- [[modules/storage]]: Dexie DB, booking CRUD, backup/restore, settings in localStorage
- [[modules/ui]]: hash router, screens, list grouping and search
- [[modules/calendar-and-files]]: `.ics` export, share sheet and downloads
- [[conventions]]: code patterns and review standards
- [[testing]]: test layout, setup, IDs, how to run one test
- [[gotchas]]: traps found while building
- [[log]]: one entry per task
