import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBooking } from '../db/bookings'
import { db } from '../db/db'
import { saveLanguage } from '../settings'
import { BookingList } from './BookingList'

afterEach(() => {
  vi.useRealTimers()
})

describe('BookingList', () => {
  it('T40: displays grouped upcoming/past bookings, filters via Search, and shows empty state', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 11, 14, 0))

    const user = userEvent.setup()

    await createBooking({
      name: 'Nguyễn Thị Đào',
      phone: '',
      network: 'instagram',
      handle: '@dao',
      date: '2026-12-11',
      time: '16:00',
      services: [],
      otherService: '',
      note: 'Gel',
    })
    await createBooking({
      name: 'Mai',
      phone: '',
      network: 'facebook',
      handle: '',
      date: '2026-12-13',
      time: '09:30',
      services: [],
      otherService: '',
      note: '',
    })
    await createBooking({
      name: 'Lan',
      phone: '',
      network: 'zalo',
      handle: '',
      date: '2026-12-10',
      time: '10:00',
      services: [],
      otherService: '',
      note: '',
    })

    const { unmount } = render(<BookingList />)

    const todayHeading = await screen.findByText('Today')
    const sundayHeading = screen.getByText('Sun, Dec 13')
    expect(
      todayHeading.compareDocumentPosition(sundayHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    const daoRow = screen.getByText('Nguyễn Thị Đào')
    const maiRow = screen.getByText('Mai')
    expect(
      daoRow.compareDocumentPosition(maiRow) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.queryByText('Lan')).not.toBeInTheDocument()

    // Past tab shows Yesterday and Lan
    await user.click(screen.getByRole('tab', { name: 'Past' }))
    expect(screen.getByText('Yesterday')).toBeInTheDocument()
    expect(screen.getByText('Lan')).toBeInTheDocument()
    expect(screen.queryByText('Mai')).not.toBeInTheDocument()

    // Search in Upcoming leaves only Đào
    await user.click(screen.getByRole('tab', { name: 'Upcoming' }))
    await user.type(screen.getByLabelText('Search'), 'dao')
    expect(screen.getByText('Nguyễn Thị Đào')).toBeInTheDocument()
    expect(screen.queryByText('Mai')).not.toBeInTheDocument()

    unmount()

    // Empty DB shows empty state
    await db.bookings.clear()
    render(<BookingList />)
    expect(await screen.findByText('No bookings yet')).toBeInTheDocument()
  })

  it('CR1-F3: updates today after midnight on visibilitychange', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 11, 23, 0))

    const user = userEvent.setup()

    await createBooking({
      name: 'Lan',
      phone: '',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-11',
      time: '16:00',
      services: [],
      otherService: '',
      note: 'Gel',
    })

    render(<BookingList />)

    expect(await screen.findByText('Today')).toBeInTheDocument()
    expect(screen.getByText('Lan')).toBeInTheDocument()

    vi.setSystemTime(new Date(2026, 11, 12, 8, 0))
    fireEvent(document, new Event('visibilitychange'))

    expect(screen.getByText('No upcoming bookings')).toBeInTheDocument()
    expect(screen.queryByText('Lan')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Past' }))
    expect(screen.getByText('Yesterday')).toBeInTheDocument()
    expect(screen.getByText('Lan')).toBeInTheDocument()
  })

  it('DS-T15: renders Vietnamese labels, day heading, 24-hour time, and network label when language is vi', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 11, 10, 0))
    localStorage.setItem('manibook.language', 'vi')

    await createBooking({
      name: 'Lan',
      phone: '',
      network: 'sms',
      handle: '0901234567',
      date: '2026-12-11',
      time: '14:30',
      services: [],
      otherService: '',
      note: 'Gel',
    })

    render(<BookingList />)

    expect(
      await screen.findByRole('heading', { name: 'Hôm nay' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Sắp tới' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Đã qua' })).toBeInTheDocument()
    expect(screen.getByText('14:30')).toBeInTheDocument()
    expect(screen.getByText(/^Tin nhắn SMS/)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Lịch hẹn mới' }),
    ).toBeInTheDocument()
  })

  it('DS-T21: distinguishes first-run empty state, empty search results, and empty Past tab', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 11, 10, 0))

    const user = userEvent.setup()

    const { unmount } = render(<BookingList />)

    expect(await screen.findByText('No bookings yet')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Tap New booking, then add a chat screenshot. The AI fills in the details for you.',
      ),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Past' }))
    expect(screen.getByText('No bookings yet')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Tap New booking, then add a chat screenshot. The AI fills in the details for you.',
      ),
    ).toBeInTheDocument()

    unmount()

    await createBooking({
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

    render(<BookingList />)
    expect(await screen.findByText('Lan')).toBeInTheDocument()

    const searchInput = screen.getByLabelText('Search')
    await user.type(searchInput, 'zzz')
    expect(
      screen.getByText('No bookings match your search'),
    ).toBeInTheDocument()

    await user.clear(searchInput)
    await user.click(screen.getByRole('tab', { name: 'Past' }))
    expect(screen.getByText('No past bookings')).toBeInTheDocument()
  })

  it('BE-T18: shows Béa heading, service summary joined with note line, note-only line, and phone fallback in row meta', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 11, 10, 0))
    saveLanguage('vi')

    await createBooking({
      name: 'Lan',
      phone: '',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-11',
      time: '11:00',
      services: ['natural', 'pedicure'],
      otherService: '',
      note: 'gel đỏ\nline 2',
    })
    await createBooking({
      name: 'Mai',
      phone: '',
      network: 'facebook',
      handle: 'mai.fb',
      date: '2026-12-11',
      time: '13:00',
      services: [],
      otherService: '',
      note: 'chỉ sơn gel',
    })
    await createBooking({
      name: 'Hoa',
      phone: '0912 345 678',
      network: 'zalo',
      handle: '',
      date: '2026-12-11',
      time: '15:00',
      services: [],
      otherService: '',
      note: '',
    })

    render(<BookingList />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Béa' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Tay thật + Chân · gel đỏ')).toBeInTheDocument()
    expect(screen.queryByText(/line 2/)).not.toBeInTheDocument()
    expect(screen.getByText('chỉ sơn gel')).toBeInTheDocument()
    expect(screen.getByText('Zalo · 0912 345 678')).toBeInTheDocument()
  })

  it('BE-T23: renders full services summary and note text in the booking row details element for multi-service bookings in en', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 11, 10, 0))
    saveLanguage('en')

    await createBooking({
      name: 'Lan',
      phone: '',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-11',
      time: '11:00',
      services: ['natural', 'extensions', 'pedicure'],
      otherService: '',
      note: 'gel đỏ',
    })

    render(<BookingList />)

    const details = await screen.findByText(
      'Natural nails + Nail extensions + Pedicure · gel đỏ',
    )
    expect(details).toBeInTheDocument()
    expect(details).toHaveClass('booking-note')
  })
})
