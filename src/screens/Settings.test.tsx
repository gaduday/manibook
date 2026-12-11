import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { exportBackup } from '../db/backup'
import { createBooking, listBookings } from '../db/bookings'
import { db } from '../db/db'
import { getLastBackupAt, getSettings } from '../settings'
import { Settings } from './Settings'

const origCanShare = Object.getOwnPropertyDescriptor(navigator, 'canShare')
const origShare = Object.getOwnPropertyDescriptor(navigator, 'share')

afterEach(() => {
  if (origCanShare) {
    Object.defineProperty(navigator, 'canShare', origCanShare)
  } else {
    delete (navigator as Partial<Navigator>).canShare
  }
  if (origShare) {
    Object.defineProperty(navigator, 'share', origShare)
  } else {
    delete (navigator as Partial<Navigator>).share
  }
})

describe('Settings', () => {
  it('T41: saves API key and model, restores valid backup with confirmation, and rejects bad files', async () => {
    const user = userEvent.setup()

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
      handle: '',
      date: '2026-12-15',
      time: '10:00',
      note: '',
    })
    const backupJson = await exportBackup()
    await db.bookings.clear()

    render(<Settings />)

    expect(screen.getByText('No backup yet')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Claude API key'), 'sk-ant-test-key')
    await user.click(screen.getByRole('button', { name: 'Save key' }))
    expect(getSettings().apiKey).toBe('sk-ant-test-key')
    expect(screen.getByText('Saved')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: /Claude Haiku 5\.5/ }))
    expect(getSettings().model).toBe('claude-haiku-5-5')

    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const restoreInput = screen.getByLabelText('Restore from backup')
    const validFile = new File([backupJson], 'manibook-backup.json', {
      type: 'application/json',
    })
    await user.upload(restoreInput, validFile)

    expect(
      await screen.findByText('Added 2, updated 0, skipped 0'),
    ).toBeInTheDocument()
    expect(confirmSpy).toHaveBeenCalledWith(
      'Restore 2 bookings from this backup? Bookings with the same ID will be replaced.',
    )
    await waitFor(async () => {
      expect(await listBookings()).toHaveLength(2)
    })

    const badFile = new File(['not json'], 'bad.json', {
      type: 'application/json',
    })
    await user.upload(restoreInput, badFile)
    expect(
      await screen.findByText('This file is not a Manibook backup.'),
    ).toBeInTheDocument()
  })

  it('CR1-F6: shows alert without Saved or model change when localStorage write fails', async () => {
    const user = userEvent.setup()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })

    render(<Settings />)

    await user.type(screen.getByLabelText('Claude API key'), 'sk-ant-fail')
    await user.click(screen.getByRole('button', { name: 'Save key' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not save. Check that this phone has free storage.',
    )
    expect(screen.queryByText('Saved')).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: /Claude Haiku 5\.5/ }))
    expect(
      screen.getByRole('radio', { name: /Claude Opus 5\.5/ }),
    ).toBeChecked()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not save. Check that this phone has free storage.',
    )
  })

  it('CR1-O4: does not record last backup on cancelled share, records it on download', async () => {
    const user = userEvent.setup()
    const shareMock = vi
      .fn()
      .mockRejectedValue(new DOMException('cancelled', 'AbortError'))

    Object.defineProperty(navigator, 'canShare', {
      value: () => true,
      configurable: true,
      writable: true,
    })
    Object.defineProperty(navigator, 'share', {
      value: shareMock,
      configurable: true,
      writable: true,
    })

    const { unmount } = render(<Settings />)

    await user.click(screen.getByRole('button', { name: 'Download backup' }))
    await waitFor(() => {
      expect(shareMock).toHaveBeenCalledTimes(1)
    })
    expect(screen.getByText('No backup yet')).toBeInTheDocument()
    expect(getLastBackupAt()).toBeNull()

    unmount()

    Object.defineProperty(navigator, 'canShare', {
      value: undefined,
      configurable: true,
      writable: true,
    })
    Object.defineProperty(navigator, 'share', {
      value: undefined,
      configurable: true,
      writable: true,
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    render(<Settings />)
    await user.click(screen.getByRole('button', { name: 'Download backup' }))
    expect(await screen.findByText(/^Last backup:/)).toBeInTheDocument()
    expect(getLastBackupAt()).not.toBeNull()
  })
})
