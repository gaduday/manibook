import { describe, expect, it } from 'vitest'
import { ExtractError, type ExtractErrorKind } from './errors'
import { GEMINI_MODEL, gemini } from './gemini'

const answer = (text: string, over: Record<string, unknown> = {}) => ({
  candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP', ...over }],
})

describe('gemini', () => {
  it('GM-T1: sends images then text to Gemini Helium in JSON mode with minimal thinking, and the key only in a header', () => {
    expect(GEMINI_MODEL).toBe('gemini-helium')
    expect(gemini.url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-helium:generateContent',
    )
    expect(gemini.headers('g-1')).toEqual({ 'x-goog-api-key': 'g-1' })

    const body = gemini.body({
      system: 'SYS',
      images: [
        { mediaType: 'image/jpeg', data: 'AAA' },
        { mediaType: 'image/png', data: 'BBB' },
      ],
      text: 'hi',
    })
    expect(body).toMatchObject({
      systemInstruction: { parts: [{ text: 'SYS' }] },
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { mimeType: 'image/jpeg', data: 'AAA' } },
            { inlineData: { mimeType: 'image/png', data: 'BBB' } },
            { text: 'hi' },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingLevel: 'minimal' },
      },
    })
    expect(JSON.stringify(body)).not.toContain('temperature')
  })

  it('GM-T2: reads the answer text, joining parts and skipping thoughts', () => {
    expect(gemini.readText(answer('{"name":"Lan"}'))).toBe('{"name":"Lan"}')
    expect(
      gemini.readText({
        candidates: [
          {
            finishReason: 'STOP',
            content: { parts: [{ text: 'thinking…', thought: true }, { text: '{"a":' }, { text: '1}' }] },
          },
        ],
      }),
    ).toBe('{"a":1}')
  })

  it('GM-T3: maps blocked, cut off, blank and malformed answers to error kinds', () => {
    const cases: Array<[unknown, ExtractErrorKind]> = [
      [{ promptFeedback: { blockReason: 'PROHIBITED_CONTENT' } }, 'refused'],
      [answer('{}', { finishReason: 'SAFETY' }), 'refused'],
      [answer('{}', { finishReason: 'SPII' }), 'refused'],
      [answer('{}', { finishReason: 'BLOCKLIST' }), 'refused'],
      [answer('{}', { finishReason: 'PROHIBITED_CONTENT' }), 'refused'],
      [answer('{"name":', { finishReason: 'MAX_TOKENS' }), 'bad-response'],
      [answer('{}', { finishReason: 'OTHER' }), 'bad-response'],
      [answer('   '), 'bad-response'],
      [{ candidates: [{ finishReason: 'STOP' }] }, 'bad-response'],
      [{ candidates: [] }, 'bad-response'],
      [{}, 'bad-response'],
      [null, 'bad-response'],
    ]
    for (const [body, kind] of cases) {
      let caught: unknown
      try {
        gemini.readText(body)
      } catch (err) {
        caught = err
      }
      expect(caught).toBeInstanceOf(ExtractError)
      expect((caught as ExtractError).kind).toBe(kind)
    }
  })

  it('GM-T4: recognizes a wrong key in a 400 reply', () => {
    expect(
      gemini.isBadKeyReply?.({
        error: { code: 400, status: 'INVALID_ARGUMENT', details: [{ '@type': 'x', reason: 'API_KEY_INVALID' }] },
      }),
    ).toBe(true)
    expect(gemini.isBadKeyReply?.({ error: { code: 400, status: 'INVALID_ARGUMENT' } })).toBe(false)
    expect(gemini.isBadKeyReply?.(null)).toBe(false)
  })
})
