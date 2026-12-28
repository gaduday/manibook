# Béa

A private nail and lash booking web app designed to live on your iPhone Home Screen. Keep track of client appointments (name, phone number, social network, username, date, time, services, and notes), see all bookings of one client by phone number, search by name, phone or username, import booking details from chat screenshots or pasted messages with AI (Gemini or DeepSeek), export appointments to iPhone Calendar (`.ics` with a 1-hour reminder), and back up or restore your bookings as a JSON file.

Bookings are stored only on your phone in IndexedDB — there is no backend server or cloud account. When you use **Fill with AI**, the screenshots and chat text you add are sent to your main AI (Gemini, unless you choose DeepSeek) to read them. If that AI fails and you saved a key for the other one, they are sent there too.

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
> **Moving from the old GitHub address:** the app moved to `https://bobeo.app`. Follow the same four steps, adding the app from `https://bobeo.app`. The new app also needs your AI keys again (see below).

## Set up your AI keys

One key is enough. With both, the second AI takes over when the main one fails.

1. Create a key:
   - **Gemini:** [aistudio.google.com](https://aistudio.google.com/api-keys). Turn on billing for the key: with a free key, Google can use your chats and people may read them.
   - **DeepSeek:** [platform.deepseek.com](https://platform.deepseek.com/api_keys) → **API keys**, then top up a few dollars of credit.
2. In Béa, tap **Settings**.
3. Under **API keys**, pick the AI, paste its key and tap **Save key**. Keys are stored only on this phone and are never included in backup files.
4. Under **Main AI**, choose which AI reads your chats first. Gemini is the default.

Each AI import costs about 0.6¢ with Gemini or 0.1¢ with DeepSeek.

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
