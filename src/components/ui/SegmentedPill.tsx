import React from 'react'

export default function SegmentedPill({
  options,
  value,
  onChange,
  ariaLabel
}: {
  options: { value: string; label: string }[]
  value: string
  onChange: (v: string) => void
  ariaLabel?: string
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 gap-0.5"
    >
      {options.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`min-h-[40px] sm:min-h-[30px] px-2.5 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors ${
              active
                ? 'bg-[var(--bg-canvas)] text-[var(--accent-text)] border border-[var(--border)] shadow-2xs'
                : 'text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
