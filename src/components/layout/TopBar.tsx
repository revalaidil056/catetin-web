import React from 'react'

export default function TopBar({ children }: { children: React.ReactNode }) {
  return <div className="sticky top-0 z-30 bg-[var(--bg)] border-b border-[rgba(244,244,244,0.08)] px-4 py-2 flex items-center gap-3 flex-wrap">{children}</div>
}
