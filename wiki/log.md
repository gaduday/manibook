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

## 2026-12-13 · bea-brand · branch `agent/bea-brand`

Rebranded the app as Béa (name, Home Screen icon from the user's logo, blush/black palette with a dark variant, serif title), added an optional phone field, a multi-select services picker (Tay thật, Tay úp, Chân, Uốn mi, Nối mi, Khác with free text) next to the free note, and an icon-only bold back arrow.

- Files: new `src/lib/services.ts`, `src/components/BackButton.tsx`, `assets/bea-logo.jpg`, `assets/bea-icon.png`, `src/branding.test.ts`; changed types, `src/db/bookings.ts`, `src/db/backup.ts`, `src/ai/extract.ts`, merge, search, `.ics`, contact, strings, form, editor, list, Settings, `src/styles.css`, `src/lib/theme.ts`, `index.html`, `vite.config.ts`, `pwa-assets.config.ts`, six icons in `public/`, `README.md`.
- Tests: 90 passing in 22 files (`BE-T1`–`BE-T23`). `npm run check` passes.
- Reviews: test review ×2, code review ×2. Left as NITs: create/update throw on a non-string phone from an untyped caller (F12), nested ternary (O1), note cut when all six services are picked (O3).
- Interview used rendered previews: three icon crops on a mock Home Screen, then current vs Béa colors in light and dark. The user picked icon C and Béa colors after seeing them.
- Not done in this task: the `bobeo.app` domain switch (waits for the user's DNS change at Name.com).

Lessons:

- Added [[modules/branding]] (icon pipeline, palette, names that stay `manibook`).
- iOS Home Screen apps lose their data when the icon is removed; noted in [[gotchas]] (review 1, F14: the README said the data would stay).
- Custom domain = new origin, data must be backed up and restored; noted in [[gotchas]].
- List rows with long English labels hid the note; Phone UI rule added in [[conventions]] (review 1, F13).
- Contrast rule (≥ 4.5:1 for muted text) added in [[conventions]] (OCR O2).
- Reviewer BLOCKING calls on untyped callers and all-options-at-once inputs were dropped to NIT (F12, O3, test-review F4/F10).

## 2026-12-14 · bea-domain · branch `agent/bea-domain`

Moved the live site from `https://gaduday.github.io/manibook/` to `https://bobeo.app` after the user pointed DNS at GitHub Pages (Name.com).

- Files: `vite.config.ts` (`base`, `start_url`, `scope` → `/`), `README.md` (URL, moving note), `src/branding.test.ts` (DOM-T1), `AGENTS.md`, wiki.
- Pages: custom domain set with `gh api -X PUT repos/gaduday/manibook/pages -f cname=bobeo.app`, then `https_enforced=true` once the certificate was issued.
- Tests: 91 passing in 22 files. `npm run check` passes.
- Done inline (config change, no delegates).

Lessons:

- Custom-domain steps, DNS records and the `CNAME`-file trap recorded in [[gotchas]] → Custom domain.
- How the old install still opens after the redirect (service-worker cache) and how to recover if it does not, in [[gotchas]] → Old install after the domain move.

## 2026-12-14 · ai-dates · branch `agent/ai-dates`

Made AI import reliable for Vietnamese day and time words. The AI copies the words for the agreed day and time; fixed rules in `src/ai/dateWords.ts` turn them into a date and time. Added a 4-week calendar to every request, a Vietnamese holiday list (own lunar calendar) sent only when the chat names a holiday, no date for deadlines like "trước 30/4", and a guard against invented phone numbers. Added a live AI test set.

- Files: new `src/ai/dateWords.ts`, `src/ai/holidays.ts`, `src/lib/lunar.ts`, `scripts/eval-ai/` (runner, 27 cases, 5 screenshots); changed `src/ai/extract.ts`, `package.json` (`eval:ai`).
- Tests: 109 passing in 25 files (`AD-T1`–`AD-T18`). `npm run check` passes.
- AI test set: 130/148 → 148/148 fields right (two runs). `temperature: 0` gave no gain, not added.
- Done inline after the user approved the plan; the user asked that holidays stay a minor side and the weekday rules ("thứ 6 tuần sau", "thứ 2 tuần sau nữa") be guaranteed.
- Not checked on the iPhone yet.

Lessons:

- With only today's date in the request, the AI miscounted weekdays ("tuần sau", "mốt"). The calendar plus code rules on the copied words fixed every case; which of the two did the work was not measured separately. Recorded in [[modules/ai-import]].
- Accent-free matching traps (`sau`/`sáu`, `mung`/`mừng`, `le`/`lẽ`…) and ASCII-only `\b` noted in [[modules/ai-import]] → Traps.
- The live test set and how to run it: [[testing]] → AI test set.

## 2026-12-14 · ai-network · branch `agent/ai-network`

The user asked how the AI knows the chat app when screenshots don't show its name, and sent real Messenger, Instagram, Threads, TikTok and Zalo screenshots ("these are most important"). The AI now copies the header and message bar (`screen`), and `src/ai/network.ts` decides the app. Also: the date label above a message is read in code (`resolveSentWords`), and a blank reply is retried once.

- Files: new `src/ai/network.ts` (+ test); changed `src/ai/extract.ts`, `src/ai/dateWords.ts`, tests, `scripts/eval-ai/` (6 redrawn look-alike screenshots, new TikTok case).
- Real screenshots: 5/15 → 15/15. Test set: 160/160. Tests: 117 in 26 files. `npm run check` passes.
- Not checked on the iPhone yet.

Lessons:

- A layout description in the prompt did not fix app detection; having the AI copy what it sees and deciding in code did — same pattern as dates. Recorded in [[modules/ai-import]] → Traps.
- The first test screenshots wrote the app's name in the header, which made app detection look solved. Look-alikes must not show the app name ([[testing]] → AI test set).
- The AI misread a drawn camera icon as "+": header-text rules go before icon rules.

## 2026-12-14 · ai-context-fix · branch `agent/ai-context-fix`

Bug from a chat screenshot: the client asked for an evening hour, the salon offered another hour without "tối", the client agreed. The app gave a morning time and no name. Fixed with a `dayPart` reply key used by `resolveTimeWords`, and a header fallback for an empty name.

- Files: `src/ai/extract.ts`, `src/ai/dateWords.ts`, tests, `scripts/eval-ai/` (E23, S7 dark Zalo look-alike).
- Real screenshot: 0/3 → 3/3 right. Test set: 177/178 (one known miss on "trước Tết 3 ngày", AI variance). Tests: 120 in 26 files.

Lessons:

- Time words must be read with the chat's context: the part of day is often only in an earlier message. Recorded in [[modules/ai-import]] → Traps.

## 2026-12-24 · gemini · branch `agent/gemini`

Added Gemini Helium as the main AI with DeepSeek as the backup, a "Main AI" setting and a key per AI. The user chose the models and the backup, and asked for recognition to be as accurate as possible, so the test set got 14 harder chats. They exposed two bugs in the code rules, both fixed: a weekday agreed after "tuần sau" landed in this week, and Vietnamese SMS was labelled Zalo.

- Files: new `src/lib/ai.ts`, `src/ai/provider.ts`, `gemini.ts`, `deepseek.ts`, `errors.ts`; changed `src/ai/extract.ts`, `dateWords.ts`, `network.ts`, `src/settings.ts`, Settings, the import panel, the booking editor, strings, `scripts/eval-ai/` (both AIs, parallel runs, 8 new screenshots).
- Tests: 143 in 28 files. `npm run check` passes. Scores: [[modules/ai-import]] → Measured (2026-12-24).
- Checked live: a wrong Gemini key switches to DeepSeek and the other way round; the 6 real screenshots 18/18 on each AI.
- Not checked on the iPhone yet.

Lessons:

- A test set at 100% proves little: harder chats found two bugs at once. Recorded in [[testing]] → AI test set.
- Tests from 2026-12-14 held real details from the user's screenshots, in a public repo. Replaced with made-up ones. Rule added to `AGENTS.md`.
- The fill message was scrolled under the top bar and never seen; phone-size screenshots after the action showed it. Recorded in [[modules/ui]].

## 2026-12-28 · client-groups · branch `agent/client-groups`

The user asked for bookings with the same phone number to be one group. They chose a Clients tab from two drawn options (Upcoming and Past keep their day order) and to leave bookings without a phone ungrouped. They also asked for search by name, phone and social account: phones now match in any format, `@name` looks at usernames, and the search box says what it searches. Back now returns to the tab and client that were open.

- Files: new `src/components/ClientList.tsx`, `src/lib/listView.ts`, `src/lib/bookingText.ts`; changed `src/lib/contact.ts`, `group.ts`, `search.ts`, the list and editor screens, strings, styles.
- Tests: 160 in 28 files (`CG-T1`–`CG-T17`). `npm run check` passes. Phone-size screenshots checked in light/en and dark/vi.
- Not checked on the iPhone yet.

Lessons:

- Remembering the tab would have hidden a new booking saved from Past or Clients, so a new booking opens Upcoming. Recorded in [[modules/ui]].
- Dates with a year broke the date column, seen only in screenshots with other-year bookings. Recorded in [[testing]] → Phone screenshots.

## 2026-12-28 · history-clean · branch `main`

The user asked to remove their real chat details from the public repo and to commit only made-up test data from now on. Every commit after 2026-12-14 (`eefdc7a`) was rewritten and force-pushed, so those commits have new ids; an older clone must be cloned again. `S7` and `E23` in the AI test set used a real chat's wording and are now invented chats.

- Checked: no real detail in any file, diff or message of the new history; tests pass at each of the 11 rewritten commits.
- Not checked: the new `S7` and `E23` have not been run against the AIs (needs a key).

Lessons:

- Changing the name and number is not enough: the drawing still had the real conversation. Rule in `AGENTS.md` and [[testing]] → AI test set.
