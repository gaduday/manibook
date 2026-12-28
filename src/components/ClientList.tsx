import { useEffect, useRef, useState } from 'react'
import { useLanguage, useT } from '../i18n/useT'
import { bookingDetails, bookingMeta } from '../lib/bookingText'
import {
  formatDayLabel,
  formatTime,
  splitStart,
  toLocalDateString,
} from '../lib/datetime'
import type { ClientGroup } from '../lib/group'
import { getListView, updateListView } from '../lib/listView'
import type { Booking } from '../lib/types'

interface ClientListProps {
  clients: ClientGroup[]
  /** Bookings without a phone number, listed one by one. */
  noPhone: Booking[]
  today: Date
}

/** The Clients tab: one card per phone number. Tap a card to see all its bookings. */
export function ClientList({ clients, noPhone, today }: ClientListProps) {
  const t = useT()
  const lang = useLanguage()
  const [open, setOpen] = useState(() => getListView().openClients)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const { lastBookingId } = getListView()
    if (!lastBookingId) return
    updateListView({ lastBookingId: '' })
    rootRef.current
      ?.querySelector(`[data-booking-id="${CSS.escape(lastBookingId)}"]`)
      ?.scrollIntoView?.({ block: 'nearest' })
  }, [])

  const toggle = (key: string) => {
    const next = open.includes(key) ? open.filter((k) => k !== key) : [...open, key]
    updateListView({ openClients: next })
    setOpen(next)
  }

  const summary = ({ next, bookings }: ClientGroup) => {
    const { date, time } = splitStart((next ?? bookings[0]).start)
    const day = formatDayLabel(date, today, lang)
    return next ? t.nextVisit(`${day} · ${formatTime(time, lang)}`) : t.lastVisit(day)
  }

  const visitRow = (booking: Booking, clientName: string | null) => {
    const { date, time } = splitStart(booking.start)
    const details = bookingDetails(booking, lang)
    const isPast = date < toLocalDateString(today)
    // Inside a card the phone is already in the heading.
    const meta = bookingMeta(clientName === null ? booking : { ...booking, phone: '' }, lang)
    return (
      <li
        key={booking.id}
        className={isPast ? 'booking-list-item visit-past' : 'booking-list-item'}
      >
        <a
          href={`#/booking/${encodeURIComponent(booking.id)}`}
          className="booking-row"
          data-booking-id={booking.id}
          onClick={() => updateListView({ lastBookingId: booking.id })}
        >
          <span className="visit-when">
            <span>{formatDayLabel(date, today, lang)}</span>
            <span>{formatTime(time, lang)}</span>
          </span>
          <span className="booking-main">
            {booking.name !== clientName && (
              <span className="booking-name">{booking.name}</span>
            )}
            {(clientName === null || !details) && (
              <span className="booking-meta">{meta}</span>
            )}
            {details && <span className="booking-note">{details}</span>}
          </span>
        </a>
      </li>
    )
  }

  return (
    <div className="client-list" ref={rootRef}>
      {clients.map((client) => {
        const isOpen = open.includes(client.key)
        return (
          <section key={client.key} className="card client-card">
            <button
              type="button"
              className="client-toggle"
              aria-expanded={isOpen}
              onClick={() => toggle(client.key)}
            >
              <span className="booking-main">
                <span className="booking-name">{client.name}</span>
                <span className="booking-meta">
                  <strong className="client-phone">{client.phone}</strong>
                  {' · '}
                  {t.bookingCount(client.bookings.length)}
                </span>
                <span className="booking-meta">{summary(client)}</span>
              </span>
              <svg
                className="client-chevron"
                aria-hidden="true"
                focusable="false"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            {isOpen && (
              <ul className="booking-list client-visits" aria-label={client.name}>
                {client.bookings.map((b) => visitRow(b, client.name))}
              </ul>
            )}
          </section>
        )
      })}

      {noPhone.length > 0 && (
        <section className="day-group" aria-labelledby="no-phone-heading">
          <h2 id="no-phone-heading" className="day-heading">
            {t.noPhone}
          </h2>
          <ul className="booking-list card">{noPhone.map((b) => visitRow(b, null))}</ul>
        </section>
      )}
    </div>
  )
}
