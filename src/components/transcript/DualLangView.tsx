import React from 'react'
export default function DualLangView({ source, target }: { source: string; target: string }) {
  return <div className="grid grid-cols-2 gap-2 text-sm"><div>{source}</div><div className="text-[var(--cream)]">{target}</div></div>
}
