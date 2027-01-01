import React, { useId } from 'react'

interface Props {
  size?: number
  iconOnly?: boolean
  className?: string
}

export default function CatetinLogo({ size = 28, iconOnly = false, className = '' }: Props) {
  const gradId = useId()

  // Monogram C dari 3 bilah gelombang audio membulat terbuka ke kanan
  const mark = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={!iconOnly}
      className="shrink-0"
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#60A5FA" />
        </linearGradient>
      </defs>
      {/* Bilah luar membentuk punggung C yang merangkul suara */}
      <path
        d="M23.5 8.5C21.2 6.6 18.2 5.5 15 5.5C9.2 5.5 4.5 10.2 4.5 16C4.5 21.8 9.2 26.5 15 26.5C18.2 26.5 21.2 25.4 23.5 23.5"
        stroke={`url(#${gradId})`}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Bilah tengah lengkung gelombang dalam */}
      <path
        d="M20.2 12.1C18.9 10.8 17.1 10 15.1 10C11.8 10 9.1 12.7 9.1 16C9.1 19.3 11.8 22 15.1 22C17.1 22 18.9 21.2 20.2 19.9"
        stroke={`url(#${gradId})`}
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Bilah inti titik suara terbuka ke kanan */}
      <rect x="13.8" y="13.6" width="4.8" height="4.8" rx="2.4" fill="#2563EB" />
    </svg>
  )

  if (iconOnly) return mark

  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {mark}
      <span className="font-bold text-[18px] tracking-tight text-[var(--text-primary)]">
        Catetin
      </span>
    </span>
  )
}
