import { describe, expect, it, vi } from 'vitest'
import { DEEPSEEK_MODEL, DEEPSEEK_URL, deepseek, deepseekRequest } from './deepseek'
import { ExtractError, type ExtractErrorKind, extractErrorMessage } from './errors'
import {
  type BuildPromptInput,
  EXTRACT_SYSTEM_PROMPT,
  buildPrompt,
  extractBooking,
  finishDraft,
  parseReply,
  phoneAppearsIn,
  referenceDay,
  weekCalendar,
} from './extract'
import type { ScreenFacts } from './network'

const buildExtractRequest = (input: BuildPromptInput) => deepseekRequest(buildPrompt(input))
const readExtractReply = (body: unknown) => parseReply(deepseek.readText(body))
const parseExtractResponse = (body: unknown) => readExtractReply(body).draft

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
              text: `Today is Friday, 2026-12-11, 15:04, time zone America/Chicago.\n${weekCalendar(now)}\n\nChat text:\nhi`,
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
        text: `Today is Friday, 2026-12-11, 15:04, time zone America/Chicago.\n${weekCalendar(now)}`,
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
        { images: [], text: 'hi', ai: 'deepseek', apiKey: '  ' },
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
        { images: [], text: '   ', ai: 'deepseek', apiKey: 'sk-1' },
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
      { images: [img], text: 'hi', ai: 'deepseek', apiKey: ' sk-1 ', now, timeZone },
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
      const fakeFetch = vi.fn<typeof fetch>().mockImplementation(respond)

      let caught: unknown
      try {
        await extractBooking(
          { images: [], text: 'hi', ai: 'deepseek', apiKey: 'sk-1' },
          fakeFetch,
        )
      } catch (err) {
        caught = err
      }

      expect(caught).toBeInstanceOf(ExtractError)
      const err = caught as ExtractError
      expect(err.kind).toBe(expectedKind)
      expect(err.ai).toBe('deepseek')
      expect(err.message).toBe(extractErrorMessage({ kind: expectedKind, ai: 'deepseek' }))
      // Only an unreadable reply is retried, once.
      expect(fakeFetch).toHaveBeenCalledTimes(expectedKind === 'bad-response' ? 2 : 1)
    }
  })

  it('BE-T8: documents phone, services, otherService, all six service ids, and a 16-key example JSON in EXTRACT_SYSTEM_PROMPT', () => {
    expect(EXTRACT_SYSTEM_PROMPT).toContain(
      'name, network, handle, phone, dateText, dateWeek, sentText, sentDate, date, timeText, dayPart, time, services, otherService, note, screen',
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

    const match = EXTRACT_SYSTEM_PROMPT.match(/Example JSON:\s*(\{.*\})\s*$/)
    expect(match).not.toBeNull()
    const example = JSON.parse(match![1]) as Record<string, unknown>
    expect(Object.keys(example).sort()).toEqual([
      'date',
      'dateText',
      'dateWeek',
      'dayPart',
      'handle',
      'name',
      'network',
      'note',
      'otherService',
      'phone',
      'screen',
      'sentDate',
      'sentText',
      'services',
      'time',
      'timeText',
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

  it('AD-T12: weekCalendar lists four Thứ 2–Chủ nhật weeks with the Vietnamese week labels and marks today', () => {
    const cal = weekCalendar(new Date(2026, 11, 14, 20, 15))
    const lines = cal.split('\n')
    expect(lines).toHaveLength(5)
    expect(lines[1]).toBe(
      '- last week: T2 2026-12-07, T3 2026-12-08, T4 2026-12-09, T5 2026-12-10, T6 2026-12-11, T7 2026-12-12, CN 2026-12-13',
    )
    expect(lines[2]).toBe(
      '- this week (tuần này): T2 2026-12-14 (today), T3 2026-12-15, T4 2026-12-16, T5 2026-12-17, T6 2026-12-18, T7 2026-12-19, CN 2026-12-20',
    )
    expect(lines[3]).toContain('next week (tuần sau): T2 2026-12-21,')
    expect(lines[3]).toContain('T6 2026-12-25')
    expect(lines[4]).toContain('week after next (tuần sau nữa): T2 2026-12-28,')
    expect(lines[4]).toContain('CN 2027-01-03')

    // A Sunday belongs to the week that started the Monday before.
    const sunday = weekCalendar(new Date(2026, 11, 20, 9, 0)).split('\n')
    expect(sunday[2]).toContain('T2 2026-12-14, ')
    expect(sunday[2]).toContain('CN 2026-12-20 (today)')
  })

  it('AD-T13: the holiday list is added to the request only when given', () => {
    const now = new Date(2027, 0, 20, 10, 0)
    const textOf = (holidays?: string[]) => {
      const req = buildExtractRequest({ images: [], text: '28 Tết nha', now, timeZone: 'Asia/Ho_Chi_Minh', holidays })
      const part = req.messages[1].content[0]
      return part.type === 'text' ? part.text : ''
    }
    const withList = textOf(['28 Tết (28 tháng Chạp): 2027-02-04 (Thursday)'])
    expect(withList).toContain(
      'Vietnamese holidays (next dates):\n- 28 Tết (28 tháng Chạp): 2027-02-04 (Thursday)\n\nChat text:\n28 Tết nha',
    )
    expect(textOf()).not.toContain('Vietnamese holidays')
    expect(textOf([])).not.toContain('Vietnamese holidays')
  })

  it('AD-T14: readExtractReply returns dateText, timeText and a valid sentDate', () => {
    const wrap = (obj: Record<string, unknown>) => ({
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(obj) } }],
    })
    const reply = readExtractReply(
      wrap({ name: 'Lan', dateText: ' thứ 6 tuần sau ', timeText: '3h chiều', sentDate: '2026-12-11', date: '2026-12-25' }),
    )
    expect(reply.dateText).toBe('thứ 6 tuần sau')
    expect(reply.timeText).toBe('3h chiều')
    expect(reply.sentDate).toBe('2026-12-11')
    expect(reply.draft.date).toBe('2026-12-25')
    expect(readExtractReply(wrap({ sentDate: '11/12' })).sentDate).toBe('')
    expect(readExtractReply(wrap({ dateText: 5 })).dateText).toBe('')
  })

  it('AD-T15: finishDraft sets the day and time from their words, clears a deadline date, and checks the sent date', () => {
    const now = new Date(2026, 11, 14, 20, 15)
    const base = {
      name: 'Lan', phone: '', network: 'other' as const, handle: '', date: '2026-12-18', time: '03:00',
      services: [], otherService: '', note: 'Gel',
    }
    const reply = (
      over: Partial<{ dateText: string; timeText: string; sentText: string; sentDate: string; note: string; date: string }>,
    ) => ({
      draft: { ...base, ...(over.note !== undefined ? { note: over.note } : {}), ...(over.date !== undefined ? { date: over.date } : {}) },
      dateText: over.dateText ?? '',
      timeText: over.timeText ?? '',
      dateWeek: '',
      dayPart: '',
      sentText: over.sentText ?? '',
      sentDate: over.sentDate ?? '',
      screen: null,
    })
    const finish = (r: ReturnType<typeof reply>) => finishDraft(r, { now, text: '', hasImages: true })

    // The words win over the AI's own count.
    expect(finish(reply({ dateText: 'thứ 6 tuần sau', timeText: '3h' }))).toMatchObject({ date: '2026-12-25', time: '15:00' })
    // Words these rules leave to the AI keep its answer.
    expect(finish(reply({ dateText: '28 Tết', timeText: 'trưa' }))).toMatchObject({ date: '2026-12-18', time: '03:00' })
    expect(finish(reply({}))).toMatchObject({ date: '2026-12-18', time: '03:00', note: 'Gel' })
    // A deadline gives no date, and its words go into the note once.
    expect(finish(reply({ dateText: 'trước Tết' }))).toMatchObject({ date: '', note: 'Gel; trước Tết' })
    expect(finish(reply({ dateText: 'trước Tết', note: 'Khách muốn làm trước Tết' }))).toMatchObject({
      date: '',
      note: 'Khách muốn làm trước Tết',
    })
    expect(finish(reply({ dateText: 'sau Tết', note: '' }))).toMatchObject({ date: '', note: 'sau Tết' })
    // Counted from the day the message was sent (Friday 11 Dec).
    expect(finish(reply({ dateText: 'thứ 2 tuần sau', sentDate: '2026-12-11' }))).toMatchObject({ date: '2026-12-14' })
    expect(finish(reply({ dateText: 'mai', sentDate: '2026-12-13' }))).toMatchObject({ date: '2026-12-14' })
    // A sent date in the future or over a month old is ignored.
    expect(finish(reply({ dateText: 'mai', sentDate: '2026-12-20' }))).toMatchObject({ date: '2026-12-15' })
    expect(finish(reply({ dateText: 'mai', sentDate: '2026-10-01' }))).toMatchObject({ date: '2026-12-15' })
    // The date label above the message wins over the AI's sentDate.
    expect(finish(reply({ dateText: 'thứ 2 tuần sau', sentText: 'FRI AT 18:40', sentDate: '2026-12-14' }))).toMatchObject({
      date: '2026-12-14',
    })
    expect(finish(reply({ dateText: 'mai', sentText: 'Hôm qua' }))).toMatchObject({ date: '2026-12-14' })
  })

  it('AD-T16: referenceDay and phoneAppearsIn', () => {
    const now = new Date(2026, 11, 14, 20, 15)
    expect(referenceDay('', now)).toEqual(new Date(2026, 11, 14))
    expect(referenceDay('2026-12-11', now)).toEqual(new Date(2026, 11, 11))
    expect(referenceDay('2026-12-15', now)).toEqual(new Date(2026, 11, 14))
    expect(referenceDay('2026-11-12', now)).toEqual(new Date(2026, 11, 14))

    expect(phoneAppearsIn('0938 214 567', 'số em 0938214567 ạ')).toBe(true)
    expect(phoneAppearsIn('0938214567', 'số em 0938.214.567')).toBe(true)
    expect(phoneAppearsIn('0912 345 678', 'sđt +84 912 345 678')).toBe(true)
    expect(phoneAppearsIn('+84 912 345 678', 'sđt 0912-345-678')).toBe(true)
    expect(phoneAppearsIn('0912 345 678', 'mai 3h em qua nha')).toBe(false)
    expect(phoneAppearsIn('0912 345 679', 'sđt 0912 345 678')).toBe(false)
  })

  it('AD-T17: a phone number not in pasted text is dropped; with a screenshot it is kept', async () => {
    const now = new Date(2026, 11, 14, 20, 15)
    const answer = { name: 'Lan', phone: '0912 345 678', network: 'zalo', date: '', time: '' }
    const fetchAnswer = () =>
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(answer) } }] }), {
          status: 200,
        }),
      )
    const run = (text: string, images: Array<{ mediaType: 'image/jpeg'; data: string }>) =>
      extractBooking({ images, text, ai: 'deepseek', apiKey: 'sk', now, timeZone: 'Asia/Ho_Chi_Minh' }, fetchAnswer())

    expect((await run('mai 3h em qua nha', [])).phone).toBe('')
    expect((await run('mai 3h, sđt 0912345678', [])).phone).toBe('0912 345 678')
    expect((await run('mai 3h em qua nha', [{ mediaType: 'image/jpeg', data: 'AAA' }])).phone).toBe('0912 345 678')
  })

  it('AD-T18: the holiday list goes in the first request for pasted text, and in a second request only for a holiday day read from a screenshot', async () => {
    const now = new Date(2027, 0, 20, 9, 30)
    const img = { mediaType: 'image/jpeg' as const, data: 'AAA' }
    const answer = (obj: Record<string, unknown>) =>
      new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(obj) } }] }), {
        status: 200,
      })
    const userText = (fetchMock: ReturnType<typeof vi.fn<typeof fetch>>, call: number) => {
      const body = JSON.parse(fetchMock.mock.calls[call][1]?.body as string)
      const parts = body.messages[1].content as Array<{ type: string; text?: string }>
      return parts.find((p) => p.type === 'text')?.text ?? ''
    }
    const run = (fetchMock: ReturnType<typeof vi.fn<typeof fetch>>, text: string, images: (typeof img)[]) =>
      extractBooking({ images, text, ai: 'deepseek', apiKey: 'sk', now, timeZone: 'Asia/Ho_Chi_Minh' }, fetchMock)

    // Pasted text names a holiday: one request, list included.
    const pasted = vi.fn<typeof fetch>().mockResolvedValueOnce(answer({ dateText: '28 Tết', date: '2027-02-04' }))
    expect((await run(pasted, '28 Tết em qua nha', [])).date).toBe('2027-02-04')
    expect(pasted).toHaveBeenCalledTimes(1)
    expect(userText(pasted, 0)).toContain('28 Tết (28 tháng Chạp): 2027-02-04 (Thursday)')

    // Screenshot: the first answer's day is "28 Tết", so ask again with the list and use that answer.
    const shot = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(answer({ dateText: '28 Tết', date: '2027-02-03' }))
      .mockResolvedValueOnce(answer({ dateText: '28 Tết', date: '2027-02-04', time: '10:00' }))
    expect(await run(shot, '', [img])).toMatchObject({ date: '2027-02-04', time: '10:00' })
    expect(shot).toHaveBeenCalledTimes(2)
    expect(userText(shot, 0)).not.toContain('Vietnamese holidays')
    expect(userText(shot, 1)).toContain('Vietnamese holidays (next dates):')

    // A deadline ("trước Tết") gives no date, so no second request.
    const deadline = vi.fn<typeof fetch>().mockResolvedValueOnce(answer({ dateText: 'trước Tết', date: '2027-02-05' }))
    expect((await run(deadline, '', [img])).date).toBe('')
    expect(deadline).toHaveBeenCalledTimes(1)

    // No holiday: one request, no list.
    const plain = vi.fn<typeof fetch>().mockResolvedValueOnce(answer({ dateText: 'thứ 6 tuần sau', date: '2027-01-22' }))
    expect((await run(plain, '', [img])).date).toBe('2027-01-29')
    expect(plain).toHaveBeenCalledTimes(1)

    // The second request fails: keep the first answer.
    const flaky = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(answer({ dateText: 'mùng 2 Tết', date: '2027-02-07' }))
      .mockResolvedValueOnce(new Response('busy', { status: 503 }))
    expect((await run(flaky, '', [img])).date).toBe('2027-02-07')
    expect(flaky).toHaveBeenCalledTimes(2)
  })

  it('NW-T6: extractBooking returns the app from the screen layout, not the AI guess', async () => {
    const now = new Date(2026, 11, 14, 14, 55)
    const reply = {
      name: 'Bông Sữa', network: 'instagram', handle: 'bong.sua_', date: '', time: '',
      screen: { title: 'bong.sua_', subtitle: 'Bông Sữa', headerButtons: ['menu'], inputText: 'Message...', leftOfInput: 'plus', followButton: false },
    }
    const fakeFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(reply) } }] }), { status: 200 }),
    )
    const draft = await extractBooking(
      { images: [{ mediaType: 'image/jpeg', data: 'AAA' }], text: '', ai: 'deepseek', apiKey: 'sk', now, timeZone: 'Asia/Ho_Chi_Minh' },
      fakeFetch,
    )
    expect(draft.network).toBe('threads')
    expect(draft.handle).toBe('bong.sua_')
  })

  it('NW-T7: a blank reply is retried once and the retry answer is used', async () => {
    const ok = { name: 'Lan', network: 'zalo', date: '2026-12-20', time: '' }
    const fakeFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: '   ' } }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(ok) } }] }), { status: 200 }))
    const draft = await extractBooking({ images: [], text: 'Lan 20/12', ai: 'deepseek', apiKey: 'sk' }, fakeFetch)
    expect(fakeFetch).toHaveBeenCalledTimes(2)
    expect(draft).toMatchObject({ name: 'Lan', network: 'zalo', date: '2026-12-20' })
  })

  it('FX-T1: an evening hour agreed later keeps "tối" from the earlier message', async () => {
    const now = new Date(2026, 11, 14, 15, 35)
    const reply = {
      name: 'Sushi', network: 'zalo', phone: '0901234567', handle: '0901234567',
      dateText: 'thứ 4 tuần sau', sentText: '15:20 Hôm nay', timeText: '7h', dayPart: 'tối', time: '07:00',
      services: ['lashLift'],
    }
    const fakeFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(reply) } }] }), { status: 200 }),
    )
    const draft = await extractBooking(
      { images: [{ mediaType: 'image/jpeg', data: 'AAA' }], text: '', ai: 'deepseek', apiKey: 'sk', now, timeZone: 'Asia/Ho_Chi_Minh' },
      fakeFetch,
    )
    expect(draft).toMatchObject({ date: '2026-12-23', time: '19:00', phone: '0901234567', network: 'zalo' })
  })

  it('GM-T20: another day offered in the same week keeps that week', async () => {
    const now = new Date(2026, 11, 14, 21, 5)
    const reply = { name: 'Khánh Linh', dateText: 'thứ 7', dateWeek: 'tuần sau', date: '2026-12-19', timeText: '3h chiều' }
    const fakeFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(reply) } }] }), { status: 200 }),
    )
    const draft = await extractBooking(
      { images: [{ mediaType: 'image/jpeg', data: 'AAA' }], text: '', ai: 'deepseek', apiKey: 'sk', now, timeZone: 'Asia/Ho_Chi_Minh' },
      fakeFetch,
    )
    expect(draft).toMatchObject({ date: '2026-12-26', time: '15:00' })
  })

  it('FX-T2: an empty name is taken from the chat header', () => {
    const now = new Date(2026, 11, 14, 15, 35)
    const base = {
      name: '', phone: '', network: 'zalo' as const, handle: '', date: '', time: '',
      services: [], otherService: '', note: '',
    }
    const facts = (title: string, subtitle = ''): ScreenFacts => ({
      title, subtitle, headerButtons: [], inputText: '', leftOfInput: 'none', followButton: false,
    })
    const finish = (name: string, screen: ScreenFacts | null, network = 'zalo' as const) =>
      finishDraft(
        { draft: { ...base, name, network }, dateText: '', dateWeek: '', timeText: '', dayPart: '', sentText: '', sentDate: '', screen },
        { now, text: '', hasImages: true },
      ).name
    // Zalo / Messenger / Instagram / TikTok: the header title is the client's name.
    expect(finish('', { ...facts('Sushi'), inputText: 'Tin nhắn' })).toBe('Sushi')
    expect(finish('', { ...facts('Bông Sữa', 'bong.sua_'), leftOfInput: 'camera' })).toBe('Bông Sữa')
    // Threads: the username is on top and the name under it.
    expect(finish('', { ...facts('bong.sua_', 'Bông Sữa'), leftOfInput: 'plus', inputText: 'Message...' })).toBe('Bông Sữa')
    // Threads: a username given as the name, even misread with a space, becomes the name under it.
    const threads = { ...facts('thaovy.nails', 'Thảo Vy'), leftOfInput: 'plus' as const, inputText: 'Message...' }
    expect(finish('thaovy.nails', threads)).toBe('Thảo Vy')
    expect(finish('thao vy.nails', threads)).toBe('Thảo Vy')
    expect(finish('Vy', threads)).toBe('Vy')
    // The AI's own name stays; no header, or only a username, gives no name.
    expect(finish('Hoa', facts('Sushi'))).toBe('Hoa')
    expect(finish('', null)).toBe('')
    expect(finish('', facts('bong.sua_'))).toBe('')
  })
})
