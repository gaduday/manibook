# AI import

Turns up to 5 chat screenshots and/or pasted chat text into a `BookingInput` draft with one AI call (two when a screenshot's agreed day is a holiday). Gemini Helium is the main AI by default and DeepSeek the backup; the user can swap them in Settings. The AI reads the chat; fixed rules in code decide the app, the day and the time from what it copied.

## Key files

- `src/components/AiImportPanel.tsx`:
  - "Add screenshots" (file input `accept="image/*"`, `multiple`) and "Paste screenshot" (shown only when `navigator.clipboard.read` exists; adds `image/*` clipboard items as `pasted-<n>.<ext>`). `MAX_SCREENSHOTS = 5` for both.
  - Pasting an image into the chat textarea (`onPaste`) adds it as a screenshot; a text paste behaves normally.
  - Previews: one horizontal row of 64×96 thumbnails, each with a corner "×" button (`aria-label` = `t.remove`, 44px hit area).
  - "Fill form" reads the keys with `getAiKeys()` (main AI first) at click time, calls `extract({ images, text, ais })` and passes `onDraft(draft, backup)`.
- `src/ai/image.ts:prepareImage`: draws the image on a canvas scaled by `fitWithin` (longest edge ≤ 1568 px) and returns base64 JPEG at quality 0.85.
- `src/lib/ai.ts`: `AIS` (id, label, key site and link), `AiId`, `AiKey`, `DEFAULT_MAIN_AI = 'gemini'`.
- `src/ai/provider.ts`: `AiPrompt` (`system`, `images`, `text`), the `AiProvider` interface (`url`, `headers`, `body`, `readText`, `isBadKeyReply`) and `askAi`, which sends one request and maps failures: 401/403 or `isBadKeyReply` on 400 → `bad-key`, 402 → `no-balance`, 429/500/502/503/504 → `busy`, other non-2xx → `failed`, timeout → `busy`, other fetch rejection → `offline`.
- `src/ai/gemini.ts`: `gemini-helium`, JSON mode, `thinkingLevel: 'minimal'`, `maxOutputTokens: 4000`, key in `x-goog-api-key`. `readText`: a `blockReason` or a SAFETY/RECITATION/BLOCKLIST/PROHIBITED_CONTENT/SPII finish → `refused`; any finish other than STOP, or blank text → `bad-response`.
- `src/ai/deepseek.ts`: `deepseek-flash` (served by V4.1 Flash since 2026-12-14), `response_format: {type:'json_object'}`, `thinking: {type:'disabled'}`, `max_tokens: 2000`, no `temperature`. `readText`: `content_filter` or `refusal` → `refused`; `length` or blank → `bad-response`.
- `src/ai/errors.ts`: `ExtractError` (`kind`, `ai` that failed, `backup` that also failed), `extractErrorMessage(err, lang)`, `toExtractError`.
- `src/ai/extract.ts`:
  - `extractWithBackup({ images, text, ais })` → `{ draft, backup }`. AIs without a key are skipped. Any main AI failure → the backup answers and `backup` says which AI failed and why. The main AI gets `BACKUP_AFTER_MS` = 25 s in total when a backup exists; a lone AI and the backup get `REQUEST_TIMEOUT_MS` = 90 s. Both fail → the main AI's error, or the backup's when the main AI could not be reached.
  - `EXTRACT_SYSTEM_PROMPT` (static, so the AI's prefix cache reuses it; the same for both AIs): keys `name, network, handle, phone, dateText, dateWeek, sentText, sentDate, date, timeText, dayPart, time, services, otherService, note, screen`; field rules, a short layout hint per app for `network`, the `screen` object (header title/subtitle, `headerButtons`, `inputText`, `leftOfInput`, `followButton`), Vietnamese day rules (week = Thứ 2 → Chủ nhật, này / tuần sau / tuần sau nữa, mai / mốt, deadlines are not dates, counts from a holiday need a number), time rules (sáng/trưa/chiều/tối, salon hours 08:00–21:00), "never invent a phone", the six service ids with Vietnamese trigger words, and an example JSON object (JSON mode needs the word "json" and an example).
  - `buildPrompt` → `AiPrompt`. Its text: `Today is <weekday>, <YYYY-MM-DD>, <HH:mm>, time zone <IANA>.`, then `weekCalendar(now)` (last week → week after next, `T2 2026-12-14 (today)` style), then `Vietnamese holidays (next dates):` lines only when `holidays` is given, then `Chat text:`.
  - `parseReply(text)` → `{ draft, dateText, dateWeek, timeText, dayPart, sentText, sentDate, screen }`.
  - `finishDraft`: `decideNetwork(screen, draft.network)` sets the app; an empty `name`, or a Threads username given as the name, is replaced from the header (`screen.title`, or `screen.subtitle` on Threads; never a username); `resolveDateWords(dateText, sentDay(reply, now), dateWeek)` — `date` replaces the AI's date, `vague` clears it and appends `dateText` to the note (once), `unknown` keeps the AI's date. `resolveTimeWords(timeText, dayPart)` replaces the time when it understands it; `dayPart` ("tối" from an earlier "8h tối") applies when the agreed words have no part of day. With no screenshot, a phone whose digits are not in the pasted text is dropped (`phoneAppearsIn`, last 9 digits, so `+84` and `0` match).
  - `sentDay`: `resolveSentWords(sentText)` if it understands the label, else the AI's `sentDate`; then `referenceDay` keeps it only when it is between 31 days ago and today, else today.
  - `parseReply` checks: non-JSON → `bad-response`; unknown network → `'other'`; invalid date/time → `''`; phone failing `isValidPhone` → `''`; services via `normalizeServices`; a non-empty `otherService` adds `'other'`, and `otherService` is cleared when `'other'` is absent.
  - `extractBooking({ images, text, ai, apiKey, timeoutMs }, fetchImpl = fetch)` asks one AI: blank key → `no-key`, no input → `empty` (no request). One deadline covers all its requests. A `bad-response` (blank JSON-mode reply) is retried once with the same request. Pasted text that `mentionsHoliday` → the holiday list goes in the only request. Otherwise, if the answer's `dateText` names a holiday and `resolveDateWords` says `unknown`, a second request with the holiday list replaces the answer (if it fails, the first answer stays). Then `finishDraft`.
- `src/ai/dateWords.ts`:
  - `resolveDateWords(text, ref, week = '')`: `week` ("tuần sau", from the AI's `dateWeek`) applies only to a weekday with no "này" and no week of its own. → `{kind:'date', date}` | `{kind:'vague'}` | `{kind:'unknown'}`. Exact: weekdays (`thứ 6`, `thứ sáu`, `T6`, `CN`, `chủ nhật`) with `này` / `tuần sau` / `tuần tới` / `sang tuần` / `tuần sau nữa`; `hôm nay`, `tối nay`, `mai`, `mốt`, `ngày kia` (+2), `ngày kìa` (+3); `27/4`, `26/12/2026`, `ngày 26 tháng 12`, `ngày 5` (next one not in the past). A weekday already passed this week → next week's.
  - `vague`: `hoặc` (a choice), deadline/range words (`trước`, `sau Tết`/`sau 30/4`, `dịp`, `cách`, `khoảng`, `tầm`, `trở đi`) with one day, or a period with no day (`tuần sau`, `tháng sau`, `cuối tuần`).
  - `unknown` (AI decides): holidays, a weekday equal to today, a past `tuần này` day, two different days, a deadline plus another day, unknown words.
  - `resolveTimeWords(text)` → `HH:mm` or `null`: `3h chiều`, `7h tối`, `1h trưa` = 13:00, `5 giờ rưỡi`, `3h kém 15`, `15h30`, `14:30`; bare 1–7 h → afternoon, 8–12 h → as is. Ranges (`2-3h`) and choices → `null`.
- `src/ai/network.ts`: `readScreenFacts(raw)` and `decideNetwork(screen, aiNetwork)`, rules in order: `inputText` "Aa" → facebook; "iMessage", "Text Message", "Tin nhắn văn bản", SMS or RCS box → sms (before Zalo: that box also starts with "Tin nhắn"); "Tin nhắn" box, "truy cập" status or `list` (≡) button → zalo; `followButton` or a followers line → tiktok; username above the name → threads, name above the username → instagram (`looksLikeUsername`: lower case, no spaces, with `.`, `_` or a digit); camera left of the box → instagram; `+` left of "Message..." → threads; nothing left of "Message..." and no call buttons → tiktok; `+` left of an empty box with both call buttons → whatsapp; else the AI's answer.
- `src/ai/dateWords.ts:resolveSentWords(label, now)`: the date label above a message → YYYY-MM-DD: "Hôm nay"/"Today", "Hôm qua"/"Yesterday", a weekday alone ("FRI AT 18:40", "T6 18:40") = the latest past day with that name, "DEC 13 AT 10:20", "Dec 3, 2025", "T6 11/12" (a future day means last year), a time alone = today; else "".
- `src/ai/holidays.ts`: `mentionsHoliday(text)` and `holidayCalendar(now)` — the next date of each holiday from today: lunar (Ông Táo, 25–30 Tết, Giao thừa, mùng 1–6 Tết, Rằm tháng Giêng, Giỗ Tổ, Vu Lan, Trung thu, next mùng 1 and rằm) and solar (1/1, 14/2, 8/3, 30/4, 1/5, 2/9, 20/10, 20/11, 24–25/12), sorted, ~30 lines.
- `src/lib/lunar.ts:solarToLunar(d, m, y)`: Hồ Ngọc Đức's algorithm at UTC+7; checked against Tết 2023–2027, Giỗ Tổ and Trung thu 2025 (AD-T8).
- `src/lib/merge.ts:mergeDraft`: a non-empty draft field replaces the form field; draft network `'other'` keeps the form's network; non-empty draft `services` replace the form's, empty keeps them.
- `src/screens/BookingEditor.tsx`: merges the draft into `latestFormRef.current` (not the render-time `form`), marks changed fields, shows `t.filled(n)`, scrolls the form into view.

## Measured (2026-12-12, live key, fast mode)

- Vietnamese chat screenshot with "thứ 7 tuần sau 2h chiều" → correct name, network, handle, date (next Saturday), 14:00 and note in 1.0 s.
- Pasted text "mai 3h chiều", Zalo number → correct, 0.5 s. Thinking mode was not needed for relative dates.
- Price: `deepseek-flash` is $0.30 / 1M input tokens and $1.20 / 1M output at peak (half off-peak); an image is at most 1024 tokens. About 0.1¢ per import.

## Measured (2026-12-14, `npm run eval:ai -- --runs 2`, 27 cases)

- Before ai-dates: 130/148 fields right. Wrong: "thứ 6 tuần sau" → this week (3×, incl. accent-free text), "mốt" → tomorrow (2×), Tết days wrong or empty (6×), "tuần sau nữa" one week early, a past year, a screenshot sent last Friday.
- After: 148/148 in two separate runs. Average 0.8 s per import; a screenshot whose day is a holiday makes 2 calls (~2 s).
- `temperature: 0`: also 148/148, so it was not added.

## Measured (2026-12-14, chat app detection)

- The user's real screenshots (Messenger, Instagram, Threads, TikTok, Zalo; 3 runs each; not stored in the repo): before 5/15 right (Threads and TikTok → Instagram, Zalo → Messenger); after 15/15.
- A layout hint per app in the prompt alone did not help (Threads still → Instagram 3/3). The AI reads header text, buttons and the message bar correctly but still names the wrong app, so `decideNetwork` decides.
- Test set (now 28 cases, 6 look-alike screenshots without app names): 42/56 → 56/56 on the screenshots; 160/160 overall. Average 1.0 s per import (was 0.8 s: the `screen` object adds output).

## Measured (2026-12-24, Gemini Helium and DeepSeek)

- The user's 6 real screenshots, 5 runs each (Messenger, Instagram, Threads, TikTok, 2 Zalo):
  - no hints, "which app is this?": Gemini 28/30, DeepSeek 14/30
  - own answer with this prompt: Gemini 30/30, DeepSeek 26/30 (Threads → Instagram)
  - after `decideNetwork`: both 30/30
- 12 harder chats (WhatsApp, iMessage, Vietnamese SMS, light mode, a day moved within the week): before the fixes Gemini 144/159, DeepSeek 142/159. Both missed the moved day and the Vietnamese SMS on every run; DeepSeek also missed WhatsApp in 2 of 3. After: all right.
- Full set (44 chats): Gemini 592/592 in 4 runs, DeepSeek 443/444 in 3 runs (a Threads username as the name, since fixed).
- `thinkingLevel: 'low'` scored the same as `minimal` (267/267) and was slower.
- Time per import: Gemini median about 3 s, up to 23 s; DeepSeek about 1 s, up to 3 s. Cost: Gemini about 0.6¢, DeepSeek about 0.1¢.

## Extending

- New AI: add it to `AIS` (`src/lib/ai.ts`), write its `AiProvider`, add it to `PROVIDERS` in `src/ai/extract.ts`, its storage key in `src/settings.ts` and its `keyHelp` text. `extractWithBackup` uses only the first two AIs with a key.

- New network: add it to `NETWORKS` in `src/lib/networks.ts` and its label to `networks` in both languages in `src/i18n/strings.ts`. Add a rule to `src/lib/contact.ts` if it has a profile/chat URL.
- New booking field: `BookingInput`/`Booking` (`src/lib/types.ts`), the prompt's key list and example, `parseReply`, `mergeDraft`, `BOOKING_FIELDS` in `BookingEditor.tsx`, `BookingForm`, `sanitizeBooking` in `src/db/backup.ts`, the strings, and tests.
- Changing the prompt, `dateWords.ts` or `holidays.ts`: run the AI test set before and after ([[testing]] → AI test set). Add a case to `scripts/eval-ai/cases.json` for every real mistake.
- New date words: add them to `resolveDateWords` with an AD test; anything not fully understood must return `unknown`, never a guess.
- Switching to thinking mode: set `thinking: {type:'enabled'}` and raise `max_tokens`; thinking ignores `temperature`.

## Traps

- An agreed weekday often drops the week said earlier ("thứ 6 tuần sau" → "thứ 6 kín, thứ 7 nha"). Without `dateWeek`, the answer was this week's Saturday on both AIs, every run (2026-12-24).
- A code rule that overrides the AI needs the chat's context: give it a reply key for what earlier messages said (`dayPart`, `dateWeek`).
- The agreed time often drops the part of day said earlier ("6h tối?" → "7h nha" → "dạ ok"). Without `dayPart`, "7h" became 07:00 (found 2026-12-14).
- The AI may leave `name` empty when it doesn't look like a person's name ("Sushi"), even though it read it in the header.
- Counts from Tết ("trước Tết 3 ngày") are still decided by the AI and are occasionally read as a deadline (about 1 run in 14 gives no date). Computing them in code from `holidayCalendar` would remove this.
- Never trust the AI's own `network` for screenshots: it calls Threads and TikTok "instagram" and Zalo "facebook". Add a rule to `decideNetwork` instead, with a test (NW-T*) built from what the AI read on a real screenshot.
- The AI sometimes misreads an icon (an Instagram camera as "+", a call button that is not there). Rules on header text come before rules on icons.

- Accent-free text merges words: `sau` (after) / `sáu` (six), `mung` = `mùng` / `mừng`, `le` = `lễ` / `lẽ`, `nay` = `nay` / `này`, `mot` = `mốt` / `một`, `tam` = `tầm` / `tám`. `dateWords.ts` and `holidays.ts` match these on the accented text (`mốt`, `tầm`, `lễ`, `mùng`) or with context (`nay` after a weekday is `này`; `sau` after `thứ`/`tuần` is not "after").
- JS `\b` is ASCII-only: around accented words use `(?<!\p{L})…(?!\p{L})` with the `u` flag.

- If DeepSeek's JSON mode fails, `content` comes back as spaces with `finish_reason: 'stop'`; that is `bad-response`, not success.
- `deepseek-v4-pro` does not accept images (400 "This model does not support image").
- `extract` and `prepare` are injected as props into `AiImportPanel` and `BookingEditor`, so tests never hit the network or a canvas.
