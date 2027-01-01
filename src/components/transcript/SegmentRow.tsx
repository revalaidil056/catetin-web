import React, { useState, useRef, useEffect, useMemo } from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import Badge from '../ui/Badge'
import Button from '../ui/Button'
import { formatTimecode } from '../../lib/formatters'
import { normalizeSpeakerColor } from '../../lib/speakers'
import { Play, Pencil, Users, Check, RotateCcw, Plus } from 'lucide-react'
import type { SpeakerProfile } from '../../types'

interface Props {
  segment: any
  translation?: string
  highlighted: boolean
  viewMode: 'source' | 'target' | 'dual'
  speakers?: SpeakerProfile[]
  groupStart?: boolean
  onSeek: (ms: number) => void
  onUpdateText: (id: string, text: string) => void
  onUpdateSpeaker: (id: string, speaker: string) => void
  onAssignSpeaker?: (segmentId: string, speakerId: string) => void
  onAddSpeaker?: (name: string) => string
  onRenameSpeakerAll?: (speakerId: string, label: string) => void
  onVerify: (id: string) => void
  onRecheck: (id: string) => void
  onApplyGuess: (id: string) => void
  onMarkOk: (id: string) => void
  searchQuery: string
}

function highlightText(text: string, q: string) {
  if (!q) return text
  const lower = text.toLowerCase()
  const needle = q.toLowerCase()
  const idx = lower.indexOf(needle)
  if (idx === -1) return text
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-[var(--accent-highlight)] text-[var(--karaoke-fg)] rounded px-0.5">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  )
}

function wordWeight(w: string) {
  let wt = Math.max(1, w.replace(/[^\w]/g, '').length || w.length)
  if (/[,.?!]$/.test(w)) wt += 4
  return wt
}

