import Dexie, { type EntityTable } from 'dexie'
import type { Booking } from '../lib/types'

class ManibookDB extends Dexie {
  bookings!: EntityTable<Booking, 'id'>

  constructor() {
    super('manibook')
    this.version(1).stores({
      bookings: 'id, start',
    })
  }
}

export const db = new ManibookDB()
