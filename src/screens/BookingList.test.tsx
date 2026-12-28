import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { createBooking } from '../db/bookings'
import { db } from '../db/db'
import { resetListView } from '../lib/listView'
import type { BookingInput } from '../lib/types'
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
    resetListView()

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

describe('BookingList: Clients tab', () => {
  const add = (extra: Partial<BookingInput>) =>
    createBooking({
      name: 'Lan',
      phone: '',
      network: 'zalo',
      handle: '',
      date: '2026-12-29',
      time: '14:30',
      services: [],
      otherService: '',
      note: '',
      ...extra,
    })

  /** Lan with three visits (one under the name Hoa), Mai with one past visit, Vy without a phone. */
  async function addClients() {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 28, 14, 0))
    await add({ phone: '0900 000 123', date: '2026-11-24', time: '10:00', name: 'Hoa' })
    await add({ phone: '+84 900 000 123', services: ['extensions'], note: 'Gel' })
    await add({ phone: '0900.000.123', date: '2027-01-05', time: '16:00', services: ['lashLift'] })
    await add({ phone: '0900 000 456', name: 'Mai', date: '2026-11-24', time: '09:00' })
    await add({ name: 'Vy', network: 'instagram', handle: '@vy.example', time: '09:00' })
  }

  const rowTexts = (list: HTMLElement) =>
    within(list)
      .getAllByRole('link')
      .map((link) => link.textContent)

  it('CG-T5: shows one card per phone with count and next or last visit, and opens on tap', async () => {
    await addClients()
    const user = userEvent.setup()
    render(<BookingList />)
    await screen.findByText('Vy')
    await user.click(screen.getByRole('tab', { name: 'Clients' }))

    const lan = screen.getByRole('button', { name: /^Lan/ })
    expect(lan).toHaveTextContent('0900.000.123 · 3 bookings')
    expect(within(lan).getByText('0900.000.123')).toHaveClass('client-phone')
    expect(lan).toHaveTextContent('Next: Tomorrow · 2:30 PM')
    const mai = screen.getByRole('button', { name: /^Mai/ })
    expect(mai).toHaveTextContent('0900 000 456 · 1 booking')
    expect(mai).not.toHaveTextContent('1 bookings')
    expect(mai).toHaveTextContent('Last: Tue, Nov 24')
    expect(screen.getAllByRole('button')).toEqual([lan, mai])

    // CG-T3: the booking without a phone is listed on its own.
    const noPhone = screen.getByRole('region', { name: 'No phone number' })
    expect(within(noPhone).getByText('Vy')).toBeInTheDocument()
    expect(within(noPhone).getByText('Instagram · @vy.example')).toBeInTheDocument()

    expect(lan).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Lash lift')).not.toBeInTheDocument()
    await user.click(lan)
    expect(lan).toHaveAttribute('aria-expanded', 'true')
    // CG-T7: only the visit under another name shows its name.
    expect(rowTexts(screen.getByRole('list', { name: 'Lan' }))).toEqual([
      'Tue, Jan 5, 20274:00 PMLash lift',
      'Tomorrow2:30 PMNail extensions · Gel',
      'Tue, Nov 2410:00 AMHoaZalo',
    ])
    await user.click(lan)
    expect(screen.queryByText('Lash lift')).not.toBeInTheDocument()
  })

  it('CG-T8: a search keeps a matching client with all their bookings, in every tab', async () => {
    await addClients()
    const user = userEvent.setup()
    render(<BookingList />)
    await screen.findByText('Vy')
    const search = screen.getByLabelText('Search')
    expect(search).toHaveAttribute('placeholder', 'Name, phone or username')

    await user.type(search, '+84900000123')
    expect(screen.getAllByText('Lan')).toHaveLength(2)
    expect(screen.queryByText('Vy')).not.toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Past' }))
    expect(screen.getByText('Hoa')).toBeInTheDocument()
    expect(screen.queryByText('Mai')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Clients' }))
    await user.clear(search)
    await user.type(search, 'hoa')
    expect(screen.getByRole('button')).toHaveTextContent('3 bookings')
    expect(screen.queryByText('No phone number')).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, '@vy')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByText('Vy')).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'zzz')
    expect(screen.getByText('No bookings match your search')).toBeInTheDocument()
  })

  it('CG-T9, CG-T10: going back returns to the open client, with a changed phone moved to its new group', async () => {
    await addClients()
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('Vy')
    await user.click(screen.getByRole('tab', { name: 'Clients' }))
    await user.click(screen.getByRole('button', { name: /^Lan/ }))
    await user.click(screen.getByRole('link', { name: /Lash lift/ }))

    await user.click(await screen.findByRole('button', { name: 'Back' }))
    expect(await screen.findByRole('tab', { name: 'Clients' })).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByRole('button', { name: /^Lan/ })).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByRole('link', { name: /Lash lift/ }))
    const phone = await screen.findByLabelText('Phone number')
    await user.clear(phone)
    await user.type(phone, '0900000456')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('button', { name: /0900000456 · 2 bookings/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /900 000 123 · 2 bookings/ })).toBeInTheDocument()
  })

  it('CG-T9: a card you closed stays closed, and Settings also returns to the same tab', async () => {
    await addClients()
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('Vy')
    await user.click(screen.getByRole('tab', { name: 'Clients' }))
    await user.click(screen.getByRole('button', { name: /^Mai/ }))
    await user.click(screen.getByRole('button', { name: /^Mai/ }))
    await user.click(screen.getByRole('link', { name: 'Settings' }))
    await user.click(await screen.findByRole('button', { name: 'Back' }))
    expect(await screen.findByRole('button', { name: /^Mai/ })).toHaveAttribute('aria-expanded', 'false')
  })

  it('CG-T17: saving a new booking opens Upcoming, where the booking is', async () => {
    await addClients()
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('Vy')
    await user.click(screen.getByRole('tab', { name: 'Past' }))
    await user.click(screen.getByRole('link', { name: 'New booking' }))
    await user.type(await screen.findByLabelText('Name'), 'Thu')
    await user.type(screen.getByLabelText('Date'), '2026-12-30')
    await user.type(screen.getByLabelText('Time'), '10:00')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Thu')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Upcoming' })).toHaveAttribute('aria-selected', 'true'),
    )
  })

  it('CG-T12: Vietnamese texts, and the first-run screen when there are no bookings', async () => {
    saveLanguage('vi')
    const user = userEvent.setup()
    const { unmount } = render(<BookingList />)
    await screen.findByText('Chưa có lịch hẹn nào')
    await user.click(screen.getByRole('tab', { name: 'Khách' }))
    expect(screen.getByText('Chưa có lịch hẹn nào')).toBeInTheDocument()
    expect(screen.queryByText('Chưa có số điện thoại')).not.toBeInTheDocument()
    unmount()

    await addClients()
    render(<BookingList />)
    const lan = await screen.findByRole('button', { name: /^Lan/ })
    expect(lan).toHaveTextContent('0900.000.123 · 3 lịch hẹn')
    expect(lan).toHaveTextContent('Sắp tới: Ngày mai · 14:30')
    expect(screen.getByRole('button', { name: /^Mai/ })).toHaveTextContent('Gần nhất: Thứ 3, 24 thg 11')
    expect(screen.getByText('Chưa có số điện thoại')).toBeInTheDocument()
    expect(screen.getByLabelText('Tìm kiếm')).toHaveAttribute('placeholder', 'Tên, SĐT hoặc tài khoản')
  })
})
