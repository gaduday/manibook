import { useEffect, useState } from 'react'
import { extractBooking } from '../ai/extract'
import { prepareImage } from '../ai/image'
import { AiImportPanel } from '../components/AiImportPanel'
import { BookingForm } from '../components/BookingForm'
import {
  type BookingValidationErrors,
  createBooking,
  deleteBooking,
  getBooking,
  updateBooking,
  validateBookingInput,
} from '../db/bookings'
import { splitStart } from '../lib/datetime'
import { downloadFile } from '../lib/files'
import { buildIcs, icsFileName } from '../lib/ics'
import { mergeDraft } from '../lib/merge'
import { navigate } from '../lib/router'
import type { Booking, BookingInput } from '../lib/types'

const EMPTY_FORM: BookingInput = {
  name: '',
  network: 'other',
  handle: '',
  date: '',
  time: '',
  note: '',
}

export interface BookingEditorProps {
  id?: string
  extract?: typeof extractBooking
  prepare?: typeof prepareImage
}

function downloadBookingIcs(booking: Booking) {
  const content = buildIcs(booking, { now: new Date() })
  const file = new File([content], icsFileName(booking), {
    type: 'text/calendar;charset=utf-8',
  })
  downloadFile(file)
}

export function BookingEditor({
  id,
  extract = extractBooking,
  prepare = prepareImage,
}: BookingEditorProps) {
  const isEdit = id !== undefined
  const [form, setForm] = useState<BookingInput>(EMPTY_FORM)
  const [errors, setErrors] = useState<BookingValidationErrors>({})
  const [loadedBooking, setLoadedBooking] = useState<Booking | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'not-found'>(
    isEdit ? 'loading' : 'ready',
  )
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const busy = saving || deleting

  useEffect(() => {
    if (!id) return

    let cancelled = false
    getBooking(id)
      .then((found) => {
        if (cancelled) return
        if (!found) {
          setLoadedBooking(null)
          setStatus('not-found')
          return
        }
        const { date, time } = splitStart(found.start)
        setLoadedBooking(found)
        setForm({
          name: found.name,
          network: found.network,
          handle: found.handle,
          date,
          time,
          note: found.note,
        })
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('not-found')
      })

    return () => {
      cancelled = true
    }
  }, [id])

  const handleSave = async (andCalendar: boolean) => {
    const validation = validateBookingInput(form)
    if (!validation.ok) {
      setErrors(validation.errors)
      return
    }
    setErrors({})
    setActionError(null)
    setSaving(true)
    let saved: Booking
    try {
      saved = isEdit ? await updateBooking(id, form) : await createBooking(form)
    } catch {
      setActionError('Could not save. Check that this phone has free storage.')
      setSaving(false)
      return
    }
    if (andCalendar) {
      try {
        downloadBookingIcs(saved)
      } catch {
        // The booking is saved. The user can retry from its "Add to Calendar" button.
      }
    }
    setSaving(false)
    navigate('#/')
  }

  const handleAddToCalendar = () => {
    if (!loadedBooking) return
    downloadBookingIcs(loadedBooking)
  }

  const handleDelete = async () => {
    if (!id) return
    if (!window.confirm('Delete this booking?')) return
    setActionError(null)
    setDeleting(true)
    try {
      await deleteBooking(id)
      navigate('#/')
    } catch {
      setActionError('Could not delete. Try again.')
    } finally {
      setDeleting(false)
    }
  }

  const handleDraft = (draft: BookingInput) => {
    setForm((prev) => mergeDraft(prev, draft))
    setErrors({})
  }

  return (
    <div className="page">
      <header className="top-bar">
        <button
          type="button"
          className="nav-link"
          onClick={() => navigate('#/')}
        >
          Back
        </button>
        <h1 className="top-title">{isEdit ? 'Booking' : 'New booking'}</h1>
        <span className="top-spacer" aria-hidden="true" />
      </header>

      <main className="content">
        {status === 'loading' && <p className="empty-state">Loading…</p>}

        {status === 'not-found' && (
          <p className="empty-state">Booking not found</p>
        )}

        {status === 'ready' && (
          <>
            {!isEdit && (
              <AiImportPanel
                onDraft={handleDraft}
                extract={extract}
                prepare={prepare}
              />
            )}

            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault()
                void handleSave(false)
              }}
              className="editor-form"
            >
              <BookingForm value={form} errors={errors} onChange={setForm} />

              {actionError && (
                <p role="alert" className="alert-error">
                  {actionError}
                </p>
              )}

              <div className="action-stack">
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={busy}
                >
                  Save
                </button>

                {!isEdit && (
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={busy}
                    onClick={() => void handleSave(true)}
                  >
                    Save &amp; add to Calendar
                  </button>
                )}

                {isEdit && (
                  <>
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={busy}
                      onClick={handleAddToCalendar}
                    >
                      Add to Calendar
                    </button>
                    <button
                      type="button"
                      className="btn-danger"
                      disabled={busy}
                      onClick={() => void handleDelete()}
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  )
}
