import React from 'react'
import Select from '../ui/Select'

export default function SpeedControl({
  value,
  onChange
}: {
  value: number
  onChange: (r: number) => void
}) {
  return (
    <Select
      value={String(value)}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      aria-label="Kecepatan putar"
      title="Kecepatan putar"
      className="min-h-[44px] sm:min-h-[32px] py-1 text-xs tabular"
      options={[0.75, 1, 1.25, 1.5, 2].map((r) => ({ value: String(r), label: `${r}x` }))}
    />
  )
}
