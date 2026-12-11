# Gotchas

Non-obvious traps, each with its file.

- **Base path `/manibook/`** (`vite.config.ts`): the app is served from a subfolder on GitHub Pages. Asset URLs, manifest `start_url` and `scope` must include it. Dev server URL is `/manibook/` too.
- **Floating local times** (`src/lib/datetime.ts`, `src/lib/ics.ts`): `start` has no time zone. `.ics` uses floating `DTSTART` so iPhone Calendar shows the same wall-clock time. Do not convert through UTC.
- **Exact model ids** (`src/settings.ts:MODELS`): `claude-opus-5-5` and `claude-haiku-5-5`. The fallback beta is Opus-only (`src/ai/extract.ts:buildExtractRequest`).
- **No sampling or thinking params** (`src/ai/extract.ts`): the request uses `output_config.effort`. Adding `thinking`, `temperature`, `top_p` or `top_k` breaks the call.
- **Midnight in a Home Screen app** (`src/screens/BookingList.tsx`): the PWA can stay open for days. `today` refreshes on focus/visibility/pageshow and every 60 s. Anything else that depends on "today" needs the same.
- **Save then calendar** (`src/screens/BookingEditor.tsx:handleSave`): the `.ics` step runs after the save and its errors are swallowed. Test `CR2-O8` covers this.
- **Test time zone** (`vite.config.ts`): tests run in `America/Chicago`. A date test that passes locally in another zone may fail without this pin.
- **jsdom needs a recent Node** (`package.json`): jsdom 31 requires Node `^22.22.2 || ^24.15.0 || >=26`. If CI's `setup-node` (`.github/workflows/deploy.yml`, `node-version: 22`) resolves to an older 22.x, bump it to 24.
- **Search is accent-free** (`src/lib/search.ts:normalizeText`): `đ`/`Đ` map to `d` before NFD, because NFD does not split them.
- **Restore never deletes** (`src/db/backup.ts:importBackup`): it upserts by id. Restoring an old file over newer data keeps both, and same-id records take the file's version.
- **Site sits behind Cloudflare Access** (GitHub repo `doaptech/doaptech.github.io` has custom domain `bobeo.me`): every project page of this account, including `doaptech.github.io/manibook/`, redirects to `bobeo.me/...`, and the whole `bobeo.me` host asks for a Cloudflare Access login. `curl` of the live URL returns 302 to `bobeo.cloudflareaccess.com`. To check a deploy without logging in: `curl -H "Host: bobeo.me" http://185.199.108.153/manibook/`.
