# Gotchas

Non-obvious traps, each with its file.

- **Base path `/manibook/`** (`vite.config.ts`): the app is served from a subfolder on GitHub Pages. Asset URLs, manifest `start_url` and `scope` must include it. Dev server URL is `/manibook/` too.
- **Floating local times** (`src/lib/datetime.ts`, `src/lib/ics.ts`): `start` has no time zone. `.ics` uses floating `DTSTART` so iPhone Calendar shows the same wall-clock time. Do not convert through UTC.
- **Only `deepseek-flash` reads images** (`src/ai/extract.ts:DEEPSEEK_MODEL`): `deepseek-v4-pro` has no image input. Changing the model breaks screenshot import.
- **DeepSeek thinking is on by default** (`buildExtractRequest`): the request sends `thinking: { type: 'disabled' }`. Without it replies are slow and spend tokens on reasoning.
- **JSON mode can return blank content** (`parseExtractResponse`): with `response_format: json_object` a failed reply is whitespace, not an error. The prompt must contain the word "json" and an example object; blank content maps to `bad-response`.
- **Old Claude settings are ignored** (`src/settings.ts`): `manibook.apiKey` and `manibook.model` may still be in `localStorage` on the phone from the first version. They are never read.
- **Midnight in a Home Screen app** (`src/screens/BookingList.tsx`): the PWA can stay open for days. `today` refreshes on focus/visibility/pageshow and every 60 s. Anything else that depends on "today" needs the same.
- **Save then calendar** (`src/screens/BookingEditor.tsx:handleSave`): the `.ics` step runs after the save and its errors are swallowed. Test `CR2-O8` covers this.
- **Test time zone** (`vite.config.ts`): tests run in `America/Chicago`. A date test that passes locally in another zone may fail without this pin.
- **jsdom needs a recent Node** (`package.json`): jsdom 31 requires Node `^22.22.2 || ^24.15.0 || >=26`. If CI's `setup-node` (`.github/workflows/deploy.yml`, `node-version: 22`) resolves to an older 22.x, bump it to 24.
- **Search is accent-free** (`src/lib/search.ts:normalizeText`): `đ`/`Đ` map to `d` before NFD, because NFD does not split them.
- **Restore never deletes** (`src/db/backup.ts:importBackup`): it upserts by id. Restoring an old file over newer data keeps both, and same-id records take the file's version.
- **Removing the Home Screen icon deletes the bookings** (iOS): a Home Screen web app has its own storage, separate from Safari, and removing the icon deletes it. Any instruction to re-add the app (new icon, new domain) must say: Settings → Download backup first, then restore in the new install. `README.md` says so.
- **iOS caches the Home Screen icon and name**: a new `apple-touch-icon` or title shows only after removing and re-adding the app (so: backup → remove → add → restore).
- **Custom domain = new origin** (planned `bobeo.app`): IndexedDB and `localStorage` do not move, so the user must back up at the old address and restore at the new one, and re-enter the DeepSeek key. The switch needs Vite `base: '/'`, manifest `start_url`/`scope` `/`, README URL, and the Pages custom domain; deploy it only after DNS points to GitHub, or the old URL redirects to a dead domain. DNS for `bobeo.app` is at Name.com (was pointed at Heroku). `.app` is HSTS-preloaded: the site works only after GitHub issues the HTTPS certificate.
- **Icon generator writes next to its source** (`pwa-assets.config.ts`): outputs land in `assets/`, not `public/`; move them. Its `apple` preset pads 0.3 by default.
- **Repo and site are on `gaduday`** (`gaduday/manibook`, site `https://gaduday.github.io/manibook/`): commits are by gaduday (repo-local `user.name`/`user.email`), remote `git@github-gaduday:gaduday/manibook.git` (SSH host alias). Never deploy under `doaptech`: its Pages redirect to `bobeo.me`, the owner's Cloudflare remote-browser domain behind Cloudflare Access.
- **Sticky only inside its parent** (`src/styles.css` `.action-bar`): an element with `position: sticky` stops sticking when its parent scrolls away. The Save bar is a child of `.page-editor`, outside the form; putting it back in the form hides Save when the AI panel is long.
- **Restart a CSS animation** (`src/components/BookingForm.tsx`): re-adding the same class does not replay it. Fields alternate `field-filled-a` / `field-filled-b` per `fillRound`.
