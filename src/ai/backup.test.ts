import { describe, expect, it, vi } from 'vitest'
import { DEEPSEEK_URL } from './deepseek'
import { ExtractError, type ExtractErrorKind, extractErrorMessage } from './errors'
import { BACKUP_AFTER_MS, extractWithBackup } from './extract'
import { GEMINI_URL } from './gemini'

const now = new Date(2026, 11, 14, 15, 35)
const chat = { images: [], text: 'mai 3h chiều, em Lan', now, timeZone: 'Asia/Ho_Chi_Minh' }
const G = { ai: 'gemini', apiKey: 'g-1' } as const
const D = { ai: 'deepseek', apiKey: 'sk-1' } as const

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const geminiOk = (o: object) =>
  json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(o) }] } }] })
const deepseekOk = (o: object) =>
  json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(o) } }] })

type Reply = () => Response | Promise<Response>

/** A fake fetch that answers per AI and records which AI each call went to. */
function fakeAis(replies: { gemini?: Reply; deepseek?: Reply }) {
  const calls: string[] = []
  const fetchImpl = vi.fn<typeof fetch>(async (url) => {
    const ai = url === GEMINI_URL ? 'gemini' : url === DEEPSEEK_URL ? 'deepseek' : String(url)
    calls.push(ai)
    const reply = replies[ai as 'gemini' | 'deepseek']
    if (!reply) throw new Error(`unexpected call to ${ai}`)
    return reply()
  })
  return { fetchImpl, calls }
}

async function failure(p: Promise<unknown>): Promise<ExtractError> {
  try {
    await p
  } catch (err) {
    expect(err).toBeInstanceOf(ExtractError)
    return err as ExtractError
  }
  throw new Error('expected a failure')
}

