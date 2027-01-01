import React from 'react'
export default function InlineEditor({ value, onChange, onSave }: { value: string; onChange: (v: string) => void; onSave: () => void }) {
  return <textarea value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.ctrlKey && e.key === 'Enter') onSave() }} className="w-full bg-[var(--surface)] rounded p-2" />
}
