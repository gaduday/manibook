import type { BookingValidationErrors } from '../db/bookings'
import { NETWORKS, type NetworkId } from '../lib/networks'
import type { BookingInput } from '../lib/types'

export interface BookingFormProps {
  value: BookingInput
  errors: BookingValidationErrors
  onChange: (next: BookingInput) => void
}

export function BookingForm({ value, errors, onChange }: BookingFormProps) {
  const set = <K extends keyof BookingInput>(key: K, val: BookingInput[K]) => {
    onChange({ ...value, [key]: val })
  }

  return (
    <div className="card form-fields">
      <div className="field">
        <label htmlFor="booking-name">Name</label>
        <input
          id="booking-name"
          type="text"
          value={value.name}
          onChange={(e) => set('name', e.target.value)}
          autoComplete="name"
        />
        {errors.name && <p className="field-error">{errors.name}</p>}
      </div>

      <div className="field">
        <label htmlFor="booking-network">Network</label>
        <select
          id="booking-network"
          value={value.network}
          onChange={(e) => set('network', e.target.value as NetworkId)}
        >
          {NETWORKS.map((n) => (
            <option key={n.id} value={n.id}>
              {n.label}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="booking-handle">Username or link</label>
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
        <div className="field">
          <label htmlFor="booking-date">Date</label>
          <input
            id="booking-date"
            type="date"
            value={value.date}
            onChange={(e) => set('date', e.target.value)}
          />
          {errors.date && <p className="field-error">{errors.date}</p>}
        </div>

        <div className="field">
          <label htmlFor="booking-time">Time</label>
          <input
            id="booking-time"
            type="time"
            value={value.time}
            onChange={(e) => set('time', e.target.value)}
          />
          {errors.time && <p className="field-error">{errors.time}</p>}
        </div>
      </div>

      <div className="field">
        <label htmlFor="booking-note">Note</label>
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
