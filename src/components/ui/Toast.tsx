import React from 'react'
import { useAppStore } from '../../stores/appStore'
import { X } from 'lucide-react'

export default function ToastContainer() {
  const toasts = useAppStore((s) => s.toasts)
  const dismiss = useAppStore((s) => s.dismissToast)
  if (toasts.length === 0) return null
  return (
    <div
      aria-live="polite"
      className="fixed bottom-24 right-4 z-50 flex flex-col gap-2 max-w-[calc(100vw-2rem)]"
    >
      {toasts.map((t) => {
        const borderTone =
          t.type === 'error'
            ? 'border-[var(--status-danger-text)]/40'
            : t.type === 'success'
              ? 'border-[var(--status-success-text)]/40'
              : 'border-[var(--border-strong)]'
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => dismiss(t.id)}
            aria-label={`Tutup notifikasi: ${t.message}`}
            className={`flex items-center justify-between gap-3 text-left bg-[var(--bg-canvas)] text-[var(--text-primary)] border ${borderTone} px-3.5 py-2.5 rounded-lg text-sm transition-colors hover:bg-[var(--bg-subtle)]`}
            style={{ boxShadow: 'var(--overlay-shadow)' }}
          >
            <span>{t.message}</span>
            <X size={14} className="shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          </button>
        )
      })}
    </div>
  )
}
