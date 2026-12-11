import Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it, vi } from 'vitest'
import { NETWORKS } from '../lib/networks'
import {
  BOOKING_SCHEMA,
  EXTRACT_SYSTEM_PROMPT,
  ExtractError,
  buildExtractRequest,
  extractBooking,
  extractErrorMessage,
  parseExtractResponse,
} from './extract'

type ExtractErrorKind = ExtractError['kind']

describe('ai extract', () => {
  it('T25: builds Opus 5.5 request with images, text, fallback beta, and schema', () => {
    const req = buildExtractRequest({
      images: [
        { mediaType: 'image/jpeg', data: 'AAA' },
        { mediaType: 'image/png', data: 'BBB' },
      ],
      text: '  hi, tomorrow 2pm?  ',
      model: 'claude-opus-5-5',
      now: new Date(2026, 11, 11, 9, 5),
      timeZone: 'America/Chicago',
    })

    expect(req).toEqual({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      system: EXTRACT_SYSTEM_PROMPT,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: {
        effort: 'medium',
        format: { type: 'json_schema', schema: BOOKING_SCHEMA },
      },
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: 'image/jpeg', data: 'AAA' },
            },
            {
              type: 'image',
              source: { type: 'base64', media_type: 'image/png', data: 'BBB' },
            },
            {
              type: 'text',
              text: 'Today is Friday, 2026-12-11, 09:05, time zone America/Chicago.\n\nChat text:\nhi, tomorrow 2pm?',
            },
          ],
        },
      ],
    })

    expect('thinking' in req).toBe(false)
    expect('temperature' in req).toBe(false)
    expect('top_p' in req).toBe(false)
    expect('top_k' in req).toBe(false)
  })

  it('T26: omits fallback fields for Haiku 5.5 and omits chat text section when blank', () => {
    const now = new Date(2026, 11, 11, 9, 5)

    const haikuReq = buildExtractRequest({
      images: [],
      text: '  hi, tomorrow 2pm?  ',
      model: 'claude-haiku-5-5',
      now,
      timeZone: 'America/Chicago',
    })

    expect(haikuReq.model).toBe('claude-haiku-5-5')
    expect('betas' in haikuReq).toBe(false)
    expect('fallbacks' in haikuReq).toBe(false)
    expect(haikuReq.messages).toEqual([
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'Today is Friday, 2026-12-11, 09:05, time zone America/Chicago.\n\nChat text:\nhi, tomorrow 2pm?',
          },
        ],
      },
    ])

    const blankTextReq = buildExtractRequest({
      images: [{ mediaType: 'image/jpeg', data: 'AAA' }],
      text: '  ',
      model: 'claude-opus-5-5',
      now,
      timeZone: 'America/Chicago',
    })

    expect(blankTextReq.messages[0].content).toEqual([
      {
        type: 'image',
        source: { type: 'base64', media_type: 'image/jpeg', data: 'AAA' },
      },
      {
        type: 'text',
        text: 'Today is Friday, 2026-12-11, 09:05, time zone America/Chicago.',
      },
    ])
  })

  it('T27: defines strict BOOKING_SCHEMA with all 6 string fields and network enum', () => {
    expect(BOOKING_SCHEMA.type).toBe('object')
    expect(BOOKING_SCHEMA.additionalProperties).toBe(false)
    expect(BOOKING_SCHEMA.required).toEqual([
      'name',
      'network',
      'handle',
      'date',
      'time',
      'note',
    ])

    for (const key of ['name', 'network', 'handle', 'date', 'time', 'note'] as const) {
      expect(BOOKING_SCHEMA.properties[key].type).toBe('string')
    }
    expect(BOOKING_SCHEMA.properties.network.enum).toEqual(NETWORKS.map((n) => n.id))
  })

  it('T28: parses text block after thinking block and normalizes invalid or non-string fields', () => {
    const okMessage = {
      stop_reason: 'end_turn',
      content: [
        { type: 'thinking', thinking: 'analyzing screenshot' },
        {
          type: 'text',
          text: JSON.stringify({
            name: ' Lan ',
            network: 'instagram',
            handle: '@lan',
            date: '2026-12-14',
            time: '14:30',
            note: 'Gel',
          }),
        },
      ],
    }

    expect(parseExtractResponse(okMessage)).toEqual({
      name: 'Lan',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      note: 'Gel',
    })

    const messyMessage = {
      stop_reason: 'end_turn',
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            name: 5,
            network: 'myspace',
            handle: '',
            date: '2026-02-30',
            time: '2pm',
          }),
        },
      ],
    }

    expect(parseExtractResponse(messyMessage)).toEqual({
      name: '',
      network: 'other',
      handle: '',
      date: '',
      time: '',
      note: '',
    })
  })

  it('T29: throws ExtractError for refusal, max_tokens, missing text block, and invalid JSON', () => {
    const validJsonText = JSON.stringify({
      name: 'Lan',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      note: 'Gel',
    })
    const cases: Array<[unknown, ExtractErrorKind]> = [
      [
        {
          stop_reason: 'refusal',
          content: [{ type: 'text', text: validJsonText }],
        },
        'refused',
      ],
      [
        {
          stop_reason: 'max_tokens',
          content: [{ type: 'text', text: validJsonText }],
        },
        'bad-response',
      ],
      [
        {
          stop_reason: 'end_turn',
          content: [{ type: 'thinking', thinking: 'only thinking' }],
        },
        'bad-response',
      ],
      [
        {
          stop_reason: 'end_turn',
          content: [{ type: 'text', text: 'not json' }],
        },
        'bad-response',
      ],
    ]

    for (const [message, expectedKind] of cases) {
      let caught: unknown
      try {
        parseExtractResponse(message)
      } catch (err) {
        caught = err
      }
      expect(caught).toBeInstanceOf(ExtractError)
      expect((caught as ExtractError).kind).toBe(expectedKind)
    }
  })

  it('T30: validates key/input before calling API and returns parsed booking on success', async () => {
    const create = vi.fn()
    const client = { beta: { messages: { create } } }
    const now = new Date(2026, 11, 11, 9, 5)
    const timeZone = 'America/Chicago'

    let caught: unknown
    try {
      await extractBooking(
        {
          images: [],
          text: 'hi',
          apiKey: ' ',
          model: 'claude-opus-5-5',
          now,
          timeZone,
        },
        client,
      )
    } catch (err) {
      caught = err
    }
    expect(caught).toBeInstanceOf(ExtractError)
    expect((caught as ExtractError).kind).toBe('no-key')
    expect(create).not.toHaveBeenCalled()

    caught = undefined
    try {
      await extractBooking(
        {
          images: [],
          text: '   ',
          apiKey: 'sk-ant-test',
          model: 'claude-opus-5-5',
          now,
          timeZone,
        },
        client,
      )
    } catch (err) {
      caught = err
    }
    expect(caught).toBeInstanceOf(ExtractError)
    expect((caught as ExtractError).kind).toBe('empty')
    expect(create).not.toHaveBeenCalled()

    create.mockResolvedValueOnce({
      stop_reason: 'end_turn',
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            name: 'Lan',
            network: 'instagram',
            handle: '@lan',
            date: '2026-12-14',
            time: '14:30',
            note: 'Gel',
          }),
        },
      ],
    })

    const params = {
      images: [{ mediaType: 'image/jpeg' as const, data: 'AAA' }],
      text: 'tomorrow 2:30pm',
      apiKey: 'sk-ant-test',
      model: 'claude-opus-5-5' as const,
      now,
      timeZone,
    }
    const result = await extractBooking(params, client)

    expect(create).toHaveBeenCalledTimes(1)
    expect(create).toHaveBeenCalledWith(
      buildExtractRequest({
        images: params.images,
        text: params.text,
        model: params.model,
        now: params.now,
        timeZone: params.timeZone,
      }),
    )
    expect(result).toEqual({
      name: 'Lan',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      note: 'Gel',
    })
  })

  it('T31: maps SDK/unknown errors to ExtractError kinds and provides exact user messages', async () => {
    const errorCases: Array<[unknown, ExtractErrorKind]> = [
      [Anthropic.APIError.generate(401, undefined, 'unauth', new Headers()), 'bad-key'],
      [Anthropic.APIError.generate(403, undefined, 'forbidden', new Headers()), 'bad-key'],
      [Anthropic.APIError.generate(429, undefined, 'rate limit', new Headers()), 'busy'],
      [Anthropic.APIError.generate(529, undefined, 'overloaded', new Headers()), 'busy'],
      [Anthropic.APIError.generate(500, undefined, 'server error', new Headers()), 'busy'],
      [Anthropic.APIError.generate(400, undefined, 'bad req', new Headers()), 'failed'],
      [new Anthropic.APIConnectionError({ message: 'x' }), 'offline'],
      [new Error('x'), 'failed'],
    ]

    for (const [thrown, expectedKind] of errorCases) {
      const create = vi.fn().mockRejectedValueOnce(thrown)
      const client = { beta: { messages: { create } } }

      let caught: unknown
      try {
        await extractBooking(
          {
            images: [],
            text: 'hi',
            apiKey: 'sk-ant-test',
            model: 'claude-opus-5-5',
          },
          client,
        )
      } catch (err) {
        caught = err
      }
      expect(caught).toBeInstanceOf(ExtractError)
      expect((caught as ExtractError).kind).toBe(expectedKind)
    }

    expect(extractErrorMessage('no-key')).toBe(
      'Add your Claude API key in Settings first.',
    )
    expect(extractErrorMessage('empty')).toBe(
      'Add a screenshot or paste the chat first.',
    )
    expect(extractErrorMessage('offline')).toBe(
      "No internet connection. Try again when you're online.",
    )
    expect(extractErrorMessage('bad-key')).toBe(
      'Your Claude API key was not accepted. Check it in Settings.',
    )
    expect(extractErrorMessage('busy')).toBe(
      'Claude is busy right now. Try again in a minute.',
    )
    expect(extractErrorMessage('refused')).toBe(
      "The AI couldn't read this chat. Please fill the form by hand.",
    )
    expect(extractErrorMessage('bad-response')).toBe(
      "The AI reply didn't make sense. Try again or fill the form by hand.",
    )
    expect(extractErrorMessage('failed')).toBe('Something went wrong. Try again.')
  })
})
