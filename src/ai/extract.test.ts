import { describe, expect, it, vi } from 'vitest'
import {
  DEEPSEEK_MODEL,
  DEEPSEEK_URL,
  EXTRACT_SYSTEM_PROMPT,
  ExtractError,
  type ExtractErrorKind,
  buildExtractRequest,
  extractBooking,
  extractErrorMessage,
  parseExtractResponse,
} from './extract'

describe('ai extract', () => {
  it('DS-T1: builds DeepSeek request with images, text, thinking disabled, and JSON mode', () => {
    const now = new Date(2026, 11, 11, 15, 4)
    const req = buildExtractRequest({
      images: [
        { mediaType: 'image/jpeg', data: 'AAA' },
        { mediaType: 'image/jpeg', data: 'BBB' },
      ],
      text: '  hi  ',
      now,
      timeZone: 'America/Chicago',
    })

    expect(DEEPSEEK_MODEL).toBe('deepseek-flash')
    expect(EXTRACT_SYSTEM_PROMPT).toContain('JSON')
    expect(EXTRACT_SYSTEM_PROMPT).toContain('Example JSON')

    expect(req).toEqual({
      model: 'deepseek-flash',
      messages: [
        { role: 'system', content: EXTRACT_SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: { url: 'data:image/jpeg;base64,AAA' },
            },
            {
              type: 'image_url',
              image_url: { url: 'data:image/jpeg;base64,BBB' },
            },
            {
              type: 'text',
              text: 'Today is Friday, 2026-12-11, 15:04, time zone America/Chicago.\n\nChat text:\nhi',
            },
          ],
        },
      ],
      response_format: { type: 'json_object' },
      thinking: { type: 'disabled' },
      max_tokens: 2000,
      stream: false,
    })

    expect('temperature' in req).toBe(false)
    expect('top_p' in req).toBe(false)

    const blankTextReq = buildExtractRequest({
      images: [{ mediaType: 'image/jpeg', data: 'AAA' }],
      text: '   ',
      now,
      timeZone: 'America/Chicago',
    })

    expect(blankTextReq.messages[1].content).toEqual([
      {
        type: 'image_url',
        image_url: { url: 'data:image/jpeg;base64,AAA' },
      },
      {
        type: 'text',
        text: 'Today is Friday, 2026-12-11, 15:04, time zone America/Chicago.',
      },
    ])
  })

  it('DS-T2: parses valid DeepSeek responses and normalizes messy fields', () => {
    const messyBody = {
      choices: [
        {
          finish_reason: 'stop',
          message: {
            content: JSON.stringify({
              name: '  Lan  ',
              network: 'myspace',
              handle: '  @lan  ',
              date: '2026-13-40',
              time: '25:00',
              note: '  Gel  ',
            }),
          },
        },
      ],
    }

    expect(parseExtractResponse(messyBody)).toEqual({
      name: 'Lan',
      phone: '',
      network: 'other',
      handle: '@lan',
      date: '',
      time: '',
      services: [],
      otherService: '',
      note: 'Gel',
    })

    const validBody = {
      choices: [
        {
          finish_reason: 'stop',
          message: {
            content: JSON.stringify({
              name: 'Lan',
              network: 'instagram',
              handle: '@lan.nails',
              date: '2026-12-20',
              time: '14:30',
              note: 'Gel, almond shape',
            }),
          },
        },
      ],
    }

    expect(parseExtractResponse(validBody)).toEqual({
      name: 'Lan',
      phone: '',
      network: 'instagram',
      handle: '@lan.nails',
      date: '2026-12-20',
      time: '14:30',
      services: [],
      otherService: '',
      note: 'Gel, almond shape',
    })
  })

  it('DS-T3: throws ExtractError for refusal, truncation, blank content, invalid JSON, and malformed bodies', () => {
    const validJson = JSON.stringify({
      name: 'Lan',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-20',
      time: '14:30',
      note: 'Gel',
    })

    const cases: Array<[unknown, ExtractErrorKind]> = [
      [
        {
          choices: [
            { finish_reason: 'content_filter', message: { content: validJson } },
          ],
        },
        'refused',
      ],
      [
        {
          choices: [
            { finish_reason: 'stop', message: { content: '', refusal: 'blocked' } },
          ],
        },
        'refused',
      ],
      [
        {
          choices: [{ finish_reason: 'length', message: { content: validJson } }],
        },
        'bad-response',
      ],
      [
        {
          choices: [{ finish_reason: 'stop', message: { content: '   ' } }],
        },
        'bad-response',
      ],
      [
        {
          choices: [{ finish_reason: 'stop', message: { content: 'not json' } }],
        },
        'bad-response',
      ],
      [
        {
          choices: [{ finish_reason: 'stop', message: { content: '[1]' } }],
        },
        'bad-response',
      ],
      [{}, 'bad-response'],
      [null, 'bad-response'],
      [{ choices: [] }, 'bad-response'],
    ]

    for (const [body, expectedKind] of cases) {
      let caught: unknown
      try {
        parseExtractResponse(body)
      } catch (err) {
        caught = err
      }
      expect(caught).toBeInstanceOf(ExtractError)
      expect((caught as ExtractError).kind).toBe(expectedKind)
    }
  })

  it('DS-T4: validates key and input before calling fetch', async () => {
    const fakeFetch = vi.fn<typeof fetch>()

    let caught: unknown
    try {
      await extractBooking(
        { images: [], text: 'hi', apiKey: '  ' },
        fakeFetch,
      )
    } catch (err) {
      caught = err
    }
    expect(caught).toBeInstanceOf(ExtractError)
    expect((caught as ExtractError).kind).toBe('no-key')
    expect(fakeFetch).not.toHaveBeenCalled()

    caught = undefined
    try {
      await extractBooking(
        { images: [], text: '   ', apiKey: 'sk-1' },
        fakeFetch,
      )
    } catch (err) {
      caught = err
    }
    expect(caught).toBeInstanceOf(ExtractError)
    expect((caught as ExtractError).kind).toBe('empty')
    expect(fakeFetch).not.toHaveBeenCalled()
  })

  it('DS-T5: posts trimmed bearer auth and built request body to DEEPSEEK_URL and returns parsed draft', async () => {
    const img = { mediaType: 'image/jpeg' as const, data: 'AAA' }
    const now = new Date(2026, 11, 11, 15, 4)
    const timeZone = 'America/Chicago'
    const draft = {
      name: 'Lan',
      phone: '',
      network: 'instagram' as const,
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      services: [] as const,
      otherService: '',
      note: 'Gel',
    }

    const fakeFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            { finish_reason: 'stop', message: { content: JSON.stringify(draft) } },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const result = await extractBooking(
      { images: [img], text: 'hi', apiKey: ' sk-1 ', now, timeZone },
      fakeFetch,
    )

    expect(fakeFetch).toHaveBeenCalledTimes(1)
    const [url, init] = fakeFetch.mock.calls[0]
    expect(url).toBe(DEEPSEEK_URL)
    expect(DEEPSEEK_URL).toBe('https://api.deepseek.com/chat/completions')
    expect(init?.method).toBe('POST')
    expect(init?.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer sk-1',
    })
    expect(init?.signal).toBeInstanceOf(AbortSignal)
    expect(JSON.parse(init?.body as string)).toEqual(
      buildExtractRequest({ images: [img], text: 'hi', now, timeZone }),
    )
    expect(result).toEqual(draft)
  })

  it('DS-T6: maps HTTP statuses, invalid JSON, and network/timeout errors to ExtractError kinds and messages', async () => {
    const cases: Array<[() => Promise<Response>, ExtractErrorKind]> = [
      [() => Promise.resolve(new Response('', { status: 401 })), 'bad-key'],
      [() => Promise.resolve(new Response('', { status: 403 })), 'bad-key'],
      [() => Promise.resolve(new Response('', { status: 402 })), 'no-balance'],
      [() => Promise.resolve(new Response('', { status: 429 })), 'busy'],
      [() => Promise.resolve(new Response('', { status: 500 })), 'busy'],
      [() => Promise.resolve(new Response('', { status: 503 })), 'busy'],
      [() => Promise.resolve(new Response('', { status: 400 })), 'failed'],
      [
        () => Promise.resolve(new Response('not json', { status: 200 })),
        'bad-response',
      ],
      [() => Promise.reject(new TypeError('Failed to fetch')), 'offline'],
      [
        () => Promise.reject(new DOMException('The operation timed out.', 'TimeoutError')),
        'busy',
      ],
    ]

    for (const [respond, expectedKind] of cases) {
      const fakeFetch = vi.fn<typeof fetch>().mockImplementationOnce(respond)

      let caught: unknown
      try {
        await extractBooking(
          { images: [], text: 'hi', apiKey: 'sk-1' },
          fakeFetch,
        )
      } catch (err) {
        caught = err
      }

      expect(caught).toBeInstanceOf(ExtractError)
      const err = caught as ExtractError
      expect(err.kind).toBe(expectedKind)
      expect(err.message).toBe(extractErrorMessage(expectedKind))
    }
  })

  it('BE-T8: documents phone, services, otherService, all six service ids, and a 9-key example JSON in EXTRACT_SYSTEM_PROMPT', () => {
    expect(EXTRACT_SYSTEM_PROMPT).toContain(
      'name, network, handle, phone, date, time, services, otherService, note',
    )

    const servicesInstruction = EXTRACT_SYSTEM_PROMPT.match(
      /services:([\s\S]*?)otherService:/,
    )
    expect(servicesInstruction).not.toBeNull()

    for (const id of [
      'natural',
      'extensions',
      'pedicure',
      'lashLift',
      'lashExtensions',
      'other',
    ]) {
      expect(servicesInstruction![1]).toMatch(new RegExp(`\\b${id}\\b`))
    }

    const match = EXTRACT_SYSTEM_PROMPT.match(/Example JSON:\s*(\{[\s\S]*?\})/)
    expect(match).not.toBeNull()
    const example = JSON.parse(match![1]) as Record<string, unknown>
    expect(Object.keys(example).sort()).toEqual([
      'date',
      'handle',
      'name',
      'network',
      'note',
      'otherService',
      'phone',
      'services',
      'time',
    ])
  })

  it('BE-T9: parses and normalizes phone, services, and otherService in parseExtractResponse', () => {
    const wrap = (obj: Record<string, unknown>) => ({
      choices: [
        {
          finish_reason: 'stop',
          message: { content: JSON.stringify(obj) },
        },
      ],
    })

    expect(
      parseExtractResponse(
        wrap({
          name: 'Lan',
          phone: '0912 345 678',
          network: 'zalo',
          handle: '0912 345 678',
          date: '2026-12-20',
          time: '14:30',
          services: ['pedicure', 'natural', 'nope'],
          otherService: '',
          note: 'Gel',
        }),
      ),
    ).toEqual({
      name: 'Lan',
      phone: '0912 345 678',
      network: 'zalo',
      handle: '0912 345 678',
      date: '2026-12-20',
      time: '14:30',
      services: ['natural', 'pedicure'],
      otherService: '',
      note: 'Gel',
    })

    const badPhoneAndMissingServices = parseExtractResponse(
      wrap({
        name: 'Mai',
        phone: 'call me',
        network: 'instagram',
        handle: '@mai',
        date: '',
        time: '',
        note: '',
      }),
    )
    expect(badPhoneAndMissingServices.phone).toBe('')
    expect(badPhoneAndMissingServices.services).toEqual([])
    expect(badPhoneAndMissingServices.otherService).toBe('')

    const inferredOther = parseExtractResponse(
      wrap({
        name: 'Hoa',
        phone: '',
        network: 'other',
        handle: '',
        date: '',
        time: '',
        services: ['natural'],
        otherService: 'Đắp gel',
        note: '',
      }),
    )
    expect(inferredOther.services).toEqual(['natural', 'other'])
    expect(inferredOther.otherService).toBe('Đắp gel')

    const otherWithoutText = parseExtractResponse(
      wrap({
        name: 'Trang',
        phone: '',
        network: 'other',
        handle: '',
        date: '',
        time: '',
        services: ['other'],
        otherService: '',
        note: '',
      }),
    )
    expect(otherWithoutText.services).toEqual(['other'])
    expect(otherWithoutText.otherService).toBe('')
  })
})
