import 'fake-indexeddb/auto'
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { db } from '../db/db'
import { resetListView } from '../lib/listView'

if (typeof URL.createObjectURL !== 'function') {
  URL.createObjectURL = () => 'blob:mock-url'
}
if (typeof URL.revokeObjectURL !== 'function') {
  URL.revokeObjectURL = () => {}
}

beforeEach(async () => {
  localStorage.clear()
  resetListView()
  window.location.hash = ''
  await db.open()
  await Promise.all(db.tables.map((table) => table.clear()))
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
