import React, { useEffect, useRef, useState } from 'react'
import SegmentRow from './SegmentRow'
import Button from '../ui/Button'
import { usePlayerStore } from '../../stores/playerStore'
import { translationKey } from '../../lib/formatters'

interface Props {
  segments: any[]
  translations: any
  viewMode: 'source' | 'target' | 'dual'
  tone: string
  targetLang: string
  highlightedId: string | null
  searchQuery: string
  speakers?: any[]
  statusFilter?: 'all' | 'unclear'
  speakerFilter?: string
  followSignal?: number
  onResetFilters?: () => void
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
}

export default function TranscriptList(props: Props) {
  const { segments, translations, viewMode, tone, targetLang } = props
  const key = translationKey(targetLang, tone)
  const map = (translations && translations[key]) || {}
  const autoScroll = usePlayerStore((s) => s.autoScroll)
  const activeSegmentId = usePlayerStore((s) => s.activeSegmentId)
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const containerRef = useRef<HTMLDivElement>(null)
  const [userScrolledAway, setUserScrolledAway] = useState(false)
  const [showReturn, setShowReturn] = useState(false)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    function onScroll() {
      if (!el) return
      const activeEl = activeSegmentId ? el.querySelector(`[data-seg="${activeSegmentId}"]`) : null
      if (!activeEl) return
      const rect = (activeEl as HTMLElement).getBoundingClientRect()
      const crect = el.getBoundingClientRect()
      const inView = rect.top >= crect.top && rect.bottom <= crect.bottom
      if (!inView && isPlaying) {
        setUserScrolledAway(true)
        setShowReturn(true)
      }
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [activeSegmentId, isPlaying])

  useEffect(() => {
    if (!props.followSignal) return
    const el = containerRef.current
    if (!el || !activeSegmentId) return
    const activeEl = el.querySelector(`[data-seg="${activeSegmentId}"]`) as HTMLElement | null
    if (activeEl) activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setUserScrolledAway(false)
    setShowReturn(false)
  }, [props.followSignal, activeSegmentId])

  useEffect(() => {
    if (!autoScroll || userScrolledAway || !activeSegmentId) return
    const el = containerRef.current
    if (!el) return
    const activeEl = el.querySelector(`[data-seg="${activeSegmentId}"]`) as HTMLElement | null
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [activeSegmentId, autoScroll, userScrolledAway])

  function returnToPlay() {
    setUserScrolledAway(false)
    setShowReturn(false)
    const el = containerRef.current
    if (!el || !activeSegmentId) return
    const activeEl = el.querySelector(`[data-seg="${activeSegmentId}"]`) as HTMLElement | null
    if (activeEl) activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const hasFilter =
    Boolean(props.searchQuery) ||
    props.statusFilter !== 'all' ||
    Boolean(props.speakerFilter && props.speakerFilter !== 'all')

  let prevSpeaker: string | null = null

  return (
    <div
      ref={containerRef}
      className="flex-1 min-h-0 overflow-y-auto bg-[var(--bg-canvas)] px-4 sm:px-8 py-5 pb-20 relative"
    >
      <div className="mx-auto max-w-[74ch]">
        {segments.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm text-[var(--text-secondary)]">
              {hasFilter
                ? 'Tidak ada baris transkrip yang cocok dengan filter saat ini.'
                : 'Belum ada transkrip pada rapat ini.'}
            </p>
            {hasFilter && props.onResetFilters && (
              <Button size="sm" variant="secondary" onClick={props.onResetFilters}>
                Reset filter
              </Button>
            )}
          </div>
        ) : (
          segments.map((s, idx) => {
            const currentKey = s.speakerId || s.speaker
            const groupStart =
              idx === 0 ||
              currentKey !== prevSpeaker ||
              Boolean(s.is_unclear && !s.verified) !==
                Boolean(segments[idx - 1]?.is_unclear && !segments[idx - 1]?.verified)
            prevSpeaker = currentKey
            return (
              <SegmentRow
                key={s.id}
                segment={s}
                translation={map[s.id]}
                highlighted={props.highlightedId === s.id}
                viewMode={viewMode}
                speakers={props.speakers}
                groupStart={groupStart}
                searchQuery={props.searchQuery}
                onSeek={props.onSeek}
                onUpdateText={props.onUpdateText}
                onUpdateSpeaker={props.onUpdateSpeaker}
                onAssignSpeaker={props.onAssignSpeaker}
                onAddSpeaker={props.onAddSpeaker}
                onRenameSpeakerAll={props.onRenameSpeakerAll}
                onVerify={props.onVerify}
                onRecheck={props.onRecheck}
                onApplyGuess={props.onApplyGuess}
                onMarkOk={props.onMarkOk}
              />
            )
          })
        )}
      </div>

      {showReturn && (
        <button
          type="button"
          onClick={returnToPlay}
          className="fixed bottom-28 left-1/2 -translate-x-1/2 z-40 min-h-[44px] sm:min-h-[36px] px-4 rounded-full bg-[var(--bg-canvas)] text-[var(--accent-text)] border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-subtle)] transition-colors"
          style={{ boxShadow: 'var(--overlay-shadow)' }}
        >
          Kembali ke posisi putar
        </button>
      )}
    </div>
  )
}
