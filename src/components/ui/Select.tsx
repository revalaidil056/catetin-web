import React from 'react'

interface Props extends React.SelectHTMLAttributes<HTMLSelectElement> {
  options: { value: string; label: string }[]
}

export default function Select({ options, className = '', ...rest }: Props) {
  return (
    <select
      className={`min-h-[44px] sm:min-h-[36px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg px-2.5 py-1.5 text-sm transition-colors hover:bg-[var(--bg-muted)] disabled:opacity-50 ${className}`}
      {...rest}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          {o.label}
        </option>
      ))}
    </select>
  )
}
