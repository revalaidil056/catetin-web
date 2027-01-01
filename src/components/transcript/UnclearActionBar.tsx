import React from 'react'
export default function UnclearActionBar({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-2 mt-2 text-xs">{children}</div>
}
