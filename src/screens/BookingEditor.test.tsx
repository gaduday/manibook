import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createBooking, getBooking, listBookings } from '../db/bookings'
import { db } from '../db/db'
import { saveApiKey } from '../settings'
import { BookingEditor } from './BookingEditor'

describe('BookingEditor', () => {
  it('T36: saves a new booking to the DB and navigates back to the list', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/new'

    render(<BookingEditor />)

    await user.type(screen.getByLabelText('Name'), 'Lan')
    await user.selectOptions(screen.getByLabelText('Network'), 'instagram')
    await user.type(screen.getByLabelText('Date'), '2026-12-14')
    await user.type(screen.getByLabelText('Time'), '14:30')
    await user.type(screen.getByLabelText('Note'), 'Gel French')

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(window.location.hash).toBe('#/')
    })

    const saved = await listBookings()
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({
      name: 'Lan',
      network: 'instagram',
      start: '2026-12-14T14:30',
      note: 'Gel French',
    })
  })

  it('T37: shows validation errors and does not save or navigate when required fields are missing', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/new'

    render(<BookingEditor />)

    await user.type(screen.getByLabelText('Date'), '2026-12-14')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByText('Enter a name')).toBeInTheDocument()
    expect(screen.getByText('Pick a time')).toBeInTheDocument()
    expect(await listBookings()).toEqual([])
    expect(window.location.hash).toBe('#/new')
  })

  it('T38: merges an AI draft into the form without saving until Save is clicked', async () => {
    const user = userEvent.setup()
    saveApiKey('k')
    window.location.hash = '#/new'

    const extract = vi.fn().mockResolvedValue({
      name: 'Lan',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      note: 'Gel',
    })

    render(<BookingEditor extract={extract} />)

    await user.type(screen.getByLabelText('Paste chat text'), 'Lan tomorrow 2:30pm')
    await user.click(screen.getByRole('button', { name: 'Fill form' }))

    await waitFor(() => {
      expect(screen.getByLabelText('Name')).toHaveValue('Lan')
    })
    expect(screen.getByLabelText('Network')).toHaveValue('instagram')
    expect(screen.getByLabelText('Username or link')).toHaveValue('@lan')
    expect(screen.getByLabelText('Date')).toHaveValue('2026-12-14')
    expect(screen.getByLabelText('Time')).toHaveValue('14:30')
    expect(screen.getByLabelText('Note')).toHaveValue('Gel')

    expect(await listBookings()).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(async () => {
      const all = await listBookings()
      expect(all).toHaveLength(1)
      expect(all[0]).toMatchObject({
        name: 'Lan',
        network: 'instagram',
        handle: '@lan',
        start: '2026-12-14T14:30',
        note: 'Gel',
      })
    })
  })

  it('T39: edits, confirms deletion, and handles unknown booking ids in edit mode', async () => {
    const user = userEvent.setup()
    const booking = await createBooking({
      name: 'Lan',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      note: 'Initial note',
    })

    window.location.hash = `#/booking/${booking.id}`
    const { unmount } = render(<BookingEditor id={booking.id} />)

    expect(await screen.findByDisplayValue('Lan')).toBeInTheDocument()
    expect(screen.getByLabelText('Network')).toHaveValue('instagram')
    expect(screen.getByLabelText('Username or link')).toHaveValue('@lan')
    expect(screen.getByLabelText('Date')).toHaveValue('2026-12-14')
    expect(screen.getByLabelText('Time')).toHaveValue('14:30')
    expect(screen.getByLabelText('Note')).toHaveValue('Initial note')

    const noteInput = screen.getByLabelText('Note')
    await user.clear(noteInput)
    await user.type(noteInput, 'Updated note')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(window.location.hash).toBe('#/')
    })
    expect((await getBooking(booking.id))?.note).toBe('Updated note')

    unmount()

    // Delete cancel keeps booking; delete confirm removes it and navigates
    window.location.hash = `#/booking/${booking.id}`
    const confirmSpy = vi.spyOn(window, 'confirm')
    const { unmount: unmount2 } = render(<BookingEditor id={booking.id} />)
    await screen.findByDisplayValue('Lan')

    confirmSpy.mockReturnValueOnce(false)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(confirmSpy).toHaveBeenCalledWith('Delete this booking?')
    expect(await getBooking(booking.id)).toBeDefined()
    expect(window.location.hash).toBe(`#/booking/${booking.id}`)

    confirmSpy.mockReturnValueOnce(true)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => {
      expect(window.location.hash).toBe('#/')
    })
    expect(await getBooking(booking.id)).toBeUndefined()

    unmount2()

    // Unknown id shows not found
    render(<BookingEditor id="missing-id" />)
    expect(await screen.findByText('Booking not found')).toBeInTheDocument()
  })

  it('CR1-O5: shows alert and preserves form and route when save or delete fails', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/new'
    const addSpy = vi
      .spyOn(db.bookings, 'add')
      .mockRejectedValue(new Error('QuotaExceededError'))

    const { unmount } = render(<BookingEditor />)

    await user.type(screen.getByLabelText('Name'), 'Lan')
    await user.type(screen.getByLabelText('Date'), '2026-12-14')
    await user.type(screen.getByLabelText('Time'), '14:30')
    await user.type(screen.getByLabelText('Note'), 'Gel')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save. Check that this phone has free storage.',
    )
    expect(window.location.hash).toBe('#/new')
    expect(screen.getByLabelText('Name')).toHaveValue('Lan')
    expect(screen.getByLabelText('Date')).toHaveValue('2026-12-14')
    expect(screen.getByLabelText('Time')).toHaveValue('14:30')
    expect(screen.getByLabelText('Note')).toHaveValue('Gel')

    addSpy.mockRestore()
    unmount()

    const existing = await createBooking({
      name: 'Mai',
      network: 'other',
      handle: '',
      date: '2026-12-15',
      time: '10:00',
      note: '',
    })
    window.location.hash = `#/booking/${existing.id}`
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.spyOn(db.bookings, 'delete').mockRejectedValue(new Error('DeleteFailed'))

    render(<BookingEditor id={existing.id} />)
    await screen.findByDisplayValue('Mai')
    await user.click(screen.getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not delete. Try again.',
    )
    expect(window.location.hash).toBe(`#/booking/${existing.id}`)
  })
  it('CR2-O8: a calendar export failure after saving does not report a save error or allow a duplicate', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/new'
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      throw new Error('createObjectURL failed')
    })

    render(<BookingEditor />)

    await user.type(screen.getByLabelText('Name'), 'Lan')
    await user.type(screen.getByLabelText('Date'), '2026-12-14')
    await user.type(screen.getByLabelText('Time'), '14:30')
    await user.click(screen.getByRole('button', { name: 'Save & add to Calendar' }))

    await waitFor(() => {
      expect(window.location.hash).toBe('#/')
    })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(await listBookings()).toHaveLength(1)
  })
})
