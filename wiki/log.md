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
