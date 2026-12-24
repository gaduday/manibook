# UI

Three screens chosen by the hash router. Styles in `src/styles.css`. All texts come from `useT()` ([[modules/i18n-and-theme]]).

## Key files

- `src/lib/router.ts`: `parseHash` (see [[architecture]]), `navigate(path)` sets `location.hash`, `useRoute()` listens to `hashchange`.
- `src/screens/BookingList.tsx`:
  - Upcoming/Past tabs, search box, day groups with `formatDayLabel(date, today, lang)` ("Today"/"Hôm nay", or "Tue, Dec 15"/"Thứ 3, 15 thg 12").
  - Empty states: no bookings at all → `t.firstRunTitle` + `t.firstRunHint`; search matches nothing → `t.noMatch`; else `t.noUpcoming`/`t.noPast`.
  - Keeps `today` fresh: on `visibilitychange`, `focus`, `pageshow`, and every 60 s.
  - FAB "+ New booking" bottom-right. Title `t.appName` ("Béa", serif `.app-title`).
  - Row: time, name, meta (`network · handle`, else `network · phone`, else `network`), then a details line = `serviceSummary(...)` and the first note line joined with ` · `. `.booking-note` wraps to at most 2 lines (`-webkit-line-clamp: 2`); with all six services the note can still be cut (accepted).
- `src/screens/BookingEditor.tsx`:
  - Create (`#/new`) and edit (`#/booking/<id>`). Holds `AiImportPanel` (new only) and `BookingForm`.
  - **Action bar**: `div.action-bar` is a direct child of `.page-editor`, after `<main>`, sticky at the bottom with the safe-area inset. Save is `type="submit" form="booking-editor-form"` (`FORM_ID`). New booking also has "Save & add to Calendar". Delete is in `.danger-zone` at the end of the content, never in the bar.
  - **Back**: `src/components/BackButton.tsx` (also in Settings) — icon-only bold arrow SVG (`stroke-width 3`, 26 px, `aria-hidden`), button `aria-label={t.back}`, navigates to `#/`.
  - **Validation**: on failure, focuses the first invalid field in order Name → Phone → Date → Time (`focus({preventScroll:true})` + `scrollIntoView({block:'center'})`).
  - **AI draft**: `handleDraft` merges into `latestFormRef.current`, sets the changed-field set and `fillRound`, shows `t.filled(n)` (`role="status"`) and, when the backup AI answered, `t.backupUsed(...)`, then scrolls `.fill-result` (message + form) into view. Its `scroll-margin-top` clears the sticky top bar; without it the message is hidden.
  - **Edit quick actions** (saved booking): **Message** = `contactLink(network, handle || phone)` when its kind is `'message'`; **Call** = `phoneLink(phone)`, else `contactLink(...)` when its kind is `'call'`. Each shown only if it exists (`target="_blank" rel="noopener noreferrer"`), plus Add to Calendar.
  - Save errors show `t.saveError` and keep the form. "Save & add to Calendar" ignores an `.ics` failure after a successful save and still goes to `#/`.
- `src/screens/Settings.tsx`: four cards — AI ("Main AI" segmented control; "API keys" segmented control that shows one AI's key box, ✓ on an AI with a saved key; `t.keySaved` while the input equals the stored key; key link, price and, for Gemini, the free-key note; choosing a main AI also shows its key box), Language (segmented `role="radiogroup"`: English / Tiếng Việt), Appearance (Auto / Light / Dark), Backup. A `false` from any settings write shows `t.saveError` and keeps the old value (including the last-backup date).
- `src/components/BookingForm.tsx`: controlled form for `BookingInput`, order Name → Phone (`type="tel"`) → Network → Handle → Date/Time → Services → Note.
  - Services: `<fieldset>` + `<legend>` (role `group`), one `<button type="button" aria-pressed>` chip per `SERVICE_IDS` entry (44 px pills, wrap). Turning "Khác"/Other on shows `#booking-other-service` and focuses it; an AI fill shows it without focus. Turning it off hides it (text kept in state, dropped on save).
  - Error texts are `t.errName/errPhone/errDate/errTime` (the English strings from `validateBookingInput` are only used as flags). Prop `filled` + `fillRound`: changed fields get `data-ai-filled="true"` and alternate `field-filled-a`/`field-filled-b` so the highlight animation restarts on every draft.
- `src/components/AiImportPanel.tsx`: see [[modules/ai-import]].
- `src/lib/group.ts:groupBookings`: splits by local date string vs today. Upcoming ascending, Past descending; inside a day by `start`.
- `src/lib/search.ts`: `normalizeText` removes accents (and maps `đ` → `d`). `matchesQuery` needs every word to match name, handle, phone (as typed and digits-only), note, `otherService`, or a service label in either language.

## Extending

- New screen: add a `Route` variant and a branch in `parseHash`, a `case` in `src/App.tsx`, and a router test.
- New text: add the key to `Strings` and both languages in `src/i18n/strings.ts` (DS-T7 fails if one is missing). Tests match English texts exactly.
- New primary action on the editor: put it in `.action-bar` with `form={FORM_ID}` if it submits.

## Traps

- `position: sticky` only sticks inside its parent: an action bar inside the form disappears when the form starts below the fold. Keep the bar outside the form.
- Async callbacks (AI fill) must read `latestFormRef`, not the `form` captured at click time, or typing during "Reading…" is lost.
- `src/main.tsx` renders in `StrictMode`, so effects and state updaters run twice in dev: no side effects inside `setState` updaters.
- A time-zone change while the list stays open does not regroup until the next refresh trigger (known, not fixed).
