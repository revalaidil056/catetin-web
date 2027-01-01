import { create } from 'zustand'

export type Theme = 'dark' | 'light'
export type ByokStorage = 'session' | 'local'

interface Toast {
  id: string
  message: string
  type: 'info' | 'error' | 'success'
}

interface AppState {
  theme: Theme
  byokKey: string
  byokStorage: ByokStorage
  defaultSourceLang: string
  defaultTargetLang: string
  toasts: Toast[]
  setTheme: (t: Theme) => void
  setByok: (key: string, storage: ByokStorage) => void
  clearByok: () => void
  loadByok: () => void
  setDefaultSourceLang: (l: string) => void
  setDefaultTargetLang: (l: string) => void
  toast: (message: string, type?: Toast['type']) => void
  dismissToast: (id: string) => void
}

const THEME_STORAGE_KEY = 'catetin_theme_v2'

function readInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {}
  return 'light'
}

function readByok(): { key: string; storage: ByokStorage } {
  try {
    const s = sessionStorage.getItem('catetin_byok')
    if (s) return { key: s, storage: 'session' }
    const l = localStorage.getItem('catetin_byok')
    if (l) return { key: l, storage: 'local' }
  } catch {}
  return { key: '', storage: 'session' }
}

export const useAppStore = create<AppState>((set, get) => ({
  theme: readInitialTheme(),
  byokKey: '',
  byokStorage: 'session',
  defaultSourceLang: 'auto',
  defaultTargetLang: 'id',
  toasts: [],
  setTheme: (t) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, t)
    } catch {}
    document.documentElement.classList.toggle('dark', t === 'dark')
    set({ theme: t })
  },
  setByok: (key, storage) => {
    try {
      sessionStorage.removeItem('catetin_byok')
      localStorage.removeItem('catetin_byok')
      if (key) {
        if (storage === 'session') sessionStorage.setItem('catetin_byok', key)
        else localStorage.setItem('catetin_byok', key)
      }
    } catch {}
    set({ byokKey: key, byokStorage: storage })
  },
  clearByok: () => {
    try {
      sessionStorage.removeItem('catetin_byok')
      localStorage.removeItem('catetin_byok')
    } catch {}
    set({ byokKey: '', byokStorage: 'session' })
  },
  loadByok: () => {
    const r = readByok()
    set({ byokKey: r.key, byokStorage: r.storage })
  },
  setDefaultSourceLang: (l) => set({ defaultSourceLang: l }),
  setDefaultTargetLang: (l) => set({ defaultTargetLang: l }),
  toast: (message, type = 'info') => {
    const id = Math.random().toString(36).slice(2)
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }))
    setTimeout(() => get().dismissToast(id), 4000)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
}))
