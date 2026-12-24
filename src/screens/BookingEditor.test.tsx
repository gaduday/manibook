import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ExtractResult } from '../ai/extract'
import { createBooking, getBooking, listBookings } from '../db/bookings'
import { db } from '../db/db'
import { saveApiKey, saveLanguage } from '../settings'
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
    saveApiKey('deepseek', 'k')
    window.location.hash = '#/new'

    const extract = vi.fn().mockResolvedValue({
      draft: {
        name: 'Lan',
        phone: '',
        network: 'instagram',
        handle: '@lan',
        date: '2026-12-14',
        time: '14:30',
        services: [],
        otherService: '',
        note: 'Gel',
      },
      backup: null,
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
      phone: '',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      services: [],
      otherService: '',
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
      phone: '',
      network: 'other',
      handle: '',
      date: '2026-12-15',
      time: '10:00',
      services: [],
      otherService: '',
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
    saveApiKey('deepseek', 'sk-1')
    window.location.hash = '#/new'

    const extract = vi
      .fn()
      .mockResolvedValueOnce({
        draft: {
          name: 'Lan',
          phone: '',
          network: 'instagram',
          handle: '@lan',
          date: '',
          time: '',
          services: [],
          otherService: '',
          note: '',
        },
        backup: null,
      })
      .mockResolvedValueOnce({
        draft: {
          name: '',
          phone: '',
          network: 'other',
          handle: '',
          date: '',
          time: '',
          services: [],
          otherService: '',
          note: '',
        },
        backup: null,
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
      phone: '',
      network: 'instagram',
      handle: '@lan.nails',
      date: '2026-12-14',
      time: '14:30',
      services: [],
      otherService: '',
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
      phone: '',
      network: 'phone',
      handle: '0901 234 567',
      date: '2026-12-15',
      time: '10:00',
      services: [],
      otherService: '',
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
      phone: '',
      network: 'instagram',
      handle: '',
      date: '2026-12-16',
      time: '11:00',
      services: [],
      otherService: '',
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
    saveApiKey('deepseek', 'sk-1')
    window.location.hash = '#/new'

    let resolveExtract!: (value: ExtractResult) => void
    const extract = vi.fn(
      () =>
        new Promise<ExtractResult>((resolve) => {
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
      draft: {
        name: 'Lan',
        phone: '',
        network: 'other',
        handle: '',
        date: '',
        time: '',
        services: [],
        otherService: '',
        note: '',
      },
      backup: null,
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

  it('GM-T15: says when the backup AI filled the form, and drops the note after a normal fill', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/new'
    const draft = {
      name: 'Lan', phone: '', network: 'other' as const, handle: '', date: '', time: '',
      services: [], otherService: '', note: '',
    }
    const extract = vi
      .fn()
      .mockResolvedValueOnce({ draft, backup: { failed: 'gemini', kind: 'no-balance', ai: 'deepseek' } })
      .mockResolvedValueOnce({ draft: { ...draft, name: 'Mai' }, backup: null })

    const scrolledTo: Element[] = []
    Element.prototype.scrollIntoView = function () {
      scrolledTo.push(this)
    }
    render(<BookingEditor extract={extract} />)
    await user.type(screen.getByLabelText('Paste chat text'), 'Lan')
    await user.click(screen.getByRole('button', { name: 'Fill form' }))

    const status = await screen.findByRole('status')
    expect(status).toHaveTextContent('Filled 1 field. Check it, then tap Save.')
    expect(status).toHaveTextContent("Gemini didn't work (no credit left). DeepSeek filled this in.")
    // The page scrolls to the message with the form, not past the message.
    expect(scrolledTo).toHaveLength(1)
    expect(scrolledTo[0]).toContainElement(status)
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')

    await user.click(screen.getByRole('button', { name: 'Fill form' }))
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Mai'))
    expect(screen.getByRole('status')).not.toHaveTextContent('DeepSeek')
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

  it('BE-T14: lets user pick and toggle service chips, enter otherService with focus, and saves phone and services in vi', async () => {
    const user = userEvent.setup()
    saveLanguage('vi')
    window.location.hash = '#/new'

    const { unmount } = render(<BookingEditor />)

    await user.type(screen.getByLabelText('Tên khách'), 'Lan')
    await user.type(screen.getByLabelText('Số điện thoại'), '0912 345 678')
    await user.type(screen.getByLabelText('Ngày'), '2026-12-14')
    await user.type(screen.getByLabelText('Giờ'), '14:30')

    const naturalBtn = screen.getByRole('button', { name: 'Tay thật' })
    const pedicureBtn = screen.getByRole('button', { name: 'Chân' })
    const otherBtn = screen.getByRole('button', { name: 'Khác' })

    await user.click(naturalBtn)
    await user.click(pedicureBtn)
    expect(naturalBtn).toHaveAttribute('aria-pressed', 'true')
    expect(pedicureBtn).toHaveAttribute('aria-pressed', 'true')

    await user.click(otherBtn)
    expect(otherBtn).toHaveAttribute('aria-pressed', 'true')
    const otherInput = screen.getByLabelText('Dịch vụ khác')
    expect(otherInput).toHaveFocus()
    await user.type(otherInput, 'Đắp gel')

    await user.type(screen.getByLabelText('Ghi chú'), 'Màu hồng')
    await user.click(screen.getByRole('button', { name: 'Lưu' }))

    await waitFor(() => {
      expect(window.location.hash).toBe('#/')
    })

    const saved = await listBookings()
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({
      phone: '0912 345 678',
      services: ['natural', 'pedicure', 'other'],
      otherService: 'Đắp gel',
      note: 'Màu hồng',
    })

    unmount()

    window.location.hash = `#/booking/${saved[0].id}`
    render(<BookingEditor id={saved[0].id} />)
    await screen.findByDisplayValue('Lan')

    const editPedicureBtn = screen.getByRole('button', { name: 'Chân' })
    const editOtherBtn = screen.getByRole('button', { name: 'Khác' })

    await user.click(editPedicureBtn)
    expect(editPedicureBtn).toHaveAttribute('aria-pressed', 'false')

    await user.click(editOtherBtn)
    expect(screen.queryByLabelText('Dịch vụ khác')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Lưu' }))
    await waitFor(() => {
      expect(window.location.hash).toBe('#/')
    })

    const updated = await getBooking(saved[0].id)
    expect(updated?.services).toEqual(['natural'])
    expect(updated?.otherService).toBe('')
  })

  it('BE-T15: focuses phone on invalid phone before Date and allows saving with empty phone', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/new'

    render(<BookingEditor />)

    await user.type(screen.getByLabelText('Name'), 'Lan')
    await user.type(screen.getByLabelText('Phone number'), '12ab')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByText('Check the phone number')).toBeInTheDocument()
    expect(screen.getByLabelText('Phone number')).toHaveFocus()
    expect(await listBookings()).toEqual([])

    await user.type(screen.getByLabelText('Date'), '2026-12-14')
    await user.type(screen.getByLabelText('Time'), '14:30')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByText('Check the phone number')).toBeInTheDocument()
    expect(screen.getByLabelText('Phone number')).toHaveFocus()
    expect(await listBookings()).toEqual([])

    await user.clear(screen.getByLabelText('Phone number'))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(window.location.hash).toBe('#/')
    })
    const saved = await listBookings()
    expect(saved).toHaveLength(1)
    expect(saved[0].phone).toBe('')
  })

  it('BE-T16: renders Message and Call quick action links from handle and phone combinations', async () => {
    // (a) instagram @lan + phone
    const igWithPhone = await createBooking({
      name: 'Lan',
      phone: '0912 345 678',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      services: [],
      otherService: '',
      note: '',
    })
    const { unmount: unmountA } = render(<BookingEditor id={igWithPhone.id} />)
    await screen.findByDisplayValue('Lan')
    expect(screen.getByRole('link', { name: 'Message' })).toHaveAttribute(
      'href',
      'https://instagram.com/lan',
    )
    expect(screen.getByRole('link', { name: 'Call' })).toHaveAttribute(
      'href',
      'tel:0912345678',
    )
    unmountA()

    // (b) zalo, empty handle, phone
    const zaloPhoneOnly = await createBooking({
      name: 'Mai',
      phone: '0912 345 678',
      network: 'zalo',
      handle: '',
      date: '2026-12-15',
      time: '10:00',
      services: [],
      otherService: '',
      note: '',
    })
    const { unmount: unmountB } = render(
      <BookingEditor id={zaloPhoneOnly.id} />,
    )
    await screen.findByDisplayValue('Mai')
    expect(screen.getByRole('link', { name: 'Message' })).toHaveAttribute(
      'href',
      'https://zalo.me/0912345678',
    )
    expect(screen.getByRole('link', { name: 'Call' })).toHaveAttribute(
      'href',
      'tel:0912345678',
    )
    unmountB()

    // (c) network phone, handle phone, empty phone field
    const callHandleOnly = await createBooking({
      name: 'Hoa',
      phone: '',
      network: 'phone',
      handle: '0912 345 678',
      date: '2026-12-16',
      time: '11:00',
      services: [],
      otherService: '',
      note: '',
    })
    const { unmount: unmountC } = render(
      <BookingEditor id={callHandleOnly.id} />,
    )
    await screen.findByDisplayValue('Hoa')
    expect(
      screen.queryByRole('link', { name: 'Message' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Call' })).toHaveAttribute(
      'href',
      'tel:0912345678',
    )
    unmountC()

    // (d) other network, empty handle and phone
    const noneBooking = await createBooking({
      name: 'Trang',
      phone: '',
      network: 'other',
      handle: '',
      date: '2026-12-17',
      time: '12:00',
      services: [],
      otherService: '',
      note: '',
    })
    render(<BookingEditor id={noneBooking.id} />)
    await screen.findByDisplayValue('Trang')
    expect(
      screen.queryByRole('link', { name: 'Message' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Call' })).not.toBeInTheDocument()
  })

  it('BE-T17: fills phone, services, and otherService from AI draft without focusing otherService and marks data-ai-filled', async () => {
    const user = userEvent.setup()
    saveLanguage('vi')
    saveApiKey('deepseek', 'sk-1')
    window.location.hash = '#/new'

    const extract = vi.fn().mockResolvedValue({
      draft: {
        name: '',
        phone: '0912 345 678',
        network: 'other',
        handle: '',
        date: '',
        time: '',
        services: ['lashLift', 'other'],
        otherService: 'Tẩy mi',
        note: '',
      },
      backup: null,
    })

    render(<BookingEditor extract={extract} />)

    await user.type(
      screen.getByLabelText('Dán đoạn chat'),
      'Uốn mi với tẩy mi, SĐT 0912 345 678',
    )
    await user.click(screen.getByRole('button', { name: 'Điền thông tin' }))

    await waitFor(() => {
      expect(screen.getByLabelText('Số điện thoại')).toHaveValue('0912 345 678')
    })

    expect(screen.getByRole('button', { name: 'Uốn mi' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('button', { name: 'Khác' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    const otherInput = screen.getByLabelText('Dịch vụ khác')
    expect(otherInput).toHaveValue('Tẩy mi')
    expect(otherInput).not.toHaveFocus()

    expect(
      screen.getByLabelText('Số điện thoại').closest('.field'),
    ).toHaveAttribute('data-ai-filled', 'true')
    expect(screen.getByRole('group', { name: 'Dịch vụ' })).toHaveAttribute(
      'data-ai-filled',
      'true',
    )
    expect(otherInput.closest('.field')).toHaveAttribute(
      'data-ai-filled',
      'true',
    )
  })

  it('BE-T22: renders an icon-only Back button with accessible label on new and edit screens', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/new'

    const { unmount } = render(<BookingEditor />)
    const newBackBtn = screen.getByRole('button', { name: 'Back' })
    expect(newBackBtn.textContent?.trim()).toBe('')
    const newSvg = newBackBtn.querySelector('svg')
    expect(newSvg).not.toBeNull()
    expect(newSvg).toHaveAttribute('aria-hidden', 'true')
    await user.click(newBackBtn)
    expect(window.location.hash).toBe('#/')
    unmount()

    saveLanguage('vi')
    const booking = await createBooking({
      name: 'Lan',
      phone: '',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-14',
      time: '14:30',
      services: [],
      otherService: '',
      note: '',
    })
    window.location.hash = `#/booking/${booking.id}`

    render(<BookingEditor id={booking.id} />)
    await screen.findByDisplayValue('Lan')

    const editBackBtn = screen.getByRole('button', { name: 'Quay lại' })
    expect(editBackBtn.textContent?.trim()).toBe('')
    const editSvg = editBackBtn.querySelector('svg')
    expect(editSvg).not.toBeNull()
    expect(editSvg).toHaveAttribute('aria-hidden', 'true')
    await user.click(editBackBtn)
    expect(window.location.hash).toBe('#/')
  })
})
