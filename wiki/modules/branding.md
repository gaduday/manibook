# Branding

The user-facing name is **Béa** (the user's salon "Béa — Nails - Eyelashes"). Code, repo and stored data keep the name `manibook`.

## Key files

- `index.html`: `<title>Béa</title>`, `apple-mobile-web-app-title` `Béa` (the default name iOS gives the Home Screen icon), `favicon.ico` and `apple-touch-icon-180x180.png` links, two `theme-color` metas.
- `vite.config.ts` manifest: `name`/`short_name` `Béa`, `description` `Nail and lash bookings`, `theme_color` and `background_color` `#F7EDEC`, icons `pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`.
- `assets/bea-logo.jpg`: the user's original logo (1080×1080, background `#F7EDEC`).
- `assets/bea-icon.png`: icon source = "Béa" + "Nails - Eyelashes" enlarged (option C the user picked), made with
  `magick assets/bea-logo.jpg -crop 698x433+189+320 +repage -resize 840x -background '#F7EDEC' -gravity center -extent 1080x1080 assets/bea-icon.png`.
- `pwa-assets.config.ts`: `minimal2023Preset` with `transparent.padding 0`, `apple` padding 0 on `#F7EDEC` (the preset default 0.3 shrinks the logo), `maskable` padding 0.15 on `#F7EDEC`.
- `src/styles.css` palette:
  - light: `--bg #F7EDEC`, `--surface #FFFCFB`, `--text #1A1414`, `--text-muted #6F5E5C`, `--accent #1A1414` (black buttons), `--on-accent #FFFFFF`.
  - dark: `--bg #120E0E`, `--surface #1F1919`, `--text #F7EDEC`, `--accent #F7EDEC` (blush buttons), `--on-accent #1A1414`.
  - `.app-title`: `Didot, 'Bodoni 72', serif`, weight 400 (close to the logo's font; both fonts ship with iOS).

## Regenerating icons

1. Change `assets/bea-icon.png`.
2. `npm run icons`. The generator writes next to the source, so move `favicon.ico`, `pwa-64x64.png`, `pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`, `apple-touch-icon-180x180.png` from `assets/` to `public/`.
3. BE-T20 (`src/branding.test.ts`) checks names and icon sizes, not the picture: look at the files.
4. iOS keeps the old Home Screen icon until the user removes and re-adds the app — which deletes its data (see [[gotchas]]).

## Names that stay `manibook` (data continuity)

- Dexie DB `manibook`, `localStorage` keys `manibook.*`, backup marker `app: 'manibook'`, `.ics` `UID:<id>@manibook` and `PRODID`, repo `gaduday/manibook`.
- The live address is `https://bobeo.app` (Vite `base: '/'`); see [[gotchas]] → Custom domain.
- Renaming any of them loses or duplicates the user's data.
