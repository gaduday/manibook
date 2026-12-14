# Manibook

Project wiki: wiki/README.md — read it first.

- Run `npm test` and `npm run check` before every commit.
- Easy one-hand use on an iPhone is the top priority. Follow the Phone UI rules in `wiki/conventions.md`.
- The DeepSeek API key must never enter backups, logs, fixtures or commits.
- The model is `deepseek-flash` (the only DeepSeek model that reads images). Keep `thinking: { type: 'disabled' }` in the request.
- Changing the AI prompt or the day/time rules (`src/ai/dateWords.ts`, `src/ai/holidays.ts`): run the AI test set before and after (`wiki/testing.md` → AI test set).
- Every UI text goes through `src/i18n/strings.ts` in both English and Vietnamese.
- The app is named Béa for users; keep the internal `manibook` names (DB, storage keys, backup marker, `.ics` UID) — renaming them loses data. See `wiki/modules/branding.md`.
- Removing the iPhone Home Screen icon deletes the app's bookings. Any instruction to re-add the app must say: download a backup first, restore after.
- Repo `gaduday/manibook`, commits authored by gaduday. Never use the `doaptech` account for this project.
- Pushing to `main` deploys to GitHub Pages at `https://bobeo.app` (custom domain; DNS at Name.com).
