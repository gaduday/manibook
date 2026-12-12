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

  it('DS-T19: marks AI-filled fields with data-ai-filled and reports filled count or empty draft status', async () => {
    const user = userEvent.setup()
    saveApiKey('sk-1')
    window.location.hash = '#/new'

    const extract = vi
      .fn()
      .mockResolvedValueOnce({
        name: 'Lan',
        network: 'instagram',
        handle: '@lan',
        date: '',
        time: '',
        note: '',
      })
      .mockResolvedValueOnce({
        name: '',
        network: 'other',
        handle: '',
        date: '',
        time: '',
        note: '',
      })

    render(<BookingEditor extract={extract} />)

    await user.type(screen.getByLabelText('Paste chat text'), 'Lan on IG @lan')
    await user.click(screen.getByRole('button', { name: 'Fill form' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Filled 3 fields. Check them, then tap Save.',
    )

    expect(screen.getByLabelText('Name').closest('.field')).toHaveAttribute(
      'data-ai-filled',
      'true',
    )
    expect(screen.getByLabelText('Network').closest('.field')).toHaveAttribute(
      'data-ai-filled',
      'true',
    )
    expect(
      screen.getByLabelText('Username or link').closest('.field'),
    ).toHaveAttribute('data-ai-filled', 'true')
    expect(screen.getByLabelText('Date').closest('.field')).not.toHaveAttribute(
      'data-ai-filled',
    )
    expect(screen.getByLabelText('Time').closest('.field')).not.toHaveAttribute(
      'data-ai-filled',
    )
    expect(screen.getByLabelText('Note').closest('.field')).not.toHaveAttribute(
      'data-ai-filled',
    )

    await user.click(screen.getByRole('button', { name: 'Fill form' }))

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'The AI found nothing to fill. Fill the form by hand.',
      )
    })

    for (const label of [
      'Name',
      'Network',
      'Username or link',
      'Date',
      'Time',
      'Note',
    ]) {
      expect(screen.getByLabelText(label).closest('.field')).not.toHaveAttribute(
        'data-ai-filled',
      )
    }
  })

  it('DS-T20: shows Message or Call quick action link on edit screen when contactLink matches, and hides it when empty', async () => {
    const igBooking = await createBooking({
      name: 'Lan',
      network: 'instagram',
      handle: '@lan.nails',
      date: '2026-12-14',
      time: '14:30',
      note: '',
    })

    const { unmount } = render(<BookingEditor id={igBooking.id} />)
    await screen.findByDisplayValue('Lan')

    const messageLink = screen.getByRole('link', { name: 'Message' })
    expect(messageLink).toHaveAttribute(
      'href',
      'https://instagram.com/lan.nails',
    )
    expect(messageLink).toHaveAttribute('target', '_blank')
    expect(messageLink.getAttribute('rel')).toContain('noopener')
    unmount()

    const phoneBooking = await createBooking({
      name: 'Mai',
      network: 'phone',
      handle: '0901 234 567',
      date: '2026-12-15',
      time: '10:00',
      note: '',
    })

    const { unmount: unmount2 } = render(<BookingEditor id={phoneBooking.id} />)
    await screen.findByDisplayValue('Mai')

    const callLink = screen.getByRole('link', { name: 'Call' })
    expect(callLink).toHaveAttribute('href', 'tel:0901234567')
    expect(callLink).toHaveAttribute('target', '_blank')
    expect(callLink.getAttribute('rel')).toContain('noopener')
    unmount2()

    const emptyBooking = await createBooking({
      name: 'Hoa',
      network: 'instagram',
      handle: '',
      date: '2026-12-16',
      time: '11:00',
      note: '',
    })

    render(<BookingEditor id={emptyBooking.id} />)
    await screen.findByDisplayValue('Hoa')

    expect(
      screen.queryByRole('link', { name: 'Message' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Call' })).not.toBeInTheDocument()
  })

  it('DS-T23: merges AI draft against edits made while loading without losing typed fields', async () => {
    const user = userEvent.setup()
    saveApiKey('sk-1')
    window.location.hash = '#/new'

    let resolveExtract!: (value: {
      name: string
      network: 'other'
      handle: string
      date: string
      time: string
      note: string
    }) => void
    const extract = vi.fn(
      () =>
        new Promise<{
          name: string
          network: 'other'
          handle: string
          date: string
          time: string
          note: string
        }>((resolve) => {
          resolveExtract = resolve
        }),
    )

    render(<BookingEditor extract={extract} />)

    await user.type(screen.getByLabelText('Paste chat text'), 'Lan booking')
    await user.click(screen.getByRole('button', { name: 'Fill form' }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Reading…' })).toBeDisabled()
    })

    await user.type(screen.getByLabelText('Note'), 'Hẹn mai 2h')

    resolveExtract({
      name: 'Lan',
      network: 'other',
      handle: '',
      date: '',
      time: '',
      note: '',
    })

    await waitFor(() => {
      expect(screen.getByLabelText('Name')).toHaveValue('Lan')
    })
    expect(screen.getByLabelText('Note')).toHaveValue('Hẹn mai 2h')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Filled 1 field. Check it, then tap Save.',
    )
    expect(screen.getByLabelText('Name').closest('.field')).toHaveAttribute(
      'data-ai-filled',
      'true',
    )
    expect(screen.getByLabelText('Note').closest('.field')).not.toHaveAttribute(
      'data-ai-filled',
    )
  })

  it('DS-T25: focuses the first invalid field on Save validation failure', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/new'

    render(<BookingEditor />)

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByLabelText('Name')).toHaveFocus()
    expect(screen.getByText('Enter a name')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Name'), 'Lan')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByLabelText('Date')).toHaveFocus()
  })
})