function SegmentRowInner(props: Props) {
  const {
    segment: s,
    translation,
    viewMode,
    speakers = [],
    groupStart = true,
    onSeek,
    onUpdateText,
    onUpdateSpeaker,
    onAssignSpeaker,
    onAddSpeaker,
    onRenameSpeakerAll,
    onVerify,
    onRecheck,
    onApplyGuess,
    onMarkOk,
    searchQuery
  } = props

  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(s.raw_text)
  const [speaker, setSpeaker] = useState(s.speaker)
  const [loadingRecheck, setLoadingRecheck] = useState(false)
  const [speakerOpen, setSpeakerOpen] = useState(false)
  const popRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setText(s.raw_text)
  }, [s.raw_text])

  useEffect(() => {
    setSpeaker(s.speaker)
  }, [s.speaker])

  const segmentId = s.id
  const isActive = usePlayerStore((st) => st.activeSegmentId === segmentId)
  const currentTimeMs = usePlayerStore((st) =>
    st.activeSegmentId === segmentId ? st.currentTimeMs : 0
  )

  const spIdx = speakers.findIndex((p) => p.id === s.speakerId || p.label === s.speaker)
  const prof = spIdx >= 0 ? speakers[spIdx] : undefined
  const color = normalizeSpeakerColor(prof?.color, Math.max(0, spIdx))
  const unclear = Boolean(s.is_unclear && !s.verified)
  const showUnclearBadge =
    unclear || (typeof s.confidence === 'number' && s.confidence < 75 && !s.verified)
  const isEstimated = Boolean(s.timestampEstimated)

  useEffect(() => {
    if (!speakerOpen) return
    function onDoc(e: MouseEvent) {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setSpeakerOpen(false)
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setSpeakerOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [speakerOpen])

  function saveVerify() {
    onUpdateText(s.id, text)
    if (speaker !== s.speaker) onUpdateSpeaker(s.id, speaker)
    onVerify(s.id)
    setEditing(false)
  }

  function assign(id: string) {
    if (onAssignSpeaker) onAssignSpeaker(s.id, id)
    setSpeakerOpen(false)
  }

  function addNew() {
    const name = prompt('Nama pembicara baru:')
    if (!name || !name.trim() || !onAddSpeaker) return
    const id = onAddSpeaker(name.trim())
    assign(id)
  }

  function renameAll() {
    if (!prof || !onRenameSpeakerAll) return
    const name = prompt('Ubah nama pembicara ini di semua baris:', prof.label)
    if (!name || !name.trim()) return
    onRenameSpeakerAll(prof.id, name.trim())
    setSpeakerOpen(false)
  }

  const displayText = viewMode === 'target' && translation ? translation : s.raw_text
  const words = useMemo(() => String(displayText || '').split(/\s+/).filter(Boolean), [displayText])
  const weights = useMemo(() => words.map(wordWeight), [words])
  const totalWeight = useMemo(() => weights.reduce((a, b) => a + b, 0) || 1, [weights])

  const progress = isActive
    ? Math.min(1, Math.max(0, (currentTimeMs - s.start_ms) / Math.max(1, s.end_ms - s.start_ms)))
    : 0

  let currentWordIdx = -1
  if (isActive && words.length > 0) {
    const target = progress * totalWeight
    let cum = 0
    for (let i = 0; i < words.length; i++) {
      if (target >= cum && target < cum + weights[i]) {
        currentWordIdx = i
        break
      }
      cum += weights[i]
    }
    if (currentWordIdx === -1 && progress >= 1) currentWordIdx = words.length - 1
  }

  const disableKaraoke = editing || Boolean(searchQuery)

  function seekWord(i: number) {
    const cumBefore = weights.slice(0, i).reduce((a, b) => a + b, 0)
    const ms = s.start_ms + Math.round((cumBefore / totalWeight) * (s.end_ms - s.start_ms))
    onSeek(ms)
  }

  return (
    <article
      data-seg={s.id}
      className={`group relative rounded-lg transition-colors duration-150 ${
        groupStart
          ? 'mt-4 pt-3 border-t border-[var(--border)] first:mt-0 first:border-t-0 first:pt-1'
          : 'mt-1'
      }`}
      style={{
        maxWidth: '74ch',
        background: isActive ? 'var(--accent-soft)' : 'transparent',
        borderLeft: isActive ? `3px solid ${color}` : '3px solid transparent'
      }}
    >
      <div className="flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-4 px-3 py-2">
        {/* Kolom timecode tabular stabil */}
        <button
          type="button"
          onClick={() => onSeek(s.start_ms)}
          className={`shrink-0 w-fit sm:w-14 text-left font-mono tabular text-xs sm:mt-1 rounded px-1 -mx-1 transition-colors ${
            isActive
              ? 'text-[var(--accent-text)] font-semibold'
              : 'text-[var(--text-muted)] hover:text-[var(--accent-text)]'
          }`}
          title={
            isEstimated
              ? 'Waktu segmen merupakan perkiraan'
              : `Putar mulai ${formatTimecode(s.start_ms)}`
          }
          aria-label={`Putar dari ${formatTimecode(s.start_ms)}`}
        >
          {isEstimated ? '~' : ''}
          {formatTimecode(s.start_ms)}
        </button>

        <div className="flex-1 min-w-0">
          {(groupStart || showUnclearBadge || s.verified || editing) && (
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <div className="relative" ref={popRef}>
                {editing ? (
                  <input
                    value={speaker}
                    onChange={(e) => setSpeaker(e.target.value)}
                    aria-label="Nama pembicara"
                    className="min-h-[40px] sm:min-h-[30px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-strong)] px-2 rounded-lg text-xs font-medium"
                  />
                ) : (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] rounded transition-colors"
                    onClick={() => setSpeakerOpen((v) => !v)}
                    aria-expanded={speakerOpen}
                    aria-haspopup="menu"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: color }}
                      aria-hidden="true"
                    />
                    <span>{s.speaker}</span>
                  </button>
                )}

                {speakerOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 z-40 mt-1.5 w-60 bg-[var(--bg-canvas)] border border-[var(--border)] rounded-xl p-2 space-y-1"
                    style={{ boxShadow: 'var(--overlay-shadow)' }}
                  >
                    <div className="px-2 py-1 text-xs font-medium text-[var(--text-secondary)]">
                      Ganti pembicara baris ini
                    </div>
                    <div className="max-h-44 overflow-y-auto space-y-0.5">
                      {speakers.map((sp, i) => (
                        <button
                          key={sp.id}
                          type="button"
                          role="menuitem"
                          onClick={() => assign(sp.id)}
                          className="w-full min-h-[40px] sm:min-h-[32px] text-left px-2 rounded-lg hover:bg-[var(--bg-muted)] text-sm text-[var(--text-primary)] flex items-center gap-2 transition-colors"
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ background: normalizeSpeakerColor(sp.color, i) }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{sp.label}</span>
                        </button>
                      ))}
                    </div>
                    <div className="pt-1.5 mt-1 border-t border-[var(--border)] flex flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={addNew}
                        className="w-full min-h-[40px] sm:min-h-[32px] text-left px-2 rounded-lg hover:bg-[var(--bg-muted)] text-xs text-[var(--accent-text)] font-medium inline-flex items-center gap-1.5"
                      >
                        <Plus size={13} aria-hidden="true" />
                        <span>Tambah pembicara baru</span>
                      </button>
                      {prof && (
                        <button
                          type="button"
                          onClick={renameAll}
                          className="w-full min-h-[40px] sm:min-h-[32px] text-left px-2 rounded-lg hover:bg-[var(--bg-muted)] text-xs text-[var(--text-secondary)]"
                        >
                          Ubah nama ini di semua baris
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {showUnclearBadge && (
                <Badge
                  color="amber"
                  title="Perkiraan kejelasan teks dari audio (bukan akurasi identitas pembicara)"
                >
                  Perlu cek
                </Badge>
              )}

              {s.verified && !unclear && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--status-success-text)]">
                  <Check size={12} aria-hidden="true" />
                  <span>Terverifikasi</span>
                </span>
              )}

              <div className="ml-auto flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => onSeek(s.start_ms)}
                  className="min-h-[36px] min-w-[36px] sm:min-h-[28px] sm:min-w-[28px] inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                  title="Putar segmen ini"
                  aria-label="Putar segmen ini"
                >
                  <Play size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setSpeakerOpen((v) => !v)}
                  className="min-h-[36px] min-w-[36px] sm:min-h-[28px] sm:min-w-[28px] inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                  title="Ganti pembicara"
                  aria-label="Ganti pembicara"
                >
                  <Users size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="min-h-[36px] min-w-[36px] sm:min-h-[28px] sm:min-w-[28px] inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                  title="Sunting teks segmen"
                  aria-label="Sunting teks segmen"
                >
                  <Pencil size={13} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {editing ? (
            <div className="space-y-2 pt-1">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.ctrlKey && e.key === 'Enter') {
                    e.preventDefault()
                    saveVerify()
                  }
                  if (e.key === 'Escape') {
                    setEditing(false)
                    setText(s.raw_text)
                    setSpeaker(s.speaker)
                  }
                }}
                aria-label="Sunting isi transkrip"
                className="w-full bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg p-2.5 text-[15px] leading-relaxed"
                rows={3}
              />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={saveVerify}>
                  Simpan dan Verifikasi
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditing(false)
                    setText(s.raw_text)
                    setSpeaker(s.speaker)
                  }}
                >
                  Batal
                </Button>
                <span className="text-xs text-[var(--text-muted)] self-center hidden sm:inline">
                  Ctrl+Enter untuk simpan
                </span>
              </div>
            </div>
          ) : (
            <p
              className={`text-[15px] leading-[1.7] text-[var(--text-primary)] ${
                unclear ? 'underline decoration-dashed underline-offset-4 decoration-[#D97706]' : ''
              }`}
              onDoubleClick={() => setEditing(true)}
            >
              {disableKaraoke ? (
                highlightText(displayText, searchQuery)
              ) : isActive ? (
                words.map((w, i) => {
                  const isCurrent = i === currentWordIdx
                  const isFuture = i > currentWordIdx
                  const cls = isCurrent
                    ? 'bg-[var(--accent-highlight)] text-[var(--karaoke-fg)] rounded px-1 font-medium'
                    : isFuture
                      ? 'text-[var(--text-muted)]'
                      : 'text-[var(--text-primary)]'
                  return (
                    <span key={i}>
                      <button
                        type="button"
                        onClick={() => seekWord(i)}
                        className={`inline text-left p-0 m-0 border-0 bg-transparent align-baseline transition-colors duration-100 hover:underline ${cls}`}
                        title="Lompat ke kata ini"
                      >
                        {w}
                      </button>
                      {i < words.length - 1 ? ' ' : ''}
                    </span>
                  )
                })
              ) : (
                highlightText(displayText, searchQuery)
              )}
            </p>
          )}

          {viewMode === 'dual' && translation && (
            <p className="mt-1.5 text-sm text-[var(--text-secondary)] italic leading-relaxed">
              {highlightText(translation, searchQuery)}
            </p>
          )}

          {unclear && !editing && (
            <div className="flex flex-wrap items-center gap-1.5 mt-2.5 pt-2 border-t border-[var(--border)]">
              <Button size="sm" variant="ghost" onClick={() => onSeek(s.start_ms)}>
                <RotateCcw size={13} aria-hidden="true" />
                <span>Putar 0.75x</span>
              </Button>
              {s.unclear_guess && (
                <Button size="sm" variant="secondary" onClick={() => onApplyGuess(s.id)}>
                  Terapkan Perkiraan
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                disabled={loadingRecheck}
                onClick={async () => {
                  setLoadingRecheck(true)
                  try {
                    await onRecheck(s.id)
                  } finally {
                    setLoadingRecheck(false)
                  }
                }}
              >
                {loadingRecheck ? 'Memeriksa...' : 'Cek Ulang AI'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onMarkOk(s.id)}>
                <Check size={13} aria-hidden="true" />
                <span>Tandai OK</span>
              </Button>
            </div>
          )}

          {isActive && (
            <div className="mt-2.5 h-[2px] w-full bg-[var(--border)] rounded overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${Math.round(progress * 100)}%`,
                  background: color,
                  transition: 'width 100ms linear'
                }}
              />
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

const SegmentRow = React.memo(SegmentRowInner)
export default SegmentRow
