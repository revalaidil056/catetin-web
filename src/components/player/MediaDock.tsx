import React from 'react'
import { usePlayerStore } from '../../stores/playerStore'
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  PictureInPicture,
  RotateCcw,
  AlignLeft
} from 'lucide-react'
import SpeedControl from './SpeedControl'
import WaveformScrubber from './WaveformScrubber'
import { formatTimecode } from '../../lib/formatters'

interface Props {
  audioUrl: string | null
  durationMs: number
  playbackRate: number
  onPlayPause: () => void
  onSeek: (ms: number) => void
  onRateChange: (r: number) => void
  onLoopToggle: () => void
  loopActive: boolean
  isVideo: boolean
  onPipToggle: () => void
  unclearPositions?: number[]
  segments?: any[]
  speakers?: any[]
  onFollowToggle?: () => void
  followActive?: boolean
  onRepeatSegment?: () => void
}

export default function MediaDock({
  audioUrl,
  durationMs,
  playbackRate,
  onPlayPause,
  onSeek,
  onRateChange,
  onLoopToggle,
  loopActive,
  isVideo,
  onPipToggle,
  unclearPositions,
  segments,
  speakers,
  onFollowToggle,
  followActive,
  onRepeatSegment
}: Props) {
  const isPlaying = usePlayerStore((s) => s.isPlaying)
  const currentTimeMs = usePlayerStore((s) => s.currentTimeMs)
  const autoScroll = usePlayerStore((s) => s.autoScroll)
  const setAutoScroll = usePlayerStore((s) => s.setAutoScroll)

  function handleFollow() {
    if (onFollowToggle) onFollowToggle()
    else setAutoScroll(!autoScroll)
  }

  const follow = followActive ?? autoScroll

  return (
    <footer className="shrink-0 bg-[var(--bg-canvas)] border-t border-[var(--border)] px-3 sm:px-5 py-2.5 z-40">
      <div className="max-w-6xl mx-auto space-y-2">
        <WaveformScrubber
          audioUrl={audioUrl}
          currentTimeMs={currentTimeMs}
          onSeek={onSeek}
          unclearPositions={unclearPositions}
          segments={segments}
          speakers={speakers}
          durationMs={durationMs}
        />

        <div className="flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onSeek(Math.max(0, currentTimeMs - 3000))}
              className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors"
              title="Mundur 3 detik"
              aria-label="Mundur 3 detik"
            >
              <SkipBack size={16} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onPlayPause}
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors"
              title={isPlaying ? 'Jeda (Spasi)' : 'Putar (Spasi)'}
              aria-label={isPlaying ? 'Jeda rekaman' : 'Putar rekaman'}
            >
              {isPlaying ? (
                <Pause size={16} aria-hidden="true" />
              ) : (
                <Play size={16} className="translate-x-[1px]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onSeek(Math.min(durationMs, currentTimeMs + 3000))}
              className="min-h-[44px] min-w-[44px] sm:min-h-[34px] sm:min-w-[34px] inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors"
              title="Maju 3 detik"
              aria-label="Maju 3 detik"
            >
              <SkipForward size={16} aria-hidden="true" />
            </button>

            <span className="ml-1.5 font-mono tabular text-xs text-[var(--text-secondary)] whitespace-nowrap">
              {formatTimecode(currentTimeMs)} / {formatTimecode(durationMs)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <SpeedControl value={playbackRate} onChange={onRateChange} />

            <button
              type="button"
              onClick={onLoopToggle}
              aria-pressed={loopActive}
              className={`min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded-lg border transition-colors ${
                loopActive
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
              }`}
              title="Ulangi rentang segmen aktif"
              aria-label="Ulangi rentang segmen aktif"
            >
              <Repeat size={15} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onRepeatSegment || onLoopToggle}
              className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors"
              title="Putar ulang segmen ini"
              aria-label="Putar ulang segmen ini"
            >
              <RotateCcw size={15} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleFollow}
              aria-pressed={follow}
              className={`min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded-lg border transition-colors ${
                follow
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)]'
              }`}
              title={follow ? 'Ikuti teks aktif' : 'Ikuti teks nonaktif'}
              aria-label="Ikuti teks saat audio diputar"
            >
              <AlignLeft size={15} aria-hidden="true" />
            </button>

            {isVideo && (
              <button
                type="button"
                onClick={onPipToggle}
                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors"
                title="Pratinjau video PiP"
                aria-label="Tampilkan atau sembunyikan pratinjau video"
              >
                <PictureInPicture size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  )
}
