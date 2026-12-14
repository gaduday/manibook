# Béa

A private nail and lash booking web app designed to live on your iPhone Home Screen. Keep track of client appointments (name, phone number, social network, username, date, time, services, and notes), import booking details from chat screenshots or pasted messages with DeepSeek, export appointments to iPhone Calendar (`.ics` with a 1-hour reminder), and back up or restore your bookings as a JSON file.

Bookings are stored only on your phone in IndexedDB — there is no backend server or cloud account. When you use **Fill with AI**, the screenshots and chat text you add are sent to DeepSeek to read them.

## Install on iPhone

1. Open `https://bobeo.app` in **Safari**.
2. Tap the **Share** button at the bottom of the screen.
3. Tap **Add to Home Screen**, then **Add**.
4. Open **Béa** from your Home Screen.

> **Updating an existing Home Screen icon:** iOS caches the Home Screen icon when you add it, and each installed Home Screen web app has its own separate storage — **removing the old icon deletes the bookings stored in it**. To keep your bookings:
> 1. Open the old installed app, go to **Settings → Download backup**, and save the backup file to **Files** or **iCloud Drive**.
> 2. Remove the old icon from your Home Screen.
> 3. Add **Béa** to your Home Screen again from Safari.
> 4. Open the new **Béa** app and restore your bookings with **Settings → Restore from backup**.
>
> **Moving from the old GitHub address:** the app moved to `https://bobeo.app`. Follow the same four steps, adding the app from `https://bobeo.app`. The new app also needs your DeepSeek API key again (see below).

## Set up your DeepSeek API key

1. Go to [platform.deepseek.com](https://platform.deepseek.com/api_keys) → **API keys**, create a key, and top up a few dollars of credit.
2. In Béa, tap **Settings**.
3. Paste your key into **DeepSeek API key** and tap **Save key**. Your key is stored only on this phone and is never included in backup files.

Each AI import costs about 0.1¢.

## Language and Appearance

In **Settings**, you can switch between **English** and **Tiếng Việt** at any time, and choose **Auto**, **Light**, or **Dark** appearance.

## Backups

Because all data lives only on your phone, download a backup regularly (for example, once a week) from **Settings → Download backup** and save it to iCloud Drive or Files. To restore on a new phone or after clearing Safari data, use **Settings → Restore from backup**.

## Development

```bash
npm install        # install dependencies
npm run dev        # start local dev server
npm test           # run unit and component tests (vitest)
npm run check      # lint (oxlint), typecheck (tsc -b), and production build
npm run icons      # regenerate PWA icons from assets/bea-icon.png (move outputs from assets/ to public/)
```
