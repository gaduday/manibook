import { describe, expect, it } from 'vitest'
import { saveApiKey } from '../settings'
import { BackupError, exportBackup, importBackup } from './backup'
import { createBooking, getBooking, listBookings } from './bookings'
import { db } from './db'

describe('backup', () => {
  it('T18: exports all bookings as JSON and never includes the API key', async () => {
    const now = new Date('2026-12-11T15:00:00.000Z')
    await createBooking(
      {
        name: 'Lan',
        network: 'instagram',
        handle: '@lan',
        date: '2026-12-14',
        time: '14:30',
        note: 'Gel',
      },
      now,
    )
    await createBooking(
      {
        name: 'Mai',
        network: 'zalo',
        handle: '',
        date: '2026-12-15',
        time: '10:00',
        note: '',
      },
      now,
    )
    saveApiKey('sk-ant-test-123')

    const json = await exportBackup(now)
    expect(json).not.toContain('sk-ant-test-123')

    const parsed = JSON.parse(json)
    expect(parsed).toEqual({
      app: 'manibook',
      version: 1,
      exportedAt: now.toISOString(),
      bookings: await listBookings(),
    })
  })

  it('T19: round-trips exported bookings into an empty database', async () => {
    await createBooking({
      name: 'Lan',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      note: 'Gel',
    })
    await createBooking({
      name: 'Mai',
      network: 'facebook',
      handle: 'mai',
      date: '2026-12-15',
      time: '09:00',
      note: 'Removal',
    })

    const original = await listBookings()
    const json = await exportBackup()
    await db.bookings.clear()

    const result = await importBackup(json)
    expect(result).toEqual({ added: 2, updated: 0, skipped: 0 })
    expect(await listBookings()).toEqual(original)
  })

  it('T20: upserts existing IDs (file wins) and adds new bookings', async () => {
    const existing = await createBooking({
      name: 'Old',
      network: 'instagram',
      handle: '@old',
      date: '2026-12-14',
      time: '14:30',
      note: '',
    })

    const payload = JSON.stringify({
      app: 'manibook',
      version: 1,
      exportedAt: '2026-12-11T12:00:00.000Z',
      bookings: [
        { ...existing, name: 'New' },
        {
          id: 'booking-b',
          name: 'B',
          network: 'zalo',
          handle: '',
          start: '2026-12-16T11:00',
          note: 'Pink',
          createdAt: '2026-12-11T12:00:00.000Z',
          updatedAt: '2026-12-11T12:00:00.000Z',
        },
      ],
    })

    const result = await importBackup(payload)
    expect(result).toEqual({ added: 1, updated: 1, skipped: 0 })
    expect((await getBooking(existing.id))?.name).toBe('New')
    expect(await listBookings()).toHaveLength(2)
  })

  it('T21: rejects invalid JSON or non-manibook payloads without modifying existing data', async () => {
    const existing = await createBooking({
      name: 'Keep Me',
      network: 'other',
      handle: '',
      date: '2026-12-14',
      time: '14:30',
      note: '',
    })

    const cases: Array<[string, 'not-json' | 'not-backup']> = [
      ['not json', 'not-json'],
      ['{"foo":1}', 'not-backup'],
      ['{"app":"manibook","version":1,"bookings":{}}', 'not-backup'],
      [
        JSON.stringify({
          app: 'other-app',
          version: 1,
          bookings: [{ ...existing, name: 'Hacked' }],
        }),
        'not-backup',
      ],
    ]

    for (const [input, expectedKind] of cases) {
      let caught: unknown
      try {
        await importBackup(input)
      } catch (err) {
        caught = err
      }
      expect(caught).toBeInstanceOf(BackupError)
      expect((caught as BackupError).kind).toBe(expectedKind)
    }

    expect(await listBookings()).toEqual([existing])
  })

  it('T22: skips malformed entries and sanitizes valid entries with unknown fields or values', async () => {
    const importNow = new Date('2026-12-11T18:00:00.000Z')
    const payload = JSON.stringify({
      app: 'manibook',
      version: 1,
      exportedAt: '2026-12-11T12:00:00.000Z',
      bookings: [
        {
          id: 'valid-1',
          name: 'Lan',
          network: 'instagram',
          handle: '@lan',
          start: '2026-12-14T14:30',
          note: 'Gel',
          createdAt: '2026-12-10T00:00:00.000Z',
          updatedAt: '2026-12-10T00:00:00.000Z',
        },
        null,
        {
          name: 'Missing Id',
          start: '2026-12-14T15:00',
        },
        {
          id: 'empty-name',
          name: '',
          start: '2026-12-14T15:00',
        },
        {
          id: 'num-name',
          name: 42,
          start: '2026-12-14T15:00',
        },
        {
          id: 'bad-start',
          name: 'Bad Date',
          start: '2026-13-01T10:00',
        },
        {
          id: 'num-start',
          name: 'Num Start',
          start: 5,
        },
        {
          id: 'myspace-entry',
          name: 'Mai',
          network: 'myspace',
          start: '2026-12-15T11:00',
          evil: 'injected',
          createdAt: 7,
        },
      ],
    })

    const result = await importBackup(payload, importNow)
    expect(result).toEqual({ added: 2, updated: 0, skipped: 6 })

    const sanitized = await getBooking('myspace-entry')
    expect(sanitized).toEqual({
      id: 'myspace-entry',
      name: 'Mai',
      network: 'other',
      handle: '',
      start: '2026-12-15T11:00',
      note: '',
      createdAt: importNow.toISOString(),
      updatedAt: importNow.toISOString(),
    })
    expect(sanitized).not.toHaveProperty('evil')
  })

  it('CR1-F1: skips untrusted backup ids and leaves existing booking untouched', async () => {
    const existing = {
      id: 'abc',
      name: 'Original Lan',
      network: 'instagram' as const,
      handle: '@lan',
      start: '2026-12-14T14:30',
      note: 'Keep',
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    }
    await db.bookings.put(existing)

    const badIds = [' abc', 'a\nb', '\uD800x', 'a/b', 'a'.repeat(65)]
    const payload = JSON.stringify({
      app: 'manibook',
      version: 1,
      exportedAt: '2026-12-11T12:00:00.000Z',
      bookings: badIds.map((id) => ({
        id,
        name: 'Overwritten',
        network: 'instagram',
        handle: '',
        start: '2026-12-15T10:00',
        note: '',
      })),
    })

    const result = await importBackup(payload)
    expect(result).toEqual({ added: 0, updated: 0, skipped: 5 })
    expect(await getBooking('abc')).toEqual(existing)
  })
})