describe('extractWithBackup', () => {
  it('GM-T5: uses only the main AI when it works, with its own key header', async () => {
    const { fetchImpl, calls } = fakeAis({ gemini: () => geminiOk({ name: 'Lan', timeText: '3h chiều', dateText: 'mai' }) })
    const result = await extractWithBackup({ ...chat, ais: [G, D] }, fetchImpl)
    expect(result.backup).toBeNull()
    expect(result.draft).toMatchObject({ name: 'Lan', date: '2026-12-15', time: '15:00' })
    expect(calls).toEqual(['gemini'])
    expect(fetchImpl.mock.calls[0][1]?.headers).toEqual({ 'Content-Type': 'application/json', 'x-goog-api-key': 'g-1' })
  })

  it('GM-T6: any main AI failure goes to the backup, and the result says why', async () => {
    const badKey = () => json({ error: { code: 400, details: [{ reason: 'API_KEY_INVALID' }] } }, 400)
    const cases: Array<[Reply, ExtractErrorKind, number]> = [
      [badKey, 'bad-key', 1],
      [() => json({}, 403), 'bad-key', 1],
      [() => json({}, 402), 'no-balance', 1],
      [() => json({}, 429), 'busy', 1],
      [() => json({}, 503), 'busy', 1],
      [() => json({}, 400), 'failed', 1],
      [() => json({}, 404), 'failed', 1],
      [() => json({ promptFeedback: { blockReason: 'SAFETY' } }), 'refused', 1],
      // An unreadable answer is asked for once more before the backup steps in.
      [() => json({ candidates: [] }), 'bad-response', 2],
      [() => Promise.reject(new TypeError('Load failed')), 'offline', 1],
      [() => Promise.reject(new DOMException('timed out', 'TimeoutError')), 'busy', 1],
    ]
    for (const [reply, kind, geminiCalls] of cases) {
      const { fetchImpl, calls } = fakeAis({ gemini: reply, deepseek: () => deepseekOk({ name: 'Lan' }) })
      const result = await extractWithBackup({ ...chat, ais: [G, D] }, fetchImpl)
      expect(result.draft.name).toBe('Lan')
      expect(result.backup).toEqual({ failed: 'gemini', kind, ai: 'deepseek' })
      expect(calls).toEqual([...Array(geminiCalls).fill('gemini'), 'deepseek'])
    }
  })

  it('GM-T7: DeepSeek as main AI falls back to Gemini', async () => {
    const { fetchImpl, calls } = fakeAis({ deepseek: () => json({}, 402), gemini: () => geminiOk({ name: 'Lan' }) })
    const result = await extractWithBackup({ ...chat, ais: [D, G] }, fetchImpl)
    expect(result.backup).toEqual({ failed: 'deepseek', kind: 'no-balance', ai: 'gemini' })
    expect(calls).toEqual(['deepseek', 'gemini'])
  })

  it('GM-T8: with only one key saved, that AI is used directly', async () => {
    const { fetchImpl, calls } = fakeAis({ deepseek: () => deepseekOk({ name: 'Lan' }) })
    const result = await extractWithBackup({ ...chat, ais: [{ ...G, apiKey: ' ' }, D] }, fetchImpl)
    expect(result).toMatchObject({ draft: { name: 'Lan' }, backup: null })
    expect(calls).toEqual(['deepseek'])

    const busy = fakeAis({ deepseek: () => json({}, 503) })
    const err = await failure(extractWithBackup({ ...chat, ais: [{ ...G, apiKey: '' }, D] }, busy.fetchImpl))
    expect(err).toMatchObject({ kind: 'busy', ai: 'deepseek', backup: undefined })
    expect(busy.calls).toEqual(['deepseek'])
  })

  it('GM-T9: no key or nothing to read fails without calling any AI', async () => {
    const { fetchImpl, calls } = fakeAis({})
    expect((await failure(extractWithBackup({ ...chat, ais: [] }, fetchImpl))).kind).toBe('no-key')
    expect((await failure(extractWithBackup({ ...chat, text: ' ', ais: [G, D] }, fetchImpl))).kind).toBe('empty')
    expect(calls).toEqual([])
  })

  it('GM-T10: when both fail, the error is the main AI’s and names the backup', async () => {
    const { fetchImpl, calls } = fakeAis({ gemini: () => json({}, 403), deepseek: () => json({}, 402) })
    const err = await failure(extractWithBackup({ ...chat, ais: [G, D] }, fetchImpl))
    expect(err).toMatchObject({ kind: 'bad-key', ai: 'gemini', backup: 'deepseek' })
    expect(calls).toEqual(['gemini', 'deepseek'])
    expect(extractErrorMessage(err)).toBe(
      "Your Gemini API key was not accepted. Check it in Settings. The backup, DeepSeek, didn't work either.",
    )
    expect(extractErrorMessage(err, 'vi')).toBe(
      'Khóa API Gemini không đúng. Hãy kiểm tra trong Cài đặt. AI dự phòng DeepSeek cũng không được.',
    )
  })

  it('GM-T11: "no internet" is shown only when neither AI can be reached', async () => {
    const off = () => Promise.reject(new TypeError('Load failed'))
    const both = await failure(extractWithBackup({ ...chat, ais: [G, D] }, fakeAis({ gemini: off, deepseek: off }).fetchImpl))
    expect(extractErrorMessage(both)).toBe("No internet connection. Try again when you're online.")
    // DeepSeek answered, so the phone is online: show DeepSeek's problem.
    const one = await failure(
      extractWithBackup({ ...chat, ais: [G, D] }, fakeAis({ gemini: off, deepseek: () => json({}, 402) }).fetchImpl),
    )
    expect(one).toMatchObject({ kind: 'no-balance', ai: 'deepseek' })
  })

  it('GM-T12: the main AI gets 25 seconds in total before the backup; a lone AI or the backup gets 90', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    const blankThenBusy = fakeAis({ gemini: () => json({ candidates: [] }), deepseek: () => deepseekOk({ name: 'Lan' }) })
    await extractWithBackup({ ...chat, ais: [G, D] }, blankThenBusy.fetchImpl)
    expect(BACKUP_AFTER_MS).toBe(25_000)
    // One deadline covers both Gemini requests.
    expect(timeout.mock.calls).toEqual([[25_000], [90_000]])

    timeout.mockClear()
    await extractWithBackup({ ...chat, ais: [D] }, fakeAis({ deepseek: () => deepseekOk({}) }).fetchImpl)
    expect(timeout.mock.calls).toEqual([[90_000]])
  })
})
