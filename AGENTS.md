# Manibook

Project wiki: wiki/README.md — read it first.

- Run `npm test` and `npm run check` before every commit.
- Easy one-hand use on an iPhone is the top priority. Follow the Phone UI rules in `wiki/conventions.md`.
- The Gemini and DeepSeek API keys must never enter backups, logs, fixtures or commits.
- The repo is public. All committed test data must be made up. Never copy anything from the user's screenshots or chats (names, usernames, phone numbers, message wording, links) into tests, drawings, docs, code comments or commit messages.
- AI models, chosen by the user: Gemini `gemini-helium` (main, thinking `minimal`) and DeepSeek `deepseek-flash` (backup; the only DeepSeek model that reads images; keep `thinking: { type: 'disabled' }`).
- Changing the AI prompt, the app rules (`src/ai/network.ts`) or the day/time rules (`src/ai/dateWords.ts`, `src/ai/holidays.ts`): run the AI test set on both AIs before and after (`wiki/testing.md` → AI test set).
- Every UI text goes through `src/i18n/strings.ts` in both English and Vietnamese.
- The app is named Béa for users; keep the internal `manibook` names (DB, storage keys, backup marker, `.ics` UID) — renaming them loses data. See `wiki/modules/branding.md`.
- Removing the iPhone Home Screen icon deletes the app's bookings. Any instruction to re-add the app must say: download a backup first, restore after.
- Repo `gaduday/manibook`, commits authored by gaduday. Never use the `doaptech` account for this project.
- Pushing to `main` deploys to GitHub Pages at `https://bobeo.app` (custom domain; DNS at Name.com).
