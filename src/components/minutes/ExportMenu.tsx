import React, { useState, useId } from 'react'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
import { downloadText, exportFileName } from '../../lib/exporter'
import { formatTimecode, translationKey } from '../../lib/formatters'
import type { Meeting } from '../../types'
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx'
import { Download } from 'lucide-react'

interface Opts {
  lang: 'source' | 'target'
  includeTranscript: boolean
  includeSpeaker: boolean
  includeTranslation: boolean
}

const LANG_LABEL: Record<string, string> = {
  auto: 'Otomatis',
  id: 'Indonesia',
  en: 'Inggris',
  ja: 'Jepang',
  ko: 'Korea',
  zh: 'Mandarin',
  ar: 'Arab',
  su: 'Sunda',
  jv: 'Jawa',
  fr: 'Prancis',
  de: 'Jerman',
  es: 'Spanyol'
}

function formatLangName(raw: string): string {
  return LANG_LABEL[String(raw || '').toLowerCase()] || raw || 'Otomatis'
}

function translationOf(m: Meeting, segId: string, tone: Meeting['tone'], targetLang: string) {
  const key = translationKey(targetLang, tone)
  const map = m.translations?.[key]
  return (map && map[segId]) || ''
}

function buildTxt(m: Meeting, opts: Opts): string {
  const lines: string[] = []
  const heading = m.summary?.title_suggestion || m.title
  lines.push(heading)
  lines.push(`Tanggal: ${new Date(m.createdAt).toLocaleString('id-ID')}`)
  lines.push(`Durasi: ${formatTimecode(m.durationMs)}`)
  lines.push(`Bahasa: ${formatLangName(m.sourceLang)} -> ${formatLangName(m.targetLang)}`)

  if (m.summary) {
    lines.push('')
    lines.push('Ringkasan:')
    lines.push(m.summary.overview || '')

    if (m.summary.topics?.length) {
      lines.push('')
      lines.push('Pokok Bahasan:')
      for (const topic of m.summary.topics) {
        lines.push(`${topic.heading}:`)
        topic.points.forEach((pt) => lines.push(`- ${pt}`))
      }
    }

    if (m.summary.key_decisions?.length) {
      lines.push('')
      lines.push('Keputusan:')
      m.summary.key_decisions.forEach((k) => lines.push(`- ${k}`))
    }

    if (m.summary.action_items?.length) {
      lines.push('')
      lines.push('Tindak Lanjut:')
      m.summary.action_items.forEach((a) =>
        lines.push(`- ${a.task} (PIC: ${a.owner ?? 'Tidak disebutkan'}, Tenggat: ${a.deadline ?? 'Tidak disebutkan'})`)
      )
    }
  } else {
    lines.push('')
    lines.push('Ringkasan: Belum dibuat.')
  }

  if (opts.includeTranscript) {
    lines.push('')
    lines.push('Transkrip Percakapan:')
    for (const s of m.segments) {
      const primary =
        opts.lang === 'target' ? translationOf(m, s.id, m.tone, m.targetLang) || s.raw_text : s.raw_text
      const speaker = opts.includeSpeaker ? `${s.speaker}: ` : ''
      const prefix = s.timestampEstimated ? '~' : ''
      lines.push(`[${prefix}${formatTimecode(s.start_ms)}] ${speaker}${primary}`)
      if (opts.includeTranslation && opts.lang !== 'target') {
        const tr = translationOf(m, s.id, m.tone, m.targetLang)
        if (tr) lines.push(`   -> ${tr}`)
      }
    }
  }

  return lines.join('\n')
}

