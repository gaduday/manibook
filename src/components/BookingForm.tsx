import { useEffect, useRef } from 'react'
import type { BookingValidationErrors } from '../db/bookings'
import { useLanguage, useT } from '../i18n/useT'
import { NETWORKS, type NetworkId, networkLabel } from '../lib/networks'
import {
  SERVICE_IDS,
  type ServiceId,
  normalizeServices,
  serviceLabel,
} from '../lib/services'
import type { BookingInput } from '../lib/types'

export interface BookingFormProps {
  value: BookingInput
  errors: BookingValidationErrors
  onChange: (next: BookingInput) => void
  filled?: ReadonlySet<keyof BookingInput>
  fillRound?: number
}

export function BookingForm({
  value,
  errors,
  onChange,
  filled,
  fillRound = 0,
}: BookingFormProps) {
  const t = useT()
  const lang = useLanguage()
  const otherInputRef = useRef<HTMLInputElement>(null)
  const shouldFocusOtherRef = useRef(false)
  const hasOther = value.services.includes('other')

  useEffect(() => {
    if (hasOther && shouldFocusOtherRef.current) {
      shouldFocusOtherRef.current = false
      otherInputRef.current?.focus()
    } else if (!hasOther) {
      shouldFocusOtherRef.current = false
    }
  }, [hasOther])

  const set = <K extends keyof BookingInput>(key: K, val: BookingInput[K]) => {
    onChange({ ...value, [key]: val })
  }

  const toggleService = (id: ServiceId) => {
    const isSelected = value.services.includes(id)
    if (isSelected) {
      set(
        'services',
        normalizeServices(value.services.filter((s) => s !== id)),
      )
    } else {
      if (id === 'other') {
        shouldFocusOtherRef.current = true
      }
      set('services', normalizeServices([...value.services, id]))
    }
  }

  const filledSuffix =
    fillRound % 2 === 0
      ? 'field-filled field-filled-a'
      : 'field-filled field-filled-b'

  const fieldProps = (key: keyof BookingInput, baseClass = 'field') =>
    filled?.has(key)
      ? {
          className: `${baseClass} ${filledSuffix}`,
          'data-ai-filled': 'true' as const,
        }
      : { className: baseClass }

  return (
    <div className="card form-fields">
      <div {...fieldProps('name')}>
        <label htmlFor="booking-name">{t.name}</label>
        <input
          id="booking-name"
          type="text"
          value={value.name}
          onChange={(e) => set('name', e.target.value)}
          autoComplete="name"
        />
        {errors.name && <p className="field-error">{t.errName}</p>}
      </div>

      <div {...fieldProps('phone')}>
        <label htmlFor="booking-phone">{t.phone}</label>
        <input
          id="booking-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={value.phone}
          onChange={(e) => set('phone', e.target.value)}
        />
        {errors.phone && <p className="field-error">{t.errPhone}</p>}
      </div>

      <div {...fieldProps('network')}>
        <label htmlFor="booking-network">{t.network}</label>
        <select
          id="booking-network"
          value={value.network}
          onChange={(e) => set('network', e.target.value as NetworkId)}
        >
          {NETWORKS.map((n) => (
            <option key={n.id} value={n.id}>
              {networkLabel(n.id, lang)}
            </option>
          ))}
        </select>
      </div>

      <div {...fieldProps('handle')}>
        <label htmlFor="booking-handle">{t.handle}</label>
        <input
          id="booking-handle"
          type="text"
          value={value.handle}
          onChange={(e) => set('handle', e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
        />
      </div>

      <div className="field-row">
        <div {...fieldProps('date')}>
          <label htmlFor="booking-date">{t.date}</label>
          <input
            id="booking-date"
            type="date"
            value={value.date}
            onChange={(e) => set('date', e.target.value)}
          />
          {errors.date && <p className="field-error">{t.errDate}</p>}
        </div>

        <div {...fieldProps('time')}>
          <label htmlFor="booking-time">{t.time}</label>
          <input
            id="booking-time"
            type="time"
            value={value.time}
            onChange={(e) => set('time', e.target.value)}
          />
          {errors.time && <p className="field-error">{t.errTime}</p>}
        </div>
      </div>

      <fieldset {...fieldProps('services', 'field service-fieldset')}>
        <legend>{t.services}</legend>
        <div className="service-chips">
          {SERVICE_IDS.map((id) => {
            const pressed = value.services.includes(id)
            return (
              <button
                key={id}
                type="button"
                className="service-chip"
                aria-pressed={pressed}
                onClick={() => toggleService(id)}
              >
                {serviceLabel(id, lang)}
              </button>
            )
          })}
        </div>
      </fieldset>

      {hasOther && (
        <div {...fieldProps('otherService')}>
          <label htmlFor="booking-other-service">{t.otherService}</label>
          <input
            ref={otherInputRef}
            id="booking-other-service"
            type="text"
            value={value.otherService}
            onChange={(e) => set('otherService', e.target.value)}
          />
        </div>
      )}

      <div {...fieldProps('note')}>
        <label htmlFor="booking-note">{t.note}</label>
        <textarea
          id="booking-note"
          rows={3}
          value={value.note}
          onChange={(e) => set('note', e.target.value)}
        />
      </div>
    </div>
  )
}
