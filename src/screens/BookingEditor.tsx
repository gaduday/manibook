import { useEffect, useRef, useState } from 'react'
import { type BackupUsed, extractWithBackup } from '../ai/extract'
import { prepareImage } from '../ai/image'
import { AiImportPanel } from '../components/AiImportPanel'
import { BackButton } from '../components/BackButton'
import { BookingForm } from '../components/BookingForm'
import {
  type BookingValidationErrors,
  createBooking,
  deleteBooking,
  getBooking,
  updateBooking,
  validateBookingInput,
} from '../db/bookings'
import type { Lang } from '../i18n/strings'
import { useLanguage, useT } from '../i18n/useT'
import { aiInfo } from '../lib/ai'
import { contactLink, phoneLink } from '../lib/contact'
import { splitStart } from '../lib/datetime'
import { downloadFile } from '../lib/files'
import { buildIcs, icsFileName } from '../lib/ics'
import { updateListView } from '../lib/listView'
import { mergeDraft } from '../lib/merge'
import { navigate } from '../lib/router'
import type { Booking, BookingInput } from '../lib/types'

const EMPTY_FORM: BookingInput = {
  name: '',
  phone: '',
  network: 'other',
  handle: '',
  date: '',
  time: '',
  services: [],
  otherService: '',
  note: '',
}

const BOOKING_FIELDS: ReadonlyArray<keyof BookingInput> = [
  'name',
  'phone',
  'network',
  'handle',
  'date',
  'time',
  'services',
  'otherService',
  'note',
]

const FORM_ID = 'booking-editor-form'

export interface BookingEditorProps {
  id?: string
  extract?: typeof extractWithBackup
  prepare?: typeof prepareImage
}

function downloadBookingIcs(booking: Booking, lang: Lang) {
  const content = buildIcs(booking, { now: new Date(), lang })
  const file = new File([content], icsFileName(booking), {
    type: 'text/calendar;charset=utf-8',
  })
  downloadFile(file)
}

