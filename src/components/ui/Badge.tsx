import React from 'react'

export default function Badge({
  children,
  color = 'default',
  className = '',
  title
}: {
  children: React.ReactNode
  color?: 'default' | 'amber' | 'green' | 'accent' | 'danger'
  className?: string
  title?: string
}) {
  const colors: Record<string, string> = {
    default: 'bg-[var(--bg-muted)] text-[var(--text-secondary)] border-[var(--border)]',
    amber: 'bg-[var(--status-warn-bg)] text-[var(--status-warn-text)] border-[var(--status-warn-text)]/20',
    green: 'bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-text)]/20',
    accent: 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent)]/25',
    danger: 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] border-[var(--status-danger-text)]/20'
  }
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-medium ${colors[color]} ${className}`}
    >
      {children}
    </span>
  )
}
