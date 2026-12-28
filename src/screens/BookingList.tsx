import { useEffect, useState } from 'react'
import { ClientList } from '../components/ClientList'
import { listBookings } from '../db/bookings'
import { useLanguage, useT } from '../i18n/useT'
import { bookingDetails, bookingMeta } from '../lib/bookingText'
import {
  formatDayLabel,
  formatTime,
  splitStart,
  toLocalDateString,
} from '../lib/datetime'
import { groupBookings, groupClients } from '../lib/group'
import { getListView, type ListTab, updateListView } from '../lib/listView'
import { matchesQuery } from '../lib/search'
import type { Booking } from '../lib/types'

export function BookingList() {
  const t = useT()
  const lang = useLanguage()
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loaded, setLoaded] = useState(false)
  const [view, setView] = useState<ListTab>(() => getListView().tab)
  const [query, setQuery] = useState('')
  const [today, setToday] = useState(() => new Date())

  useEffect(() => {
    let cancelled = false
    listBookings()
      .then((rows) => {
        if (!cancelled) {
          setBookings(rows)
          setLoaded(true)
        }
      })
      .catch(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const refreshToday = () => {
      const next = new Date()
      setToday((prev) =>
        toLocalDateString(next) === toLocalDateString(prev) ? prev : next,
      )
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshToday()
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('focus', refreshToday)
    window.addEventListener('pageshow', refreshToday)
    const intervalId = window.setInterval(refreshToday, 60_000)

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('focus', refreshToday)
      window.removeEventListener('pageshow', refreshToday)
      window.clearInterval(intervalId)
    }
  }, [])

  const selectTab = (tab: ListTab) => {
    updateListView({ tab })
    setView(tab)
  }

  const isMatch = (b: Booking) => matchesQuery(b, query)
  const groups = view === 'clients' ? [] : groupBookings(bookings.filter(isMatch), today, view)
  // Group first, then search: a client that matches keeps all their bookings.
  const grouped = view === 'clients' ? groupClients(bookings, today) : { clients: [], noPhone: [] }
  const clients = grouped.clients.filter((c) => c.bookings.some(isMatch))
  const noPhone = grouped.noPhone.filter(isMatch)
  const isEmpty = groups.length + clients.length + noPhone.length === 0

  return (
    <div className="page page-list">
      <header className="top-bar">
        <h1 className="app-title">{t.appName}</h1>
        <a href="#/settings" className="nav-link">
          {t.settings}
        </a>
      </header>

      <main className="content">
        <div role="tablist" className="segmented segmented-3" aria-label={t.bookingView}>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'upcoming'}
            className={view === 'upcoming' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => selectTab('upcoming')}
          >
            {t.upcoming}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'past'}
            className={view === 'past' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => selectTab('past')}
          >
            {t.past}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'clients'}
            className={view === 'clients' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => selectTab('clients')}
          >
            {t.clients}
          </button>
        </div>

        <div className="search-wrap">
          <input
            type="search"
            aria-label={t.search}
            placeholder={t.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="search-input"
          />
        </div>

        {loaded && isEmpty && (
          bookings.length === 0 ? (
            <div className="empty-state empty-first-run">
              <p className="empty-title">{t.firstRunTitle}</p>
              <p className="empty-hint">{t.firstRunHint}</p>
            </div>
          ) : (
            <p className="empty-state">
              {query.trim() !== ''
                ? t.noMatch
                : view === 'upcoming'
                  ? t.noUpcoming
                  : t.noPast}
            </p>
          )
        )}

        {groups.map((group) => (
          <section key={group.date} className="day-group">
            <h2 className="day-heading">
              {formatDayLabel(group.date, today, lang)}
            </h2>
            <ul className="booking-list card">
              {group.bookings.map((booking) => {
                const { time } = splitStart(booking.start)
                const details = bookingDetails(booking, lang)

                return (
                  <li key={booking.id} className="booking-list-item">
                    <a
                      href={`#/booking/${encodeURIComponent(booking.id)}`}
                      className="booking-row"
                    >
                      <span className="booking-time">
                        {formatTime(time, lang)}
                      </span>
                      <span className="booking-main">
                        <span className="booking-name">{booking.name}</span>
                        <span className="booking-meta">
                          {bookingMeta(booking, lang)}
                        </span>
                        {details && (
                          <span className="booking-note">{details}</span>
                        )}
                      </span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}

        {!isEmpty && view === 'clients' && (
          <ClientList clients={clients} noPhone={noPhone} today={today} />
        )}
      </main>

      <a href="#/new" className="fab">
        <span aria-hidden="true">+</span>
        {t.newBooking}
      </a>
    </div>
  )
}
