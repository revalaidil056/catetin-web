import { useEffect } from 'react'

interface Opts {
  onSpace: () => void
  onLeft: () => void
  onRight: () => void
  onNextUnclear: () => void
  onSaveVerify?: () => void
  enabled?: boolean
}

export function useKeyboardShortcuts(opts: Opts) {
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null
      const tag = t?.tagName?.toLowerCase()
      const editing = tag === 'input' || tag === 'textarea' || t?.isContentEditable
      if (e.code === 'Space' && !editing) {
        e.preventDefault()
        opts.onSpace()
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault()
        opts.onLeft()
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault()
        opts.onRight()
      } else if (e.key === 'Tab' && !editing) {
        e.preventDefault()
        opts.onNextUnclear()
      } else if (e.ctrlKey && e.key === 'Enter') {
        if (editing && opts.onSaveVerify) {
          e.preventDefault()
          opts.onSaveVerify()
        }
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [opts])
}
