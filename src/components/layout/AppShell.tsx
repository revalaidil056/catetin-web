import React from 'react'
import ToastContainer from '../ui/Toast'

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {children}
      <ToastContainer />
    </div>
  )
}
