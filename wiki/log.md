# Log

Append-only. One entry per task, newest last.

## 2026-12-12 · manibook-pwa · branch `agent/manibook-pwa`

Built the app from an empty repo: booking list, editor, AI import from screenshots or chat text, `.ics` export, backup/restore, settings, PWA manifest and icons, GitHub Pages deploy.

- Files: everything under `src/`, `index.html`, `vite.config.ts`, `pwa-assets.config.ts`, `public/`, `.github/workflows/deploy.yml`, `README.md`, `wiki/`, `AGENTS.md`.
- Tests: 49 passing in 16 files. `npm run check` passes.
- Reviews: test review ×2, code review ×2. All confirmed findings fixed with `CR1-*` / `CR2-*` tests.
- Left open: time-zone change while the list is open (NIT). Live iPhone checks not done yet: install, `.ics` in standalone mode, share sheet, a real Claude call.

Lessons:

- Created this wiki and `AGENTS.md` (retro).
- A failure after a successful save must not block navigation; added to [[conventions]] (review 2, `CR2-O8`).
- Untrusted input rules (AI reply, backup file, URL hash) collected in [[conventions]] after review 1 found gaps in each.
- Home Screen apps stay open across midnight; noted in [[gotchas]] (review 1, `CR1-F3`).
- The live URL is `bobeo.me/manibook/` behind Cloudflare Access, not `doaptech.github.io/manibook/`; noted in [[gotchas]] and `README.md` (found at deploy).
- Deploy: repo `doaptech/manibook` created, Pages build type `workflow`, first run green on Node 22. Headless Chrome smoke test of `vite preview` passed (create, reload, accent-free search, service worker).

## 2026-12-12 · deepseek-phone-ui · branch `agent/deepseek-phone-ui`

Switched AI import from Claude to DeepSeek (`deepseek-flash`, plain `fetch`), reworked the UI for one-hand phone use, added Vietnamese and dark mode, and moved the repo and site to `gaduday`.

- Files: `src/ai/extract.ts`, `src/settings.ts`, new `src/i18n/`, `src/lib/theme.ts`, `src/lib/contact.ts`, `src/main.tsx`, `index.html`, every screen and component, `src/styles.css`, `README.md`, `package.json` (removed `@anthropic-ai/sdk`).
- Tests: 66 passing in 20 files (`DS-T1`–`DS-T25` added). `npm run check` passes.
- Reviews: test review ×2, code review ×3. All confirmed findings fixed. Left open: two nested-ternary NITs (O2, O3).
- Live check: one real DeepSeek call each for a screenshot (1.0 s) and a chat text (0.5 s), all fields right.
- Not checked on a real iPhone yet: install, share sheet, `.ics`, clipboard permission prompt.
- Repo history rewritten to author gaduday. Old `doaptech/manibook` Pages turned off.

Lessons:

- Added [[modules/i18n-and-theme]] and a Phone UI section in [[conventions]] (user: phone ease is the top priority).
- Merge async results through a ref; noted in [[conventions]] (review 1, O1: typing during "Reading…" was lost).
- `position: sticky` only works inside its parent; noted in [[gotchas]] and [[modules/ui]] (review 1, F9: Save fell off screen).
- Rewording a UI text breaks tests that match it; rule in [[conventions]] (test review 1, F7/F8).
- DeepSeek traps (images only on flash, thinking on by default, blank JSON content) in [[gotchas]] and [[modules/ai-import]].
- Phone screenshot and live-check methods in [[testing]] (review 2: the tall-thumbnail bug was found only in a screenshot).
- The site moved to gaduday; the `bobeo.me` gotcha replaced in [[gotchas]].
