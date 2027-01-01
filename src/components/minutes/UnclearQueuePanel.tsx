import React from 'react'
import { formatTimecode } from '../../lib/formatters'
import type { Segment } from '../../types'

export default function UnclearQueuePanel({
  segments,
  onJump
}: {
  segments: Segment[]
  onJump: (id: string) => void
}) {
  const unclear = segments
    .filter((s) => s.is_unclear && !s.verified)
    .sort((a, b) => a.start_ms - b.start_ms)

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
        Antrean Perlu Cek ({unclear.length})
      </h3>

      {unclear.length === 0 ? (
        <div className="py-6 border-t border-[var(--border)]">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Semua segmen sudah jelas atau terverifikasi. Tidak ada suara samar yang tersisa.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border)] border-t border-b border-[var(--border)]">
          {unclear.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onJump(s.id)}
                className="w-full text-left py-3 px-2 rounded-lg hover:bg-[var(--bg-muted)] transition-colors space-y-1"
              >
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono tabular text-[var(--status-warn-text)] font-medium">
                    {s.timestampEstimated ? '~' : ''}
                    {formatTimecode(s.start_ms)}
                  </span>
                  <span className="text-[var(--text-secondary)] font-medium truncate">{s.speaker}</span>
                  {s.unclear_reason && (
                    <span className="ml-auto text-[var(--text-muted)] truncate">{s.unclear_reason}</span>
                  )}
                </div>
                <p className="text-sm text-[var(--text-primary)] line-clamp-2 leading-snug">{s.raw_text}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
