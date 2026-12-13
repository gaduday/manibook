import type { NetworkId } from './networks'
import type { ServiceId } from './services'

export interface BookingInput {
  name: string
  phone: string
  network: NetworkId
  handle: string
  date: string
  time: string
  services: ServiceId[]
  otherService: string
  note: string
}

export interface Booking {
  id: string
  name: string
  phone: string
  network: NetworkId
  handle: string
  start: string
  services: ServiceId[]
  otherService: string
  note: string
  createdAt: string
  updatedAt: string
}
