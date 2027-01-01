import React from 'react'
import Button from '../ui/Button'
import type { Summary } from '../../types'

export default function SummaryPanel({
  summary,
  loading,
  onGenerate
}: {
  summary: Summary | null
  loading: boolean
  onGenerate: () => void
}) {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">Ringkasan Notulensi</h3>
        <Button size="sm" variant={summary ? 'secondary' : 'primary'} onClick={onGenerate} disabled={loading}>
          {loading ? 'Menyusun...' : summary ? 'Perbarui Ringkasan' : 'Buat Ringkasan'}
        </Button>
      </div>

      {!summary && !loading && (
        <div className="py-6 border-t border-[var(--border)]">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Belum ada ringkasan untuk rapat ini. Tekan tombol di atas untuk menyusun pokok bahasan, keputusan, dan tindak lanjut.
          </p>
        </div>
      )}

      {loading && !summary && (
        <div className="space-y-2.5 pt-2" aria-live="polite">
          <p className="text-xs text-[var(--text-secondary)]">Menyusun ringkasan dari transkrip...</p>
          <div className="h-3.5 rounded bg-[var(--bg-muted)] w-3/4" />
          <div className="h-3 rounded bg-[var(--bg-muted)] w-full" />
          <div className="h-3 rounded bg-[var(--bg-muted)] w-5/6" />
        </div>
      )}

      {summary && (
        <article className="space-y-5 text-sm leading-relaxed border-t border-[var(--border)] pt-4">
          <div className="space-y-1.5">
            <h4 className="font-semibold text-[var(--text-primary)] text-[15px]">
              {summary.title_suggestion}
            </h4>
            <p className="text-[var(--text-secondary)]">{summary.overview}</p>
          </div>

          {summary.topics.length > 0 && (
            <section className="space-y-3">
              <h5 className="text-xs font-semibold text-[var(--text-muted)]">Pokok Bahasan</h5>
              {summary.topics.map((t, i) => (
                <div key={i} className="space-y-1.5">
                  <div className="font-medium text-[var(--text-primary)]">{t.heading}</div>
                  <ul className="space-y-1 pl-4 list-disc text-[var(--text-secondary)]">
                    {t.points.map((p, j) => (
                      <li key={j}>{p}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}

          {summary.key_decisions.length > 0 && (
            <section className="space-y-2">
              <h5 className="text-xs font-semibold text-[var(--text-muted)]">Keputusan</h5>
              <ul className="space-y-1.5 pl-4 list-disc text-[var(--text-primary)]">
                {summary.key_decisions.map((k, i) => (
                  <li key={i}>{k}</li>
                ))}
              </ul>
            </section>
          )}

          {summary.action_items.length > 0 && (
            <section className="space-y-2">
              <h5 className="text-xs font-semibold text-[var(--text-muted)]">Tindak Lanjut</h5>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--bg-muted)]/60 text-[var(--text-muted)]">
                      <th className="py-2 px-3 font-medium">Tugas</th>
                      <th className="py-2 px-2.5 font-medium">PIC</th>
                      <th className="py-2 px-3 font-medium">Tenggat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {summary.action_items.map((a, i) => (
                      <tr key={i}>
                        <td className="py-2 px-3 text-[var(--text-primary)] font-medium">{a.task}</td>
                        <td className="py-2 px-2.5 text-[var(--text-secondary)]">{a.owner || '-'}</td>
                        <td className="py-2 px-3 text-[var(--text-secondary)]">{a.deadline || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </article>
      )}
    </div>
  )
}
