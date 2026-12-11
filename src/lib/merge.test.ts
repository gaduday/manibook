import { describe, expect, it } from 'vitest'
import { mergeDraft } from './merge'
import type { BookingInput } from './types'

describe('mergeDraft', () => {
  it('T13: replaces non-empty fields and non-other network while keeping existing values otherwise', () => {
    const form: BookingInput = {
      name: 'Lan',
      network: 'instagram',
      handle: '',
      date: '',
      time: '',
      note: 'regular',
    }

    const partialDraft: BookingInput = {
      name: '',
      network: 'other',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      note: ' ',
    }

    expect(mergeDraft(form, partialDraft)).toEqual({
      name: 'Lan',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      note: 'regular',
    })

    const overridingDraft: BookingInput = {
      name: 'Mai',
      network: 'facebook',
      handle: '@mai',
      date: '2026-12-15',
      time: '10:00',
      note: 'Gel',
    }

    expect(mergeDraft(form, overridingDraft)).toEqual({
      name: 'Mai',
      network: 'facebook',
      handle: '@mai',
      date: '2026-12-15',
      time: '10:00',
      note: 'Gel',
    })
  })
})
