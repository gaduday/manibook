import type { BookingInput } from './types'

export function mergeDraft(form: BookingInput, draft: BookingInput): BookingInput {
  const pick = (current: string, incoming: string): string =>
    incoming.trim() !== '' ? incoming.trim() : current

  return {
    name: pick(form.name, draft.name),
    network: draft.network !== 'other' ? draft.network : form.network,
    handle: pick(form.handle, draft.handle),
    date: pick(form.date, draft.date),
    time: pick(form.time, draft.time),
    note: pick(form.note, draft.note),
  }
}
