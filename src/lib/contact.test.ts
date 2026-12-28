import { describe, expect, it } from 'vitest'
import { clientPhone, contactLink, isValidPhone, phoneKey, phoneLink } from './contact'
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

  it('CG-T1: gives one key to the same number in every format', () => {
    for (const phone of [
      '0900 000 123',
      '0900.000.123',
      '(0900) 000-123',
      '+84 900 000 123',
      '+84 (0)900 000 123',
      '84900000123',
      '0084 900 000 123',
    ]) {
      expect(phoneKey(phone), phone).toBe('0900000123')
    }
    expect(phoneKey('+84 28 3800 0123')).toBe(phoneKey('028 3800 0123'))
    expect(phoneKey('+1 (415) 555-0123')).toBe(phoneKey('1 415 555 0123'))
  })

  it('CG-T2: keeps different numbers apart and gives no key to an invalid phone', () => {
    expect(phoneKey('0900 000 124')).not.toBe(phoneKey('0900 000 123'))
    expect(phoneKey('+1 415 555 0123')).not.toBe(phoneKey('+1 515 555 0123'))
    expect(phoneKey('084 000 0123')).toBe('0840000123')
    for (const phone of ['', '   ', 'abc', '1234567']) {
      expect(phoneKey(phone), phone).toBe('')
    }
  })

  it('CG-T4: uses a phone in the username box only for apps that use phone numbers', () => {
    for (const network of ['zalo', 'whatsapp', 'sms', 'phone'] as const) {
      expect(clientPhone({ phone: '', network, handle: '0900 000 123' }), network).toBe('0900 000 123')
    }
    for (const network of ['facebook', 'instagram', 'threads', 'tiktok', 'other'] as const) {
      expect(clientPhone({ phone: '', network, handle: '100000000000123' }), network).toBe('')
    }
    expect(clientPhone({ phone: '0900 000 456', network: 'zalo', handle: '0900 000 123' })).toBe('0900 000 456')
    expect(clientPhone({ phone: '', network: 'zalo', handle: 'lan' })).toBe('')
  })
})
