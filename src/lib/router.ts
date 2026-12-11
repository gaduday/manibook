import { useEffect, useState } from 'react'

export type Route =
  | { name: 'list' }
  | { name: 'new' }
  | { name: 'booking'; id: string }
  | { name: 'settings' }

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '')
  if (path === '/new') return { name: 'new' }
  if (path === '/settings') return { name: 'settings' }
  const match = /^\/booking\/(.+)$/.exec(path)
  if (match) {
    try {
      return { name: 'booking', id: decodeURIComponent(match[1]) }
    } catch {
      return { name: 'list' }
    }
  }
  return { name: 'list' }
}

export function navigate(path: string): void {
  window.location.hash = path
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHash(window.location.hash))
    }
    window.addEventListener('hashchange', onHashChange)
    return () => {
      window.removeEventListener('hashchange', onHashChange)
    }
  }, [])

  return route
}
