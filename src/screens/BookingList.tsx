import { useEffect, useState } from 'react'
import { listBookings } from '../db/bookings'
import {
  formatDayLabel,
  formatTime,
  splitStart,
  toLocalDateString,
} from '../lib/datetime'
import { groupBookings } from '../lib/group'
import { networkLabel } from '../lib/networks'
import { matchesQuery } from '../lib/search'
import type { Booking } from '../lib/types'

export function BookingList() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loaded, setLoaded] = useState(false)
  const [view, setView] = useState<'upcoming' | 'past'>('upcoming')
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

  const filtered = bookings.filter((b) => matchesQuery(b, query))
  const groups = groupBookings(filtered, today, view)

  return (
    <div className="page page-list">
      <header className="top-bar">
        <h1 className="app-title">Manibook</h1>
        <a href="#/settings" className="nav-link">
          Settings
        </a>
      </header>

      <main className="content">
        <div role="tablist" className="segmented" aria-label="Booking view">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'upcoming'}
            className={view === 'upcoming' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => setView('upcoming')}
          >
            Upcoming
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'past'}
            className={view === 'past' ? 'seg-btn active' : 'seg-btn'}
            onClick={() => setView('past')}
          >
            Past
          </button>
        </div>

        <div className="search-wrap">
          <input
            type="search"
            aria-label="Search"
            placeholder="Search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="search-input"
          />
        </div>

        {loaded && groups.length === 0 && (
          <p className="empty-state">
            {view === 'upcoming' ? 'No upcoming bookings' : 'No past bookings'}
          </p>
        )}

        {groups.map((group) => (
          <section key={group.date} className="day-group">
            <h2 className="day-heading">{formatDayLabel(group.date, today)}</h2>
            <ul className="booking-list card">
              {group.bookings.map((booking) => {
                const { time } = splitStart(booking.start)
                const meta = booking.handle
                  ? `${networkLabel(booking.network)} · ${booking.handle}`
                  : networkLabel(booking.network)
                const firstNoteLine = booking.note.split(/\r?\n/)[0]?.trim()

                return (
                  <li key={booking.id} className="booking-list-item">
                    <a
                      href={`#/booking/${encodeURIComponent(booking.id)}`}
                      className="booking-row"
                    >
                      <span className="booking-time">{formatTime(time)}</span>
                      <span className="booking-main">
                        <span className="booking-name">{booking.name}</span>
                        <span className="booking-meta">{meta}</span>
                        {firstNoteLine && (
                          <span className="booking-note">{firstNoteLine}</span>
                        )}
                      </span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </main>

      <a href="#/new" className="fab">
        New booking
      </a>
    </div>
  )
}
