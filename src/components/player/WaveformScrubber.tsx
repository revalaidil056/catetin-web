import React, { useEffect, useRef } from 'react'
import WaveSurfer from 'wavesurfer.js'
import { useAppStore } from '../../stores/appStore'
import { formatTimecode } from '../../lib/formatters'
import { normalizeSpeakerColor } from '../../lib/speakers'

interface Seg {
  id: string
  start_ms: number
  end_ms: number
  is_unclear?: boolean
  verified?: boolean
  speakerId?: string
  speaker?: string
}

interface Sp {
  id: string
  label: string
  color: string
}

interface Props {
  audioUrl: string | null
  currentTimeMs: number
  onSeek: (ms: number) => void
  unclearPositions?: number[]
  segments?: Seg[]
  speakers?: Sp[]
  durationMs?: number
}

export default function WaveformScrubber({
  audioUrl,
  currentTimeMs,
  onSeek,
  unclearPositions = [],
  segments = [],
  speakers = [],
  durationMs = 0
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const wsRef = useRef<WaveSurfer | null>(null)
  const theme = useAppStore((s) => s.theme)

  useEffect(() => {
    if (!containerRef.current || !audioUrl) return
    const isDark = theme === 'dark'
    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: isDark ? '#334155' : '#CBD5E1',
      progressColor: isDark ? '#3B82F6' : '#2563EB',
      cursorColor: isDark ? '#F8FAFC' : '#0F172A',
      height: 30,
      barWidth: 2,
      barGap: 2,
      barRadius: 2
    })
    ws.load(audioUrl)
    ws.on('seeking', () => {
      onSeek(ws.getCurrentTime() * 1000)
    })
    wsRef.current = ws
    return () => {
      ws.destroy()
      wsRef.current = null
    }
  }, [audioUrl, theme])

  const dur = Math.max(1, durationMs || 1)
  const progressPct = Math.min(100, Math.max(0, (currentTimeMs / dur) * 100))

  const spkColor = (seg: Seg) => {
    const idx = speakers.findIndex((x) => x.id === seg.speakerId || x.label === seg.speaker)
    const p = idx >= 0 ? speakers[idx] : undefined
    return normalizeSpeakerColor(p?.color, Math.max(0, idx))
  }

  function handleStripClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    onSeek(ratio * dur)
  }

  return (
    <div className="w-full space-y-1.5">
      {/* Strip timeline warna pembicara yang terhubung 1:1 dengan naskah transkrip */}
      <div
        className="relative h-2 w-full rounded bg-[var(--bg-muted)] overflow-hidden cursor-pointer"
        onClick={handleStripClick}
        title="Klik untuk melompat ke posisi waktu pada rekaman"
      >
        {segments.map((seg) => {
          const left = (seg.start_ms / dur) * 100
          const width = Math.max(0.6, ((seg.end_ms - seg.start_ms) / dur) * 100)
          const active = currentTimeMs >= seg.start_ms && currentTimeMs < seg.end_ms
          return (
            <div
              key={seg.id}
              className="absolute top-0 h-full transition-opacity duration-150"
              style={{
                left: `${left}%`,
                width: `${width}%`,
                background: spkColor(seg),
                opacity: active ? 1 : 0.45
              }}
              title={`${seg.speaker || 'Pembicara'} (${formatTimecode(seg.start_ms)})`}
            />
          )
        })}
        {unclearPositions.map((ms, i) => (
          <div
            key={i}
            className="absolute top-0 h-full w-[2px] bg-[#D97706]"
            style={{ left: `${Math.min(99.5, (ms / dur) * 100)}%` }}
            title={`Perlu cek pada ${formatTimecode(ms)}`}
          />
        ))}
        <div
          className="absolute top-0 h-full w-[2px] bg-[var(--text-primary)] pointer-events-none"
          style={{ left: `${progressPct}%` }}
        />
      </div>

      {audioUrl && <div ref={containerRef} className="w-full" />}
    </div>
  )
}
