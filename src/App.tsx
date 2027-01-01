import React, { useEffect, useState } from 'react'
import { useAppStore } from './stores/appStore'
import HomePage from './features/home/HomePage'
import StudioPage from './features/studio/StudioPage'
import ErrorBoundary from './components/ui/ErrorBoundary'

function parseRoute(): { view: 'home' | 'studio'; id?: string } {
  const h = window.location.hash.replace(/^#/, '') || '/'
  const m = h.match(/^\/studio\/(.+)$/)
  if (m) return { view: 'studio', id: decodeURIComponent(m[1]) }
  return { view: 'home' }
}

export default function App() {
  const setTheme = useAppStore((s) => s.setTheme)
  const theme = useAppStore((s) => s.theme)
  const loadByok = useAppStore((s) => s.loadByok)
  const [route, setRoute] = useState(parseRoute())

  useEffect(() => {
    loadByok()
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [])

  useEffect(() => {
    function onHash() { setRoute(parseRoute()) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  function navigate(path: string) { window.location.hash = path }

  if (route.view === 'studio' && route.id) {
    return <ErrorBoundary><StudioPage meetingId={route.id} onBack={() => navigate('/')} /></ErrorBoundary>
  }
  return <HomePage onOpenStudio={(id) => navigate(`/studio/${id}`)} />
}
