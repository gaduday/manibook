import type { NetworkId } from './networks'

export interface BookingInput {
  name: string
  network: NetworkId
  handle: string
  date: string
  time: string
  note: string
}

export interface Booking {
  id: string
  name: string
  network: NetworkId
  handle: string
  start: string
  note: string
  createdAt: string
  updatedAt: string
}
