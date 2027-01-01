import React, { useState } from 'react'
import { X } from 'lucide-react'

export default function PrivacyNoticeBanner() {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem('catetin_privacy_dismissed') === '1'
    } catch {
      return false
    }
  })
  if (dismissed) return null
  return (
    <div
      role="note"
      className="bg-[var(--bg-subtle)] border border-[var(--border)] rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-4"
    >
      <p className="text-[var(--text-secondary)] leading-relaxed">
        Data rapat disimpan lokal di browser Anda. Untuk rekaman rahasia pada tier gratis, gunakan API key pribadi di menu Pengaturan.
      </p>
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.setItem('catetin_privacy_dismissed', '1')
          } catch {}
          setDismissed(true)
        }}
        className="shrink-0 min-h-[44px] sm:min-h-[32px] px-2.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] inline-flex items-center gap-1 transition-colors"
        aria-label="Tutup pemberitahuan privasi"
      >
        <span>Tutup</span>
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  )
}
