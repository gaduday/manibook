export type ListTab = 'upcoming' | 'past' | 'clients'

export interface ListView {
  tab: ListTab
  /** `ClientGroup.key` of every open card in the Clients tab. */
  openClients: readonly string[]
  /** The booking opened from the Clients tab, scrolled back to on return. */
  lastBookingId: string
}

const INITIAL: ListView = { tab: 'upcoming', openClients: [], lastBookingId: '' }

/** In memory only: it survives moving between screens, and a fresh start opens Upcoming. */
let current: ListView = INITIAL

export function getListView(): ListView {
  return current
}

export function updateListView(patch: Partial<ListView>): void {
  current = { ...current, ...patch }
}

export function resetListView(): void {
  current = INITIAL
}
