import { describe, expect, it } from 'vitest'
import { mergeDraft } from './merge'
import type { BookingInput } from './types'

describe('mergeDraft', () => {
  it('T13: replaces non-empty fields and non-other network while keeping existing values otherwise', () => {
    const form: BookingInput = {
      name: 'Lan',
      phone: '',
      network: 'instagram',
      handle: '',
      date: '',
      time: '',
      services: [],
      otherService: '',
      note: 'regular',
    }

    const partialDraft: BookingInput = {
      name: '',
      phone: '',
      network: 'other',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      services: [],
      otherService: '',
      note: ' ',
    }

    expect(mergeDraft(form, partialDraft)).toEqual({
      name: 'Lan',
      phone: '',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      services: [],
      otherService: '',
      note: 'regular',
    })

    const overridingDraft: BookingInput = {
      name: 'Mai',
      phone: '',
      network: 'facebook',
      handle: '@mai',
      date: '2026-12-15',
      time: '10:00',
      services: [],
      otherService: '',
      note: 'Gel',
    }

    expect(mergeDraft(form, overridingDraft)).toEqual({
      name: 'Mai',
      phone: '',
      network: 'facebook',
      handle: '@mai',
      date: '2026-12-15',
      time: '10:00',
      services: [],
      otherService: '',
      note: 'Gel',
    })
  })

  it('BE-T10: merges phone, services, otherService, and note with non-empty incoming winning', () => {
    const form: BookingInput = {
      name: 'Lan',
      phone: '0901 111 222',
      network: 'zalo',
      handle: '',
      date: '2026-12-14',
      time: '14:00',
      services: ['natural'],
      otherService: 'Sơn gel',
      note: 'keep note',
    }

    const snapshot = structuredClone(form)

    const emptyIncoming: BookingInput = {
      name: '',
      phone: '  ',
      network: 'other',
      handle: '',
      date: '',
      time: '',
      services: [],
      otherService: '',
      note: '',
    }

    expect(mergeDraft(form, emptyIncoming)).toEqual(snapshot)
    expect(form).toEqual(snapshot)

    const filledIncoming: BookingInput = {
      name: '',
      phone: '0912 345 678',
      network: 'other',
      handle: '',
      date: '',
      time: '',
      services: ['pedicure'],
      otherService: 'Đắp gel',
      note: 'new note',
    }

    expect(mergeDraft(form, filledIncoming)).toEqual({
      ...snapshot,
      phone: '0912 345 678',
      services: ['pedicure'],
      otherService: 'Đắp gel',
      note: 'new note',
    })
    expect(form).toEqual(snapshot)
  })
})
