import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { exportBackup } from '../db/backup'
import { createBooking, listBookings } from '../db/bookings'
import { db } from '../db/db'
import { getSettings } from '../settings'
import { Settings } from './Settings'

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
})
