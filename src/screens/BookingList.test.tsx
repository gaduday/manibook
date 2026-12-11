import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBooking } from '../db/bookings'
import { db } from '../db/db'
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
      network: 'instagram',
      handle: '@dao',
      date: '2026-12-11',
      time: '16:00',
      note: 'Gel',
    })
    await createBooking({
      name: 'Mai',
      network: 'facebook',
      handle: '',
      date: '2026-12-13',
      time: '09:30',
      note: '',
    })
    await createBooking({
      name: 'Lan',
      network: 'zalo',
      handle: '',
      date: '2026-12-10',
      time: '10:00',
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
    expect(await screen.findByText('No upcoming bookings')).toBeInTheDocument()
  })

  it('CR1-F3: updates today after midnight on visibilitychange', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 11, 23, 0))

    const user = userEvent.setup()

    await createBooking({
      name: 'Lan',
      network: 'instagram',
      handle: '@lan',
      date: '2026-12-11',
      time: '16:00',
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
})
