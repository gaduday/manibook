# Manibook wiki

The app is branded **Béa** ("Béa — Nails - Eyelashes", the user's salon); the repo, DB and code still say Manibook. It is a private nail and lash booking PWA for one user on an iPhone Home Screen. It stores bookings (client name, phone, social network, handle, date, time, services, note) in IndexedDB on the phone. It fills the booking form from chat screenshots or pasted chat text with Gemini (main AI) or DeepSeek (backup), called straight from the browser with the user's own keys. There is no backend. UI in English or Vietnamese, light/dark/auto.

- Live site: `https://bobeo.app` (GitHub Pages custom domain; repo `gaduday/manibook`, deployed by `.github/workflows/deploy.yml` on push to `main`). DNS at Name.com. The old `https://gaduday.github.io/manibook/` redirects there — see [[gotchas]] → Custom domain.
- Top priority from the user: easy one-handed use on an iPhone with a clean UI (see [[conventions]] → Phone UI).
- User-facing install and setup steps are in `README.md`.

## Stack

- Vite 8 + React 19 + TypeScript 7 (`package.json`, `vite.config.ts`)
- Dexie 4 over IndexedDB (`src/db/db.ts`)
- Gemini `generateContent` and DeepSeek chat completions via plain `fetch` (`src/ai/gemini.ts`, `src/ai/deepseek.ts`). No AI SDK dependency.
- `vite-plugin-pwa` 2 (manifest + service worker, `vite.config.ts`). `@vite-pwa/assets-generator` makes icons from `assets/bea-icon.png` (`pwa-assets.config.ts`; see [[modules/branding]]).
- Tests: Vitest 5 + jsdom 31 + fake-indexeddb + Testing Library. Lint: oxlint (`.oxlintrc.json`).

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Dev server. Open `http://localhost:5173/` (base path is `/`) |
| `npm test` | All tests once (`vitest run`) |
| `npx vitest run src/db/backup.test.ts -t "T19"` | One file, one test |
| `npm run check` | oxlint, then `tsc -b`, then `vite build` |
| `npm run icons` | Regenerate PNG icons and `favicon.ico` next to `assets/bea-icon.png`; then move them to `public/` |

Run `npm test` and `npm run check` before every commit. CI runs `npm ci`, `npm test`, `npm run build` on Node 22.

## Pages

- [[architecture]]: layers, data flow, external services, deploy
- [[modules/ai-import]]: screenshot/text → Gemini or DeepSeek → form draft
- [[modules/storage]]: Dexie DB, booking CRUD, backup/restore, settings in localStorage
- [[modules/ui]]: hash router, screens, list grouping and search, editor behaviour
- [[modules/i18n-and-theme]]: English/Vietnamese texts, Auto/Light/Dark, color tokens
- [[modules/branding]]: Béa name, icons, palette, names that stay `manibook`
- [[modules/calendar-and-files]]: `.ics` export, share sheet and downloads, Message/Call links
- [[conventions]]: code patterns, phone UI rules, review standards
- [[testing]]: test layout, setup, IDs, how to run one test, live API check, phone screenshots
- [[gotchas]]: traps found while building
- [[log]]: one entry per task
