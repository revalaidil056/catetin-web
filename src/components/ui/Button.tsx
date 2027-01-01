import React from 'react'

interface Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost'
  size?: 'sm' | 'md'
}

export default function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...rest
}: Props) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors duration-150 disabled:opacity-50'
  const sizes =
    size === 'sm'
      ? 'min-h-[44px] sm:min-h-[32px] px-3 sm:px-2.5 text-[13px]'
      : 'min-h-[44px] sm:min-h-[38px] px-4 sm:px-3.5 text-sm'
  const variants: Record<string, string> = {
    primary:
      'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white border border-transparent active:opacity-90',
    secondary:
      'bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-muted)] active:opacity-90',
    ghost:
      'bg-transparent text-[var(--text-secondary)] border border-transparent hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]',
    danger:
      'bg-[#B91C1C] hover:bg-[#991B1B] text-white border border-transparent active:opacity-90',
    'danger-ghost':
      'bg-transparent text-[var(--status-danger-text)] border border-transparent hover:bg-[var(--status-danger-bg)]'
  }
  return (
    <button type={type} className={`${base} ${sizes} ${variants[variant]} ${className}`} {...rest}>
      {children}
    </button>
  )
}
