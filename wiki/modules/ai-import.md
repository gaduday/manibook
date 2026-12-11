# AI import

Turns up to 5 chat screenshots and/or pasted chat text into a `BookingInput` draft with one Claude call.

## Key files

- `src/components/AiImportPanel.tsx`: file input (`accept="image/*"`, `multiple`), `MAX_SCREENSHOTS = 5`, text area, "Fill form" button. Reads key and model with `getSettings()` at click time.
- `src/ai/image.ts:prepareImage`: draws the image on a canvas scaled by `fitWithin` (longest edge ≤ 1568 px) and returns base64 JPEG at quality 0.85.
- `src/ai/extract.ts`:
  - `EXTRACT_SYSTEM_PROMPT`: field rules for name, network, handle, date, time, note.
  - `BOOKING_SCHEMA`: strict JSON schema. `network` enum comes from `NETWORKS` in `src/lib/networks.ts`.
  - `buildExtractRequest`: images first, then a text block starting `Today is <weekday>, <YYYY-MM-DD>, <HH:mm>, time zone <IANA>.` so the model can resolve "tomorrow".
  - `parseExtractResponse`: refusal → `refused`; `max_tokens` or bad JSON → `bad-response`; unknown network → `'other'`; invalid date/time → `''`.
  - `toExtractError`: maps SDK errors. Connection → `offline`; 401/403 → `bad-key`; 429/500/503/529 → `busy`; other → `failed`.
  - `extractBooking`: checks key and input, builds the client, calls `client.beta.messages.create`.
- `src/lib/merge.ts:mergeDraft`: a non-empty draft field replaces the form field; draft network `'other'` keeps the form's network.

## Request shape (`buildExtractRequest`)

- `model`: `claude-opus-5-5` (default) or `claude-haiku-5-5` (`MODELS` in `src/settings.ts`).
- `max_tokens: 16000`, `output_config: { effort: 'medium', format: { type: 'json_schema', schema } }`.
- Opus only: `betas: ['server-side-fallback-2026-07-01']`, `fallbacks: 'default'`.
- Never add `thinking`, `temperature`, `top_p` or `top_k`.

## Extending

- New network: add it to `NETWORKS` in `src/lib/networks.ts`. The schema enum, form select, ICS label and backup validation all read from it. Update the network line of `EXTRACT_SYSTEM_PROMPT` if the model needs a hint.
- New booking field: add it to `BookingInput`/`Booking` (`src/lib/types.ts`), `BOOKING_SCHEMA` (`required` too), the prompt, `parseExtractResponse`, `mergeDraft`, `BookingForm`, `sanitizeBooking` in `src/db/backup.ts`, and the tests for each.
- New model: add it to `MODELS` in `src/settings.ts`. Check whether the fallback beta applies to it in `buildExtractRequest`.

## Traps

- User-facing messages live in `ERROR_MESSAGES` in `src/ai/extract.ts`. Add a kind there, not a literal string in the UI.
- `extractBooking` and `prepareImage` are injected as props (`extract`, `prepare`) into `AiImportPanel` and `BookingEditor`, so tests never hit the network or a canvas.
- No live Claude call has been tested yet. Tests use fixtures only.