function escapeHtml(s: string) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function buildPrintHtml(m: Meeting, opts: Opts): string {
  const heading = m.summary?.title_suggestion || m.title
  const summaryHtml = m.summary
    ? `
      <h2>Ringkasan</h2>
      <p>${escapeHtml(m.summary.overview || '')}</p>
      ${
        m.summary.topics?.length
          ? `<h2>Pokok Bahasan</h2>${m.summary.topics
              .map(
                (t) =>
                  `<h3>${escapeHtml(t.heading)}</h3><ul>${t.points
                    .map((p) => `<li>${escapeHtml(p)}</li>`)
                    .join('')}</ul>`
              )
              .join('')}`
          : ''
      }
      ${
        m.summary.key_decisions?.length
          ? `<h2>Keputusan</h2><ul>${m.summary.key_decisions.map((k) => `<li>${escapeHtml(k)}</li>`).join('')}</ul>`
          : ''
      }
      ${
        m.summary.action_items?.length
          ? `<h2>Tindak Lanjut</h2><ul>${m.summary.action_items
              .map(
                (a) =>
                  `<li>${escapeHtml(a.task)} (PIC: ${escapeHtml(a.owner ?? 'Tidak disebutkan')}, Tenggat: ${escapeHtml(
                    a.deadline ?? 'Tidak disebutkan'
                  )})</li>`
              )
              .join('')}</ul>`
          : ''
      }
    `
    : `<h2>Ringkasan</h2><p>Ringkasan notulensi belum dibuat.</p>`

  const transcriptHtml = opts.includeTranscript
    ? `<h2>Transkrip Percakapan</h2>${m.segments
        .map((s) => {
          const primary =
            opts.lang === 'target' ? translationOf(m, s.id, m.tone, m.targetLang) || s.raw_text : s.raw_text
          const speaker = opts.includeSpeaker ? `<strong>${escapeHtml(s.speaker)}</strong>: ` : ''
          const prefix = s.timestampEstimated ? '~' : ''
          let extra = ''
          if (opts.includeTranslation && opts.lang !== 'target') {
            const tr = translationOf(m, s.id, m.tone, m.targetLang)
            if (tr) extra = `<div class="tr">${escapeHtml(tr)}</div>`
          }
          return `<div class="seg"><span class="tc">${prefix}${formatTimecode(s.start_ms)}</span>${speaker}${escapeHtml(
            primary
          )}${extra}</div>`
        })
        .join('')}`
    : ''

  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${escapeHtml(heading)}</title>
  <style>
    body { font-family: "Plus Jakarta Sans", system-ui, "Segoe UI", "Noto Sans", "Noto Sans CJK JP", "Noto Sans Arabic", sans-serif; color: #0F172A; background: #fff; margin: 28px; line-height: 1.65; }
    h1 { font-size: 20px; margin: 0 0 6px; }
    .meta { color: #475569; font-size: 12px; margin-bottom: 18px; padding-bottom: 12px; border-bottom: 1px solid #E2E8F0; }
    h2 { font-size: 15px; margin: 18px 0 6px; color: #0F172A; }
    h3 { font-size: 13.5px; margin: 12px 0 4px; color: #0F172A; }
    ul { margin: 4px 0 10px; padding-left: 20px; font-size: 13px; color: #334155; }
    p { font-size: 13px; margin: 4px 0 8px; color: #334155; }
    .seg { margin: 6px 0; font-size: 13px; }
    .tc { font-family: monospace; color: #1D4ED8; margin-right: 8px; }
    .tr { color: #475569; font-style: italic; margin-left: 56px; margin-top: 2px; }
  </style></head><body>
    <h1>${escapeHtml(heading)}</h1>
    <div class="meta">Tanggal: ${escapeHtml(new Date(m.createdAt).toLocaleString('id-ID'))} · Durasi: ${formatTimecode(
    m.durationMs
  )} · Bahasa: ${escapeHtml(formatLangName(m.sourceLang))} -> ${escapeHtml(formatLangName(m.targetLang))}</div>
    ${summaryHtml}
    ${transcriptHtml}
  </body></html>`
}

async function doDocx(m: Meeting, opts: Opts) {
  const heading = m.summary?.title_suggestion || m.title
  const children: Paragraph[] = []
  children.push(new Paragraph({ text: heading, heading: HeadingLevel.HEADING_1 }))
  children.push(new Paragraph({ text: `Tanggal: ${new Date(m.createdAt).toLocaleString('id-ID')}` }))
  children.push(new Paragraph({ text: `Durasi: ${formatTimecode(m.durationMs)}` }))
  children.push(new Paragraph({ text: `Bahasa: ${formatLangName(m.sourceLang)} -> ${formatLangName(m.targetLang)}` }))

  if (m.summary) {
    children.push(new Paragraph({ text: 'Ringkasan', heading: HeadingLevel.HEADING_2 }))
    children.push(new Paragraph({ text: m.summary.overview || '' }))

    if (m.summary.topics?.length) {
      children.push(new Paragraph({ text: 'Pokok Bahasan', heading: HeadingLevel.HEADING_2 }))
      for (const t of m.summary.topics) {
        children.push(new Paragraph({ text: t.heading, heading: HeadingLevel.HEADING_3 }))
        t.points.forEach((p) => children.push(new Paragraph({ text: p, bullet: { level: 0 } })))
      }
    }

    if (m.summary.key_decisions?.length) {
      children.push(new Paragraph({ text: 'Keputusan', heading: HeadingLevel.HEADING_2 }))
      m.summary.key_decisions.forEach((k) => children.push(new Paragraph({ text: k, bullet: { level: 0 } })))
    }

    if (m.summary.action_items?.length) {
      children.push(new Paragraph({ text: 'Tindak Lanjut', heading: HeadingLevel.HEADING_2 }))
      m.summary.action_items.forEach((a) =>
        children.push(
          new Paragraph({
            text: `${a.task} (PIC: ${a.owner ?? 'Tidak disebutkan'}, Tenggat: ${a.deadline ?? 'Tidak disebutkan'})`,
            bullet: { level: 0 }
          })
        )
      )
    }
  } else {
    children.push(new Paragraph({ text: 'Ringkasan', heading: HeadingLevel.HEADING_2 }))
    children.push(new Paragraph({ text: 'Ringkasan notulensi belum dibuat.' }))
  }

  if (opts.includeTranscript) {
    children.push(new Paragraph({ text: 'Transkrip Percakapan', heading: HeadingLevel.HEADING_2 }))
    for (const s of m.segments) {
      const primary =
        opts.lang === 'target' ? translationOf(m, s.id, m.tone, m.targetLang) || s.raw_text : s.raw_text
      const prefix = s.timestampEstimated ? '~' : ''
      const runs: TextRun[] = [new TextRun({ text: `[${prefix}${formatTimecode(s.start_ms)}] `, font: 'Consolas' })]
      if (opts.includeSpeaker) runs.push(new TextRun({ text: `${s.speaker}: `, bold: true }))
      runs.push(new TextRun({ text: primary }))
      children.push(new Paragraph({ children: runs }))
      if (opts.includeTranslation && opts.lang !== 'target') {
        const tr = translationOf(m, s.id, m.tone, m.targetLang)
        if (tr) {
          children.push(
            new Paragraph({ children: [new TextRun({ text: `   -> ${tr}`, italics: true, color: '475569' })] })
          )
        }
      }
    }
  }

  const doc = new Document({ sections: [{ children }] })
  const blob = await Packer.toBlob(doc)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = exportFileName(m, 'docx')
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export default function ExportMenu({ meeting, viewMode }: { meeting: Meeting; viewMode?: string }) {
  const [open, setOpen] = useState(false)
  const [lang, setLang] = useState<'source' | 'target'>(viewMode === 'target' ? 'target' : 'source')
  const [includeTranscript, setIncludeTranscript] = useState(false)
  const [includeSpeaker, setIncludeSpeaker] = useState(true)
  const [includeTranslation, setIncludeTranslation] = useState(viewMode === 'dual')
  const langSelectId = useId()

  function handleTxt() {
    const content = buildTxt(meeting, { lang, includeTranscript, includeSpeaker, includeTranslation })
    downloadText(exportFileName(meeting, 'txt'), content, 'text/plain;charset=utf-8')
    setOpen(false)
  }

  function handlePdf() {
    const html = buildPrintHtml(meeting, { lang, includeTranscript, includeSpeaker, includeTranslation })
    const w = window.open('', '_blank')
    if (!w) {
      alert('Pop-up diblokir browser. Izinkan pop-up untuk mencetak PDF.')
      return
    }
    w.document.write(html)
    w.document.close()
    w.focus()
    setTimeout(() => {
      w.print()
    }, 300)
    setOpen(false)
  }

  async function handleDocx() {
    await doDocx(meeting, { lang, includeTranscript, includeSpeaker, includeTranslation })
    setOpen(false)
  }

  return (
    <>
      <Button variant="primary" size="sm" onClick={() => setOpen(true)} className="shrink-0">
        <Download size={15} aria-hidden="true" />
        <span>Ekspor</span>
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Ekspor Notulensi">
        <div className="space-y-4 text-sm">
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Secara bawaan, dokumen berisi ringkasan notulensi lengkap (
            {meeting.summary
              ? 'judul saran, ringkasan, pokok bahasan, keputusan, dan tindak lanjut'
              : 'buat ringkasan di panel kanan terlebih dahulu agar isi lengkap'}
            ).
          </p>

          <div className="space-y-2.5 border-t border-b border-[var(--border)] py-3.5">
            <label className="flex items-center gap-2.5 text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={includeTranscript}
                onChange={(e) => setIncludeTranscript(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>Sertakan transkrip percakapan</span>
            </label>

            {includeTranscript && (
              <div className="pl-6 space-y-2.5 pt-1">
                <div className="flex items-center gap-2">
                  <label htmlFor={langSelectId} className="text-xs text-[var(--text-secondary)]">
                    Bahasa transkrip:
                  </label>
                  <select
                    id={langSelectId}
                    value={lang}
                    onChange={(e) => setLang(e.target.value as 'source' | 'target')}
                    className="min-h-[44px] sm:min-h-[32px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg px-2 text-xs"
                  >
                    <option value="source">Asli ({formatLangName(meeting.sourceLang)})</option>
                    <option value="target">Terjemahan ({formatLangName(meeting.targetLang)})</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={includeSpeaker}
                    onChange={(e) => setIncludeSpeaker(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  <span>Sertakan nama pembicara</span>
                </label>
                {lang !== 'target' && (
                  <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={includeTranslation}
                      onChange={(e) => setIncludeTranslation(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    <span>Sertakan terjemahan di bawah teks asli</span>
                  </label>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="text-xs text-[var(--text-secondary)]">
              Pilih format ekspor (PDF melalui dialog cetak browser):
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Button variant="secondary" onClick={handlePdf}>
                .pdf
              </Button>
              <Button variant="secondary" onClick={handleDocx}>
                .docx
              </Button>
              <Button variant="secondary" onClick={handleTxt}>
                .txt
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </>
  )
}
