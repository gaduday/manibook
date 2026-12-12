import type { BookingValidationErrors } from '../db/bookings'
import { useLanguage, useT } from '../i18n/useT'
import { NETWORKS, type NetworkId, networkLabel } from '../lib/networks'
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

  const set = <K extends keyof BookingInput>(key: K, val: BookingInput[K]) => {
    onChange({ ...value, [key]: val })
  }

  const filledClass =
    fillRound % 2 === 0
      ? 'field field-filled field-filled-a'
      : 'field field-filled field-filled-b'

  const fieldProps = (key: keyof BookingInput) =>
    filled?.has(key)
      ? { className: filledClass, 'data-ai-filled': 'true' as const }
      : { className: 'field' }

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
