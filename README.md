# Manibook

A private nail booking web app designed to live on your iPhone Home Screen. Keep track of client appointments (name, social network, username, date, time, and notes), import booking details from chat screenshots or pasted messages with Claude, export appointments to iPhone Calendar (`.ics` with a 1-hour reminder), and back up or restore your bookings as a JSON file.

All booking data stays on your phone in IndexedDB — there is no backend server or cloud account.

## Install on iPhone

1. Open `https://bobeo.me/manibook/` in **Safari** (`doaptech.github.io/manibook/` forwards there). Sign in to your Cloudflare Access page if it asks.
2. Tap the **Share** button at the bottom of the screen.
3. Tap **Add to Home Screen**, then **Add**.
4. Open **Manibook** from your Home Screen.

## Set up your Claude API key

1. Go to [platform.claude.com](https://platform.claude.com) → **API keys** and create a key (add a small amount of prepaid credit in Billing).
2. In Manibook, tap **Settings**.
3. Paste your key into **Claude API key** and tap **Save key**. Your key is stored only on this phone and is never included in backup files.

### AI model costs

- **Claude Opus 5.5** (default): most accurate, about 2¢ per import.
- **Claude Haiku 5.5**: faster, about 0.1¢ per import.

You can switch between them anytime in **Settings**.

## Backups

Because all data lives only on your phone, download a backup regularly (for example, once a week) from **Settings → Download backup** and save it to iCloud Drive or Files. To restore on a new phone or after clearing Safari data, use **Settings → Restore from backup**.

## Development

```bash
npm install        # install dependencies
npm run dev        # start local dev server
npm test           # run unit and component tests (vitest)
npm run check      # lint (oxlint), typecheck (tsc -b), and production build
npm run icons      # regenerate PWA icons from public/icon.svg
```
