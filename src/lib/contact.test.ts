import { describe, expect, it } from 'vitest'
import { contactLink, isValidPhone, phoneLink } from './contact'
import type { NetworkId } from './networks'

describe('contactLink', () => {
  it('DS-T9: builds safe message/call links for handles, URLs, and phone numbers, and rejects invalid inputs', () => {
    const cases: Array<
      [NetworkId, string, { href: string; kind: 'message' | 'call' } | null]
    > = [
      [
        'instagram',
        '@lan.nails',
        { href: 'https://instagram.com/lan.nails', kind: 'message' },
      ],
      [
        'threads',
        'mia.k',
        { href: 'https://www.threads.net/@mia.k', kind: 'message' },
      ],
      [
        'tiktok',
        '@nailsbyhoa',
        { href: 'https://www.tiktok.com/@nailsbyhoa', kind: 'message' },
      ],
      [
        'facebook',
        'thao.tran',
        { href: 'https://m.me/thao.tran', kind: 'message' },
      ],
      [
        'facebook',
        'facebook.com/thao.tran',
        { href: 'https://facebook.com/thao.tran', kind: 'message' },
      ],
      [
        'other',
        'https://example.com/x',
        { href: 'https://example.com/x', kind: 'message' },
      ],
      [
        'zalo',
        '0901 234 567',
        { href: 'https://zalo.me/0901234567', kind: 'message' },
      ],
      [
        'whatsapp',
        '+84 901 234 567',
        { href: 'https://wa.me/84901234567', kind: 'message' },
      ],
      ['sms', '0901234567', { href: 'sms:0901234567', kind: 'message' }],
      ['phone', '0901-234-567', { href: 'tel:0901234567', kind: 'call' }],
      ['other', '(090) 123 4567', { href: 'tel:0901234567', kind: 'call' }],
      ['instagram', '', null],
      ['instagram', '   ', null],
      ['other', 'javascript:alert(1)', null],
      ['other', 'data:text/html,x', null],
      ['instagram', 'bad name!', null],
      ['zalo', 'abc', null],
      ['phone', '1234', null],
    ]

    for (const [network, handle, expected] of cases) {
      expect(contactLink(network, handle)).toEqual(expected)
    }
  })

  it('BE-T3: validates phone numbers and builds tel: links', () => {
    expect(isValidPhone('0912 345 678')).toBe(true)
    expect(isValidPhone('+84 912 345 678')).toBe(true)
    expect(isValidPhone('(028) 3823-4567')).toBe(true)

    expect(isValidPhone('')).toBe(false)
    expect(isValidPhone('abc')).toBe(false)
    expect(isValidPhone('1234567')).toBe(false)
    expect(isValidPhone('0912345678x')).toBe(false)
    expect(isValidPhone('1234567890123456')).toBe(false)

    expect(phoneLink('0912 345 678')).toEqual({
      href: 'tel:0912345678',
      kind: 'call',
    })
    expect(phoneLink('+84 912 345 678')).toEqual({
      href: 'tel:+84912345678',
      kind: 'call',
    })
    expect(phoneLink('abc')).toBeNull()
  })
})
