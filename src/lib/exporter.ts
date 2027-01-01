import type { Meeting } from '../types'
import { slugify } from './formatters'

export function downloadText(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function exportFileName(m: Meeting, ext: string): string {
  return `catetin-${slugify(m.title)}.${ext}`
}
