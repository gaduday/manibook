# AI import

Turns up to 5 chat screenshots and/or pasted chat text into a `BookingInput` draft with one DeepSeek call.

## Key files

- `src/components/AiImportPanel.tsx`:
  - "Add screenshots" (file input `accept="image/*"`, `multiple`) and "Paste screenshot" (shown only when `navigator.clipboard.read` exists; adds `image/*` clipboard items as `pasted-<n>.<ext>`). `MAX_SCREENSHOTS = 5` for both.
  - Pasting an image into the chat textarea (`onPaste`) adds it as a screenshot; a text paste behaves normally.
  - Previews: one horizontal row of 64×96 thumbnails, each with a corner "×" button (`aria-label` = `t.remove`, 44px hit area).
  - "Fill form" reads the key with `getSettings()` at click time and calls `extract({ images, text, apiKey })`.
- `src/ai/image.ts:prepareImage`: draws the image on a canvas scaled by `fitWithin` (longest edge ≤ 1568 px) and returns base64 JPEG at quality 0.85.
- `src/ai/extract.ts`:
  - `DEEPSEEK_URL`, `DEEPSEEK_MODEL = 'deepseek-flash'` (the only DeepSeek model that reads images), `REQUEST_TIMEOUT_MS = 90_000`.
  - `EXTRACT_SYSTEM_PROMPT`: keys `name, network, handle, phone, date, time, services, otherService, note`; field rules, allowed network ids, the six service ids with Vietnamese trigger words ("tay thật", "úp móng", "chân", "uốn mi", "nối mi"), and an example JSON object (JSON mode needs the word "json" and an example).
  - `buildExtractRequest`: system message + user message of `image_url` blocks (`data:<mediaType>;base64,...`) in order, then a text block starting `Today is <weekday>, <YYYY-MM-DD>, <HH:mm>, time zone <IANA>.` Body: `response_format: {type:'json_object'}`, `thinking: {type:'disabled'}`, `max_tokens: 2000`, `stream: false`.
  - `parseExtractResponse`: `finish_reason 'content_filter'` or `message.refusal` → `refused`; `'length'`, blank/non-JSON content → `bad-response`; unknown network → `'other'`; invalid date/time → `''`; phone failing `isValidPhone` → `''`; services via `normalizeServices`; a non-empty `otherService` adds `'other'`, and `otherService` is cleared when `'other'` is absent.
  - `extractBooking(input, fetchImpl = fetch)`: blank key → `no-key`, no input → `empty` (no request). HTTP 401/403 → `bad-key`, 402 → `no-balance`, 429/500/502/503/504 → `busy`, other non-2xx → `failed`. Fetch `TimeoutError`/`AbortError` → `busy`, other rejection → `offline`.
  - Messages: `extractErrorMessage(kind, lang)` reads `STRINGS[lang].extractErrors` (`src/i18n/strings.ts`).
- `src/lib/merge.ts:mergeDraft`: a non-empty draft field replaces the form field; draft network `'other'` keeps the form's network; non-empty draft `services` replace the form's, empty keeps them.
- `src/screens/BookingEditor.tsx`: merges the draft into `latestFormRef.current` (not the render-time `form`), marks changed fields, shows `t.filled(n)`, scrolls the form into view.

## Measured (2026-12-12, live key, fast mode)

- Vietnamese chat screenshot with "thứ 7 tuần sau 2h chiều" → correct name, network, handle, date (next Saturday), 14:00 and note in 1.0 s.
- Pasted text "mai 3h chiều", Zalo number → correct, 0.5 s. Thinking mode was not needed for relative dates.
- Price: `deepseek-flash` is $0.30 / 1M input tokens and $1.20 / 1M output at peak (half off-peak); an image is at most 1024 tokens. About 0.1¢ per import.

## Extending

- New network: add it to `NETWORKS` in `src/lib/networks.ts` and its label to `networks` in both languages in `src/i18n/strings.ts`. Add a rule to `src/lib/contact.ts` if it has a profile/chat URL.
- New booking field: `BookingInput`/`Booking` (`src/lib/types.ts`), the prompt's key list and example, `parseExtractResponse`, `mergeDraft`, `BOOKING_FIELDS` in `BookingEditor.tsx`, `BookingForm`, `sanitizeBooking` in `src/db/backup.ts`, the strings, and tests.
- Switching to thinking mode: set `thinking: {type:'enabled'}` and raise `max_tokens`; thinking ignores `temperature`.

## Traps

- If DeepSeek's JSON mode fails, `content` comes back as spaces with `finish_reason: 'stop'`; that is `bad-response`, not success.
- `deepseek-v4-pro` does not accept images (400 "This model does not support image").
- `extract` and `prepare` are injected as props into `AiImportPanel` and `BookingEditor`, so tests never hit the network or a canvas.