export function BookingEditor({
  id,
  extract = extractWithBackup,
  prepare = prepareImage,
}: BookingEditorProps) {
  const t = useT()
  const lang = useLanguage()
  const isEdit = id !== undefined
  const [form, setForm] = useState<BookingInput>(EMPTY_FORM)
  const latestFormRef = useRef<BookingInput>(EMPTY_FORM)
  const [errors, setErrors] = useState<BookingValidationErrors>({})
  const [loadedBooking, setLoadedBooking] = useState<Booking | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'not-found'>(
    isEdit ? 'loading' : 'ready',
  )
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [actionError, setActionError] = useState<'save' | 'delete' | null>(null)
  const [filled, setFilled] = useState<ReadonlySet<keyof BookingInput>>(
    () => new Set(),
  )
  const [fillRound, setFillRound] = useState(0)
  const [filledCount, setFilledCount] = useState<number | null>(null)
  const [backupUsed, setBackupUsed] = useState<BackupUsed | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  /** The fill message and the form: scrolled to together, so the message stays visible. */
  const resultRef = useRef<HTMLDivElement>(null)
  const busy = saving || deleting

  const handleFormChange = (next: BookingInput) => {
    latestFormRef.current = next
    setForm(next)
  }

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
        const loadedForm: BookingInput = {
          name: found.name,
          phone: found.phone,
          network: found.network,
          handle: found.handle,
          date,
          time,
          services: found.services,
          otherService: found.otherService,
          note: found.note,
        }
        setLoadedBooking(found)
        latestFormRef.current = loadedForm
        setForm(loadedForm)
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
      const firstInvalidId = validation.errors.name
        ? 'booking-name'
        : validation.errors.phone
          ? 'booking-phone'
          : validation.errors.date
            ? 'booking-date'
            : validation.errors.time
              ? 'booking-time'
              : null
      if (firstInvalidId) {
        const target = formRef.current?.querySelector<HTMLElement>(
          `#${firstInvalidId}`,
        )
        target?.focus({ preventScroll: true })
        target?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
      }
      return
    }
    setErrors({})
    setActionError(null)
    setSaving(true)
    let saved: Booking
    try {
      saved = isEdit ? await updateBooking(id, form) : await createBooking(form)
    } catch {
      setActionError('save')
      setSaving(false)
      return
    }
    if (andCalendar) {
      try {
        downloadBookingIcs(saved, lang)
      } catch {
        // The booking is saved. The user can retry from its "Add to Calendar" button.
      }
    }
    setSaving(false)
    // Show the new booking, not the tab the list was on.
    if (!isEdit) updateListView({ tab: 'upcoming' })
    navigate('#/')
  }

  const handleAddToCalendar = () => {
    if (!loadedBooking) return
    downloadBookingIcs(loadedBooking, lang)
  }

  const handleDelete = async () => {
    if (!id) return
    if (!window.confirm(t.deleteConfirm)) return
    setActionError(null)
    setDeleting(true)
    try {
      await deleteBooking(id)
      navigate('#/')
    } catch {
      setActionError('delete')
    } finally {
      setDeleting(false)
    }
  }

  const handleDraft = (draft: BookingInput, backup: BackupUsed | null) => {
    const current = latestFormRef.current
    const next = mergeDraft(current, draft)
    const changed = new Set<keyof BookingInput>()
    for (const key of BOOKING_FIELDS) {
      if (key === 'services') {
        if (
          next.services.length !== current.services.length ||
          next.services.some((s, i) => s !== current.services[i])
        ) {
          changed.add(key)
        }
      } else if (next[key] !== current[key]) {
        changed.add(key)
      }
    }
    latestFormRef.current = next
    setForm(next)
    setFilled(changed)
    setFillRound((r) => r + 1)
    setFilledCount(changed.size)
    setBackupUsed(backup)
    setErrors({})
    resultRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }

  const rawContact =
    isEdit && loadedBooking
      ? contactLink(
          loadedBooking.network,
          loadedBooking.handle || loadedBooking.phone,
        )
      : null
  const messageLink = rawContact?.kind === 'message' ? rawContact : null
  const callLink =
    isEdit && loadedBooking
      ? (phoneLink(loadedBooking.phone) ??
        (rawContact?.kind === 'call' ? rawContact : null))
      : null

  return (
    <div className="page page-editor">
      <header className="top-bar">
        <BackButton />
        <h1 className="top-title">{isEdit ? t.bookingTitle : t.newBooking}</h1>
        <span className="top-spacer" aria-hidden="true" />
      </header>

      <main className="content">
        {status === 'loading' && <p className="empty-state">{t.loading}</p>}

        {status === 'not-found' && <p className="empty-state">{t.notFound}</p>}

        {status === 'ready' && (
          <>
            {!isEdit && (
              <AiImportPanel
                onDraft={handleDraft}
                extract={extract}
                prepare={prepare}
              />
            )}

            {isEdit && (
              <div className="quick-actions">
                {messageLink && (
                  <a
                    href={messageLink.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary quick-action-link"
                  >
                    {t.message}
                  </a>
                )}
                {callLink && (
                  <a
                    href={callLink.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary quick-action-link"
                  >
                    {t.call}
                  </a>
                )}
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={busy}
                  onClick={handleAddToCalendar}
                >
                  {t.addToCalendar}
                </button>
              </div>
            )}

            <div ref={resultRef} className="fill-result">
              {filledCount !== null && (
                <p role="status" className="status-text">
                  {t.filled(filledCount)}
                  {backupUsed && (
                    <span className="status-note">
                      {t.backupUsed(
                        aiInfo(backupUsed.failed).label,
                        t.failReasons[backupUsed.kind],
                        aiInfo(backupUsed.ai).label,
                      )}
                    </span>
                  )}
                </p>
              )}

              <form
                id={FORM_ID}
                ref={formRef}
                noValidate
                onSubmit={(e) => {
                  e.preventDefault()
                  void handleSave(false)
                }}
                className="editor-form"
              >
                <BookingForm
                  value={form}
                  errors={errors}
                  onChange={handleFormChange}
                  filled={filled}
                  fillRound={fillRound}
                />

                {actionError && (
                  <p role="alert" className="alert-error">
                    {actionError === 'save' ? t.saveError : t.deleteError}
                  </p>
                )}
              </form>
            </div>

            {isEdit && (
              <div className="danger-zone">
                <button
                  type="button"
                  className="btn-danger"
                  disabled={busy}
                  onClick={() => void handleDelete()}
                >
                  {t.delete}
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {status === 'ready' && (
        <div className="action-bar">
          <button
            type="submit"
            form={FORM_ID}
            className="btn-primary"
            disabled={busy}
          >
            {t.save}
          </button>

          {!isEdit && (
            <button
              type="button"
              className="btn-secondary"
              disabled={busy}
              onClick={() => void handleSave(true)}
            >
              {t.saveAndCalendar}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
