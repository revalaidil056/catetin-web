import React, { useState, useEffect, useRef, useMemo } from 'react'
import ToastContainer from '../../components/ui/Toast'
import MediaDock from '../../components/player/MediaDock'
import VideoPreviewPiP from '../../components/player/VideoPreviewPiP'
import TranscriptList from '../../components/transcript/TranscriptList'
import SummaryPanel from '../../components/minutes/SummaryPanel'
import UnclearQueuePanel from '../../components/minutes/UnclearQueuePanel'
import ExportMenu from '../../components/minutes/ExportMenu'
import SettingsByokModal from '../../components/modals/SettingsByokModal'
import ThemeToggle from '../../components/layout/ThemeToggle'
import CatetinLogo from '../../components/ui/CatetinLogo'
import Button from '../../components/ui/Button'
import Select from '../../components/ui/Select'
import SegmentedPill from '../../components/ui/SegmentedPill'
import Badge from '../../components/ui/Badge'
import { useAppStore } from '../../stores/appStore'
import { usePlayerStore } from '../../stores/playerStore'
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts'
import { db } from '../../lib/db'
import TurnstileWidget from '../../components/ui/TurnstileWidget'
import type { TurnstileWidgetHandle } from '../../components/ui/TurnstileWidget'
import { apiFetch } from '../../api/client'
import { formatTimecode, translationKey } from '../../lib/formatters'
import { sliceAudioSnippet } from '../../lib/audioProcessor'
import { ensureSpeakers, SPEAKER_PALETTE, normalizeSpeakerColor } from '../../lib/speakers'
import type { Meeting, Segment, Tone, SpeakerProfile } from '../../types'
import { useRecorder } from '../../hooks/useRecorder'
import {
  ArrowLeft,
  Settings,
  Search,
  PanelRight,
  X,
  ArrowLeftRight,
  Play,
  Upload,
  Mic,
  Square,
  Trash2,
  Check
} from 'lucide-react'

interface Props {
  meetingId: string
  onBack: () => void
}

const SOURCE_LANG_OPTIONS = [
  { value: 'auto', label: 'Otomatis' },
  { value: 'id', label: 'Indonesia' },
  { value: 'en', label: 'Inggris' },
  { value: 'ja', label: 'Jepang' },
  { value: 'ko', label: 'Korea' },
  { value: 'zh', label: 'Mandarin' },
  { value: 'ar', label: 'Arab' },
  { value: 'su', label: 'Sunda' },
  { value: 'jv', label: 'Jawa' },
  { value: 'fr', label: 'Prancis' },
  { value: 'de', label: 'Jerman' },
  { value: 'es', label: 'Spanyol' }
]

const TARGET_LANG_OPTIONS = SOURCE_LANG_OPTIONS.slice(1).map((o) => ({
  value: o.label,
  label: o.label
}))

export default function StudioPage({ meetingId, onBack }: Props) {
  const toast = useAppStore((s) => s.toast)
  const byokKey = useAppStore((s) => s.byokKey)
  const theme = useAppStore((s) => s.theme)
  const [turnstileRequired, setTurnstileRequired] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState('')
  const turnstileWidgetRef = useRef<TurnstileWidgetHandle | null>(null)
  const [securityModalOpen, setSecurityModalOpen] = useState(false)
  const [securityStatus, setSecurityStatus] = useState<'verifying' | 'interactive' | 'error'>('verifying')
  const [securityError, setSecurityError] = useState<string | null>(null)
  const verifyResolverRef = useRef<((token: string) => void) | null>(null)
  const verifyRejecterRef = useRef<((err: Error) => void) | null>(null)
  const verifyPromiseRef = useRef<Promise<string> | null>(null)
  const verifyTimerRef = useRef<number | null>(null)

  const [meeting, setMeeting] = useState<Meeting | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'source' | 'target' | 'dual'>('source')
  const [tone, setTone] = useState<Tone>('rapi')
  const [targetLang, setTargetLang] = useState('Indonesia')
  const [sourceLang, setSourceLang] = useState('auto')
  const [statusFilter, setStatusFilter] = useState<'all' | 'unclear'>('all')
  const [speakerFilter, setSpeakerFilter] = useState<string>('all')
  const [railOpen, setRailOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  )
  const [hasServerKey, setHasServerKey] = useState(false)
  const [followSignal, setFollowSignal] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [railTab, setRailTab] = useState<'summary' | 'speakers' | 'queue'>('summary')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [translating, setTranslating] = useState(false)
  const [summarizing, setSummarizing] = useState(false)
  const [reidentifying, setReidentifying] = useState(false)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null)
  const [isVideo, setIsVideo] = useState(false)
  const [showPip, setShowPip] = useState(false)
  const [sampleTargetId, setSampleTargetId] = useState<string | null>(null)
  const [qualityMode, setQualityMode] = useState<'fast' | 'accurate'>('fast')
  const [accurateConfigured, setAccurateConfigured] = useState(false)
  const [newSpeakerName, setNewSpeakerName] = useState('')
  const [highlightedId, setHighlightedId] = useState<string | null>(null)

  const recorder = useRecorder()
  const audioRef = useRef<HTMLAudioElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const simTimerRef = useRef<number | null>(null)
  const player = usePlayerStore()

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: any) => {
        if (d?.accurateModelConfigured) setAccurateConfigured(true)
        if (d?.hasServerKey) setHasServerKey(true)
        if (d?.turnstileRequired) setTurnstileRequired(true)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!recorder.isRecording && recorder.blob && sampleTargetId) {
      setSpeakerSample(sampleTargetId, recorder.blob, 'mic')
      setSampleTargetId(null)
      toast('Sampel suara tersimpan', 'success')
    }
  }, [recorder.isRecording, recorder.blob, sampleTargetId])

  useEffect(() => {
    let activeUrl: string | null = null
    setLoadError(null)
    ;(async () => {
      try {
        const m = await db.meetings.get(meetingId)
        if (!m) {
          setLoadError('Rapat tidak ditemukan di penyimpanan browser.')
          return
        }
        const m2 = ensureSpeakers(m)
        const langMap: Record<string, string> = {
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
        if (langMap[String(m2.targetLang).toLowerCase()]) {
          m2.targetLang = langMap[String(m2.targetLang).toLowerCase()]
        }
        if (langMap[String(m2.sourceLang).toLowerCase()]) {
          m2.sourceLang = langMap[String(m2.sourceLang).toLowerCase()]
        }
        if (m2.translations) {
          const migrated: Record<string, any> = {}
          for (const [k, v] of Object.entries(m2.translations)) {
            const [langPart, tonePart] = k.split('|')
            const newLang = langMap[String(langPart).toLowerCase()] || langPart
            migrated[`${newLang.toLowerCase()}|${tonePart}`] = v
          }
          m2.translations = migrated
        }
        if (m2 !== m) await db.meetings.put(m2)
        setMeeting(m2)
        setTone(m2.tone)
        setTargetLang(m2.targetLang)
        setSourceLang(m2.sourceLang)
        if (m2.mediaBlobId) {
          const row = await db.mediaBlobs.get(m2.mediaBlobId)
          if (row) {
            const url = URL.createObjectURL(row.blob)
            activeUrl = url
            setAudioUrl(url)
            setIsVideo((row.type || '').startsWith('video/') || /\.(mp4|mov|mkv|webm)$/i.test(row.name))
            try {
              const ctx = new AudioContext()
              const buf = await ctx.decodeAudioData(await row.blob.arrayBuffer())
              await ctx.close()
              setAudioBuffer(buf)
            } catch {}
          }
        }
      } catch (e: any) {
        setLoadError(e?.message || 'Gagal membuka data rapat.')
      }
    })()

    return () => {
      if (activeUrl) URL.revokeObjectURL(activeUrl)
      if (simTimerRef.current) {
        clearInterval(simTimerRef.current)
        simTimerRef.current = null
      }
    }
  }, [meetingId])

  useEffect(() => {
    const audio = audioRef.current
    if (audio) audio.playbackRate = player.playbackRate
  }, [player.playbackRate])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    let raf = 0
    const tick = () => {
      if (!audio.paused) {
        const ms = audio.currentTime * 1000
        player.setCurrentTimeMs(ms)
        const seg = meeting?.segments.find((s) => ms >= s.start_ms && ms < s.end_ms)
        setHighlightedId(seg?.id || null)
        player.setActiveSegmentId(seg?.id || null)
        if (player.loopRange && (ms < player.loopRange.startMs || ms > player.loopRange.endMs)) {
          audio.currentTime = player.loopRange.startMs / 1000
        }
      }
      raf = requestAnimationFrame(tick)
    }
    const onPlay = () => {
      player.setIsPlaying(true)
      if (!raf) raf = requestAnimationFrame(tick)
    }
    const onPause = () => {
      player.setIsPlaying(false)
    }
    const onTime = () => {
      const ms = audio.currentTime * 1000
      player.setCurrentTimeMs(ms)
      const seg = meeting?.segments.find((s) => ms >= s.start_ms && ms < s.end_ms)
      setHighlightedId(seg?.id || null)
      player.setActiveSegmentId(seg?.id || null)
    }
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('timeupdate', onTime)
    raf = requestAnimationFrame(tick)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('timeupdate', onTime)
    }
  }, [meeting, player.loopRange])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && railOpen && window.innerWidth < 1024 && !settingsOpen) {
        setRailOpen(false)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [railOpen, settingsOpen])

  function togglePlay() {
    const audio = audioRef.current
    if (audio && audioUrl) {
      if (audio.paused) audio.play()
      else audio.pause()
      return
    }
    if (player.isPlaying) {
      player.setIsPlaying(false)
      if (simTimerRef.current) {
        clearInterval(simTimerRef.current)
        simTimerRef.current = null
      }
    } else {
      player.setIsPlaying(true)
      let last = performance.now()
      simTimerRef.current = window.setInterval(() => {
        const now = performance.now()
        const dt = (now - last) * usePlayerStore.getState().playbackRate
        last = now
        const cur = usePlayerStore.getState().currentTimeMs
        const next = cur + dt
        const dur = meeting?.durationMs || 0
        const ms = dur > 0 && next >= dur ? 0 : next
        usePlayerStore.getState().setCurrentTimeMs(ms)
        const seg = meeting?.segments.find((s) => ms >= s.start_ms && ms < s.end_ms)
        setHighlightedId(seg?.id || null)
        usePlayerStore.getState().setActiveSegmentId(seg?.id || null)
      }, 50)
    }
  }

  function seek(ms: number) {
    const audio = audioRef.current
    if (audio && audioUrl) audio.currentTime = ms / 1000
    player.setCurrentTimeMs(ms)
    const seg = meeting?.segments.find((s) => ms >= s.start_ms && ms < s.end_ms)
    setHighlightedId(seg?.id || null)
    player.setActiveSegmentId(seg?.id || null)
  }

  function handleBack() {
    const audio = audioRef.current
    if (audio) {
      try {
        audio.pause()
      } catch {}
      audio.currentTime = 0
    }
    const video = videoRef.current
    if (video) {
      try {
        video.pause()
      } catch {}
      video.currentTime = 0
    }
    if (simTimerRef.current) {
      clearInterval(simTimerRef.current)
      simTimerRef.current = null
    }
    player.setIsPlaying(false)
    player.setLoopRange(null)
    setShowPip(false)
    window.location.hash = '/'
    onBack()
  }

  async function persist(m: Meeting) {
    await db.meetings.put(m)
    setMeeting({ ...m })
  }

  function assignSegmentSpeaker(segId: string, speakerId: string) {
    if (!meeting) return
    const prof = (meeting.speakers || []).find((s) => s.id === speakerId)
    const label = prof?.label || 'Pembicara 1'
    const segs = meeting.segments.map((s) => (s.id === segId ? { ...s, speakerId, speaker: label } : s))
    persist({ ...meeting, segments: segs })
  }

  function addSpeaker(name: string): string {
    if (!meeting) return ''
    const existing = meeting.speakers || []
    const ids = new Set(existing.map((s) => s.id))
    let i = existing.length + 1
    while (ids.has(`spk_${i}`)) i++
    const finalId = `spk_${i}`
    const prof: SpeakerProfile = {
      id: finalId,
      label: name,
      color: SPEAKER_PALETTE[existing.length % SPEAKER_PALETTE.length],
      nameSource: 'manual'
    }
    persist({ ...meeting, speakers: [...existing, prof] })
    return finalId
  }

  function renameSpeakerAll(speakerId: string, label: string) {
    if (!meeting) return
    const newSpeakers = (meeting.speakers || []).map((s) =>
      s.id === speakerId ? { ...s, label, nameSource: 'manual' as const } : s
    )
    const segs = meeting.segments.map((s) => (s.speakerId === speakerId ? { ...s, speaker: label } : s))
    persist({ ...meeting, speakers: newSpeakers, segments: segs })
  }

  function swapSpeakers(aId: string, bId: string, fromMs?: number) {
    if (!meeting || aId === bId) return
    const aProf = (meeting.speakers || []).find((s) => s.id === aId)
    const bProf = (meeting.speakers || []).find((s) => s.id === bId)
    if (!aProf || !bProf) return
    const threshold = fromMs ?? 0
    const segs = meeting.segments.map((s) => {
      if (s.start_ms < threshold) return s
      if (s.speakerId === aId) return { ...s, speakerId: bId, speaker: bProf.label }
      if (s.speakerId === bId) return { ...s, speakerId: aId, speaker: aProf.label }
      return s
    })
    persist({ ...meeting, segments: segs })
    toast('Pembicara ditukar', 'success')
  }

  function mergeSpeakers(sourceId: string, targetId: string) {
    if (!meeting || sourceId === targetId) return
    const target = (meeting.speakers || []).find((s) => s.id === targetId)
    if (!target) return
    const segs = meeting.segments.map((s) =>
      s.speakerId === sourceId ? { ...s, speakerId: targetId, speaker: target.label } : s
    )
    const newSpeakers = (meeting.speakers || []).filter((s) => s.id !== sourceId)
    persist({ ...meeting, speakers: newSpeakers, segments: segs })
    toast('Pembicara digabung', 'success')
  }

  function applySuggestedName(speakerId: string) {
    if (!meeting) return
    const prof = (meeting.speakers || []).find((s) => s.id === speakerId)
    if (!prof || !prof.suggestedName) return
    const newLabel = prof.suggestedName
    const newSpeakers = (meeting.speakers || []).map((s) =>
      s.id === speakerId ? { ...s, label: newLabel, nameSource: 'intro_audio' as const } : s
    )
    const segs = meeting.segments.map((s) => (s.speakerId === speakerId ? { ...s, speaker: newLabel } : s))
    persist({ ...meeting, speakers: newSpeakers, segments: segs })
    toast(`Nama diubah ke ${newLabel}`, 'success')
  }

  function applyAllSuggestions() {
    if (!meeting) return
    let m = { ...meeting }
    for (const prof of meeting.speakers || []) {
      if (prof.suggestedName && prof.suggestedName !== prof.label) {
        const newLabel = prof.suggestedName
        m = {
          ...m,
          speakers: (m.speakers || []).map((s) =>
            s.id === prof.id ? { ...s, label: newLabel, nameSource: 'intro_audio' as const } : s
          ),
          segments: m.segments.map((s) => (s.speakerId === prof.id ? { ...s, speaker: newLabel } : s))
        }
      }
    }
    persist(m)
    toast('Semua saran nama diterapkan', 'success')
  }

  function setSpeakerSample(speakerId: string, blob: Blob, source: 'mic' | 'upload' | 'segment') {
    if (!meeting) return
    const newSpeakers = (meeting.speakers || []).map((s) =>
      s.id === speakerId ? { ...s, sampleBlob: blob, sampleSource: source } : s
    )
    persist({ ...meeting, speakers: newSpeakers })
  }

  async function takeSampleFromSegment(speakerId: string, seg: Segment) {
    if (!audioBuffer) {
      toast('Tidak ada file media lokal untuk mengambil sampel', 'error')
      return
    }
    try {
      const blob = await sliceAudioSnippet(audioBuffer, seg.start_ms, seg.end_ms, 1000)
      setSpeakerSample(speakerId, blob, 'segment')
      toast('Sampel suara diambil dari segmen', 'success')
    } catch (e: any) {
      toast(e?.message || 'Gagal mengambil sampel suara', 'error')
    }
  }

  function requestTurnstileToken(): Promise<string> {
    if (!turnstileRequired || !!byokKey) return Promise.resolve('')
    if (verifyPromiseRef.current) return verifyPromiseRef.current

    setSecurityError(null)
    setSecurityStatus('verifying')
    setSecurityModalOpen(true)

    const promise = new Promise<string>((resolve, reject) => {
      verifyResolverRef.current = (token: string) => {
        if (verifyTimerRef.current) {
          window.clearTimeout(verifyTimerRef.current)
          verifyTimerRef.current = null
        }
        verifyResolverRef.current = null
        verifyRejecterRef.current = null
        verifyPromiseRef.current = null
        setSecurityModalOpen(false)
        resolve(token)
      }
      verifyRejecterRef.current = (err: Error) => {
        if (verifyTimerRef.current) {
          window.clearTimeout(verifyTimerRef.current)
          verifyTimerRef.current = null
        }
        verifyResolverRef.current = null
        verifyRejecterRef.current = null
        verifyPromiseRef.current = null
        setSecurityStatus('error')
        setSecurityError(err.message)
        reject(err)
      }

      verifyTimerRef.current = window.setTimeout(() => {
        const rej = verifyRejecterRef.current
        verifyResolverRef.current = null
        verifyRejecterRef.current = null
        verifyPromiseRef.current = null
        setSecurityStatus('error')
        setSecurityError('Verifikasi Turnstile kedaluwarsa. Silakan ulangi verifikasi.')
        rej?.(new Error('Verifikasi Turnstile kedaluwarsa. Silakan ulangi verifikasi.'))
      }, 30000)
    })

    verifyPromiseRef.current = promise
    return promise
  }

  async function reidentifySpeakers() {
    if (!meeting || !meeting.mediaBlobId) {
      toast('Tidak ada rekaman media untuk pencocokan ulang', 'error')
      return
    }
    const row = await db.mediaBlobs.get(meeting.mediaBlobId)
    if (!row) {
      toast('Rekaman media tidak ditemukan di browser', 'error')
      return
    }
    setReidentifying(true)
    try {
      const ctx = new AudioContext()
      const buf = audioBuffer || (await ctx.decodeAudioData(await row.blob.arrayBuffer()))
      await ctx.close()
      const { chunkAudio, processToMono16k } = await import('../../lib/audioProcessor')
      const processed = await processToMono16k(buf)
      const chunks = await chunkAudio(processed, 115)
      const known = (meeting.speakers || []).map((s) => ({
        id: s.id,
        label: s.label,
        voiceHint: s.voiceHint
      }))
      const samples = (meeting.speakers || [])
        .filter((s) => s.sampleBlob)
        .map((s) => ({ id: s.id, label: s.label, blob: s.sampleBlob! }))
      let allSegUpdates: any[] = []
      const updatedSpeakers = new Map((meeting.speakers || []).map((s) => [s.id, s]))

      for (const chunk of chunks) {
        const segsInRange = meeting.segments.filter(
          (s) => s.start_ms < chunk.endMs && s.end_ms > chunk.startMs
        )
        const fd = new FormData()
        fd.append('audio', chunk.blob, 'chunk.wav')
        fd.append('sourceLang', meeting.sourceLang)
        fd.append('chunkDurationMs', String(chunk.endMs - chunk.startMs))
        fd.append('qualityMode', qualityMode)
        fd.append(
          'segments',
          JSON.stringify(segsInRange.map((s) => ({ id: s.id, start_ms: s.start_ms, end_ms: s.end_ms })))
        )
        if (meeting.expectedSpeakerCount != null) {
          fd.append('expectedSpeakerCount', String(meeting.expectedSpeakerCount))
        }
        fd.append('knownSpeakers', JSON.stringify(known))
        if (samples.length) {
          fd.append('speakerSamples', JSON.stringify(samples.map((s) => ({ id: s.id, label: s.label }))))
          samples.forEach((s, i) => fd.append(`sample_${i}`, s.blob, `sample_${i}.wav`))
        }
        let reidentifyToken: string | undefined
        if (turnstileRequired && !byokKey) {
          try {
            reidentifyToken = await requestTurnstileToken()
          } catch (e: any) {
            throw new Error(e?.message || 'Verifikasi Turnstile gagal. Silakan ulangi verifikasi.')
          }
        }
        const res = await apiFetch('/api/reidentify-speakers', { method: 'POST', body: fd }, reidentifyToken ? { turnstileToken: reidentifyToken } : {})
        if (!res.ok) {
          const txt = await res.text()
          if (res.status === 403 && /turnstile/i.test(txt)) {
            throw new Error('Verifikasi Turnstile kedaluwarsa atau gagal. Silakan ulangi verifikasi.')
          }
          throw new Error(txt)
        }
        const data = (await res.json()) as { segments: any[]; detected_speakers?: any[] }
        allSegUpdates = allSegUpdates.concat(data.segments || [])
        if (data.detected_speakers?.length) {
          for (const d of data.detected_speakers) {
            const prev = updatedSpeakers.get(d.id)
            updatedSpeakers.set(d.id, {
              id: d.id,
              label: d.label || prev?.label || d.id,
              color: prev?.color || SPEAKER_PALETTE[updatedSpeakers.size % SPEAKER_PALETTE.length],
              voiceHint: d.voice_hint || prev?.voiceHint,
              suggestedName: d.suggested_name ?? prev?.suggestedName ?? null,
              nameSource: (d.name_source as any) || prev?.nameSource || 'default',
              nameConfidence: d.name_confidence ?? prev?.nameConfidence ?? null,
              sampleBlob: prev?.sampleBlob,
              sampleSource: prev?.sampleSource
            })
          }
        }
      }

      const finalSpeakers = Array.from(updatedSpeakers.values())
      const segs = meeting.segments.map((s) => {
        const u = allSegUpdates.find(
          (x) => x.id === s.id || (x.start_ms === s.start_ms && x.end_ms === s.end_ms)
        )
        if (!u) return s
        const prof = finalSpeakers.find((p) => p.id === u.speaker_id)
        return { ...s, speakerId: u.speaker_id || s.speakerId, speaker: prof?.label || u.speaker || s.speaker }
      })
      persist({ ...meeting, speakers: finalSpeakers, segments: segs })
      toast('Pencocokan pembicara selesai', 'success')
    } catch (e: any) {
      toast(e?.message || 'Gagal mencocokkan pembicara', 'error')
    } finally {
      setReidentifying(false)
    }
  }

  function updateSegmentText(id: string, text: string) {
    if (!meeting) return
    const segs = meeting.segments.map((s) => (s.id === id ? { ...s, raw_text: text, edited: true } : s))
    persist({ ...meeting, segments: segs })
  }

  function updateSpeaker(id: string, speaker: string) {
    if (!meeting) return
    const prof = (meeting.speakers || []).find((s) => s.label === speaker)
    const segs = meeting.segments.map((s) =>
      s.id === id ? { ...s, speaker, speakerId: prof?.id || s.speakerId } : s
    )
    persist({ ...meeting, segments: segs })
  }

  function verifySegment(id: string) {
    if (!meeting) return
    const segs = meeting.segments.map((s) =>
      s.id === id ? { ...s, verified: true, is_unclear: false } : s
    )
    persist({ ...meeting, segments: segs })
  }

  function applyGuess(id: string) {
    if (!meeting) return
    const seg = meeting.segments.find((s) => s.id === id)
    if (!seg || !seg.unclear_guess) return
    const segs = meeting.segments.map((s) =>
      s.id === id ? { ...s, raw_text: seg.unclear_guess!, verified: true, is_unclear: false } : s
    )
    persist({ ...meeting, segments: segs })
  }

  async function recheckSegment(id: string) {
    if (!meeting) return
    const seg = meeting.segments.find((s) => s.id === id)
    if (!seg) return
    const row = meeting.mediaBlobId ? await db.mediaBlobs.get(meeting.mediaBlobId) : null
    let decoded: AudioBuffer | null = audioBuffer
    if (!decoded && row) {
      try {
        const ctx = new AudioContext()
        decoded = await ctx.decodeAudioData(await row.blob.arrayBuffer())
        await ctx.close()
      } catch {}
    }
    if (!decoded) {
      toast('Tidak ada media lokal untuk cek ulang segmen', 'error')
      return
    }
    const snippet = await sliceAudioSnippet(decoded, seg.start_ms, seg.end_ms, 2000)
    const beforeSegs = meeting.segments.filter((s) => s.end_ms <= seg.start_ms).slice(-2)
    const afterSegs = meeting.segments.filter((s) => s.start_ms >= seg.end_ms).slice(0, 2)
    const fd = new FormData()
    fd.append('audio', snippet, 'snippet.wav')
    fd.append('currentText', seg.raw_text)
    fd.append('beforeContext', beforeSegs.map((s) => s.raw_text).join(' '))
    fd.append('afterContext', afterSegs.map((s) => s.raw_text).join(' '))
    fd.append('sourceLang', meeting.sourceLang)
    try {
      let recheckToken: string | undefined
      if (turnstileRequired && !byokKey) {
        try {
          recheckToken = await requestTurnstileToken()
        } catch (e: any) {
          throw new Error(e?.message || 'Verifikasi Turnstile gagal. Silakan ulangi verifikasi.')
        }
      }
      const res = await apiFetch('/api/recheck-segment', { method: 'POST', body: fd }, recheckToken ? { turnstileToken: recheckToken } : {})
      if (!res.ok) {
        const txt = await res.text()
        if (res.status === 403 && /turnstile/i.test(txt)) {
          turnstileWidgetRef.current?.reset()
          throw new Error('Verifikasi Turnstile kedaluwarsa atau gagal. Silakan ulangi verifikasi.')
        }
        throw new Error(txt)
      }
      const data = (await res.json()) as { candidates: any[]; recommendation: string }
      const cand = data.candidates?.[0]
      if (cand && confirm(`Terapkan kandidat: "${cand.text}"?`)) {
        const segs = meeting.segments.map((s) =>
          s.id === id ? { ...s, raw_text: cand.text, verified: true, is_unclear: false } : s
        )
        persist({ ...meeting, segments: segs })
      }
      toast(data.recommendation || 'Cek ulang selesai', 'info')
    } catch (e: any) {
      toast(e?.message || 'Gagal cek ulang segmen', 'error')
    }
  }

  async function translate() {
    if (!meeting) return
    setTranslating(true)
    try {
      const key = translationKey(targetLang, tone)
      const cached = meeting.translations[key]
      if (cached) {
        toast('Menampilkan terjemahan tersimpan', 'info')
        setViewMode('target')
        setTranslating(false)
        return
      }
      const isDemo = meeting.id.startsWith('demo-')
      const availableStatic = Object.keys(meeting.translations || {}).map((k) => k.split('|')[0])
      if (isDemo && !availableStatic.includes(targetLang.trim().toLowerCase()) && !byokKey && !hasServerKey) {
        throw new Error(
          'Mode demo hanya menyertakan terjemahan Inggris. Masukkan API key di Pengaturan untuk bahasa lain.'
        )
      }
      const payload = {
        segments: meeting.segments.map((s) => ({ id: s.id, text: s.raw_text })),
        sourceLang,
        targetLang,
        tone
      }
      let translateToken: string | undefined
      if (turnstileRequired && !byokKey) {
        try {
          translateToken = await requestTurnstileToken()
        } catch (e: any) {
          throw new Error(e?.message || 'Verifikasi Turnstile gagal. Silakan ulangi verifikasi.')
        }
      }
      const res = await apiFetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }, translateToken ? { turnstileToken: translateToken } : {})
      if (!res.ok) {
        const txt = await res.text()
        if (res.status === 403 && /turnstile/i.test(txt)) {
          turnstileWidgetRef.current?.reset()
          throw new Error('Verifikasi Turnstile kedaluwarsa atau gagal. Silakan ulangi verifikasi.')
        }
        throw new Error(txt)
      }
      const data = (await res.json()) as { translations: { id: string; translated_text: string }[] }
      const map: Record<string, string> = {}
      data.translations.forEach((t) => {
        map[t.id] = t.translated_text
      })
      const newTranslations = { ...meeting.translations, [key]: map }
      persist({ ...meeting, translations: newTranslations, sourceLang, targetLang, tone })
      setViewMode('target')
      toast('Terjemahan selesai', 'success')
    } catch (e: any) {
      toast(e?.message || 'Gagal menerjemahkan', 'error')
    } finally {
      setTranslating(false)
    }
  }

  async function summarize() {
    if (!meeting) return
    setSummarizing(true)
    try {
      const payload = {
        segments: meeting.segments.map((s) => ({
          timecode: formatTimecode(s.start_ms),
          speaker: s.speaker,
          text: s.raw_text
        })),
        targetLang
      }
      let summarizeToken: string | undefined
      if (turnstileRequired && !byokKey) {
        try {
          summarizeToken = await requestTurnstileToken()
        } catch (e: any) {
          throw new Error(e?.message || 'Verifikasi Turnstile gagal. Silakan ulangi verifikasi.')
        }
      }
      const res = await apiFetch('/api/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }, summarizeToken ? { turnstileToken: summarizeToken } : {})
      if (!res.ok) {
        const txt = await res.text()
        if (res.status === 403 && /turnstile/i.test(txt)) {
          turnstileWidgetRef.current?.reset()
          throw new Error('Verifikasi Turnstile kedaluwarsa atau gagal. Silakan ulangi verifikasi.')
        }
        throw new Error(txt)
      }
      const data = await res.json()
      persist({ ...meeting, summary: data, targetLang })
      toast('Ringkasan notulensi selesai', 'success')
    } catch (e: any) {
      toast(e?.message || 'Gagal membuat ringkasan', 'error')
    } finally {
      setSummarizing(false)
    }
  }

  function jumpToSegment(id: string) {
    const seg = meeting?.segments.find((s) => s.id === id)
    if (seg) seek(seg.start_ms)
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setRailOpen(false)
    }
  }

  function nextUnclear() {
    if (!meeting) return
    const unclear = meeting.segments.filter((s) => s.is_unclear && !s.verified)
    if (unclear.length === 0) return
    const currentMs = player.currentTimeMs
    const next = unclear.find((s) => s.start_ms > currentMs) || unclear[0]
    seek(next.start_ms)
    player.setLoopRange({ startMs: Math.max(0, next.start_ms - 1500), endMs: next.end_ms + 1500 })
  }

  useKeyboardShortcuts({
    onSpace: togglePlay,
    onLeft: () => seek(Math.max(0, player.currentTimeMs - 3000)),
    onRight: () => seek(Math.min(meeting?.durationMs || 0, player.currentTimeMs + 3000)),
    onNextUnclear: nextUnclear
  })

  function updateTitle(t: string) {
    if (!meeting) return
    persist({ ...meeting, title: t })
  }

  const filteredSegments = useMemo(() => {
    if (!meeting) return []
    const q = searchQuery.trim().toLowerCase()
    const key = translationKey(targetLang, tone)
    const trMap = meeting.translations?.[key] || {}
    return meeting.segments.filter((s) => {
      if (statusFilter === 'unclear' && !(s.is_unclear && !s.verified)) return false
      if (speakerFilter !== 'all' && s.speakerId !== speakerFilter && s.speaker !== speakerFilter) {
        return false
      }
      if (q) {
        const hay = `${s.raw_text} ${s.speaker} ${trMap[s.id] || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [meeting, statusFilter, speakerFilter, searchQuery, targetLang, tone])

  if (loadError) {
    return (
      <div className="h-dvh flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <div className="max-w-md w-full space-y-4 text-center">
          <h1 className="text-lg font-semibold">Rapat tidak dapat dibuka</h1>
          <p className="text-sm text-[var(--text-secondary)]">{loadError}</p>
          <Button onClick={handleBack}>Kembali ke Beranda</Button>
        </div>
      </div>
    )
  }

  if (!meeting) {
    return (
      <div className="h-dvh flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)] text-sm">
        Memuat ruang kerja rapat...
      </div>
    )
  }

  const unclearCount = meeting.segments.filter((s) => s.is_unclear && !s.verified).length
  const speakerCount = (meeting.speakers || []).length

  const railContent = (
    <>
      <div className="shrink-0 flex items-center border-b border-[var(--border)] bg-[var(--bg-subtle)]">
        {(['summary', 'speakers', 'queue'] as const).map((t) => {
          const active = railTab === t
          const label =
            t === 'summary' ? 'Ringkasan' : t === 'speakers' ? `Pembicara (${speakerCount})` : `Cek (${unclearCount})`
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setRailTab(t)}
              className={`flex-1 min-h-[44px] sm:min-h-[42px] px-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? 'border-[var(--accent)] text-[var(--accent-text)] font-semibold'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          )
        })}
        <button
          type="button"
          onClick={() => setRailOpen(false)}
          aria-label="Tutup panel samping"
          className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-5 pb-8">
        {railTab === 'summary' && (
          <SummaryPanel summary={meeting.summary} loading={summarizing} onGenerate={summarize} />
        )}

        {railTab === 'speakers' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">Daftar Pembicara</h3>
              <Button size="sm" variant="secondary" onClick={reidentifySpeakers} disabled={reidentifying}>
                {reidentifying ? 'Mencocokkan...' : 'Cocokkan Ulang'}
              </Button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-[var(--text-secondary)]">Kualitas:</span>
              <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] p-0.5 gap-0.5">
                <button
                  type="button"
                  aria-pressed={qualityMode === 'fast'}
                  onClick={() => setQualityMode('fast')}
                  className={`min-h-[36px] sm:min-h-[26px] px-2 rounded-md text-xs font-medium ${
                    qualityMode === 'fast'
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Hemat Kuota
                </button>
                <button
                  type="button"
                  aria-pressed={qualityMode === 'accurate'}
                  onClick={() => {
                    if (accurateConfigured) setQualityMode('accurate')
                  }}
                  disabled={!accurateConfigured}
                  title={!accurateConfigured ? 'Model akurasi belum dikonfigurasi' : undefined}
                  className={`min-h-[36px] sm:min-h-[26px] px-2 rounded-md text-xs font-medium disabled:opacity-50 ${
                    qualityMode === 'accurate'
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Akurasi Tinggi
                </button>
              </div>
            </div>

            {speakerCount >= 2 && <SwapSpeakers meeting={meeting} onSwap={swapSpeakers} />}

            {(meeting.speakers || []).some((s) => s.suggestedName && s.suggestedName !== s.label) && (
              <div className="flex items-center justify-between gap-2 py-2 border-t border-b border-[var(--border)]">
                <span className="text-xs text-[var(--text-secondary)]">Saran nama tersedia</span>
                <Button size="sm" variant="secondary" onClick={applyAllSuggestions}>
                  Terapkan Semua
                </Button>
              </div>
            )}

            <ul className="divide-y divide-[var(--border)] border-t border-b border-[var(--border)]">
              {(meeting.speakers || []).map((sp, spIndex) => {
                const spSegs = meeting.segments.filter((s) => s.speakerId === sp.id)
                const dur = spSegs.reduce((a, s) => a + Math.max(0, s.end_ms - s.start_ms), 0)
                const first = spSegs.slice().sort((a, b) => a.start_ms - b.start_ms)[0]
                const dotColor = normalizeSpeakerColor(sp.color, spIndex)
                return (
                  <li key={sp.id} className="py-3.5 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: dotColor }}
                        aria-hidden="true"
                      />
                      <input
                        value={sp.label}
                        onChange={(e) => renameSpeakerAll(sp.id, e.target.value)}
                        aria-label={`Ubah nama ${sp.label}`}
                        className="min-h-[38px] sm:min-h-[30px] bg-transparent hover:bg-[var(--bg-canvas)] focus:bg-[var(--bg-canvas)] text-sm font-medium text-[var(--text-primary)] rounded-lg px-1.5 -mx-1 flex-1 min-w-0 border border-transparent focus:border-[var(--border-strong)]"
                      />
                      <span className="text-[11px] text-[var(--text-muted)] tabular shrink-0">
                        {spSegs.length} seg · {formatTimecode(dur)}
                      </span>
                    </div>

                    {sp.voiceHint && (
                      <p className="text-xs text-[var(--text-muted)]">Ciri vokal: {sp.voiceHint}</p>
                    )}

                    {sp.suggestedName && sp.suggestedName !== sp.label && (
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <Badge color="accent">Saran: {sp.suggestedName}</Badge>
                        <Button size="sm" variant="ghost" onClick={() => applySuggestedName(sp.id)}>
                          <Check size={13} aria-hidden="true" />
                          <span>Terapkan</span>
                        </Button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1">
                      {first && (
                        <Button size="sm" variant="ghost" onClick={() => seek(first.start_ms)}>
                          <Play size={12} aria-hidden="true" />
                          <span>Dengar</span>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const input = document.createElement('input')
                          input.type = 'file'
                          input.accept = 'audio/*,video/*'
                          input.onchange = async (e: any) => {
                            const f = e.target.files?.[0]
                            if (!f) return
                            try {
                              const ctx = new AudioContext()
                              const buf = await ctx.decodeAudioData(await f.arrayBuffer())
                              await ctx.close()
                              const snippet = await sliceAudioSnippet(
                                buf,
                                0,
                                Math.min(buf.duration * 1000, 5000),
                                0
                              )
                              setSpeakerSample(sp.id, snippet, 'upload')
                              toast('Sampel suara diunggah', 'success')
                            } catch {
                              toast('Gagal memproses klip', 'error')
                            }
                          }
                          input.click()
                        }}
                      >
                        <Upload size={12} aria-hidden="true" />
                        <span>Unggah</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (recorder.isRecording && sampleTargetId === sp.id) {
                            recorder.stop()
                          } else {
                            setSampleTargetId(sp.id)
                            recorder.start()
                          }
                        }}
                      >
                        {recorder.isRecording && sampleTargetId === sp.id ? (
                          <>
                            <Square size={12} aria-hidden="true" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Mic size={12} aria-hidden="true" />
                            <span>Rekam</span>
                          </>
                        )}
                      </Button>
                      {first && audioBuffer && (
                        <Button size="sm" variant="ghost" onClick={() => takeSampleFromSegment(sp.id, first)}>
                          Ambil Klip
                        </Button>
                      )}
                      {sp.sampleBlob && (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              const u = URL.createObjectURL(sp.sampleBlob!)
                              new Audio(u).play()
                            }}
                          >
                            Putar Sampel
                          </Button>
                          <Button
                            size="sm"
                            variant="danger-ghost"
                            aria-label={`Hapus sampel suara ${sp.label}`}
                            onClick={() => {
                              const ns = (meeting.speakers || []).map((s) =>
                                s.id === sp.id ? { ...s, sampleBlob: null, sampleSource: null } : s
                              )
                              persist({ ...meeting, speakers: ns })
                            }}
                          >
                            <Trash2 size={12} aria-hidden="true" />
                          </Button>
                        </>
                      )}
                    </div>

                    {speakerCount >= 2 && (
                      <select
                        aria-label={`Gabungkan ${sp.label} ke pembicara lain`}
                        className="w-full min-h-[40px] sm:min-h-[30px] bg-[var(--bg-canvas)] text-[var(--text-secondary)] border border-[var(--border)] rounded-lg px-2 text-xs"
                        onChange={(e) => {
                          if (e.target.value) {
                            mergeSpeakers(sp.id, e.target.value)
                            e.target.value = ''
                          }
                        }}
                        defaultValue=""
                      >
                        <option value="">Gabung pembicara ini ke...</option>
                        {(meeting.speakers || [])
                          .filter((x) => x.id !== sp.id)
                          .map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.label}
                            </option>
                          ))}
                      </select>
                    )}
                  </li>
                )
              })}
            </ul>

            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault()
                const name = newSpeakerName.trim()
                if (!name) return
                addSpeaker(name)
                setNewSpeakerName('')
                toast('Pembicara ditambahkan', 'success')
              }}
            >
              <label htmlFor="studio-new-speaker" className="block text-xs font-semibold text-[var(--text-primary)]">
                Tambah Peserta Baru
              </label>
              <div className="flex gap-2">
                <input
                  id="studio-new-speaker"
                  value={newSpeakerName}
                  onChange={(e) => setNewSpeakerName(e.target.value)}
                  placeholder="Nama peserta"
                  className="min-h-[44px] sm:min-h-[34px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg px-2.5 text-sm flex-1 min-w-0"
                />
                <Button size="sm" type="submit" variant="secondary">
                  Tambah
                </Button>
              </div>
            </form>
          </div>
        )}

        {railTab === 'queue' && <UnclearQueuePanel segments={meeting.segments} onJump={jumpToSegment} />}
      </div>
    </>
  )

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* TopBar Studio 56px + strip bahasa */}
      <header className="shrink-0 border-b border-[var(--border)] bg-[var(--bg-canvas)] z-30">
        <div className="h-14 px-3 sm:px-4 flex items-center gap-2 sm:gap-3">
          <Button variant="ghost" size="sm" onClick={handleBack} className="shrink-0 px-2">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Kembali</span>
          </Button>

          <span className="hidden sm:inline-flex items-center gap-2 shrink-0 pl-1 border-l border-[var(--border)]">
            <CatetinLogo iconOnly size={20} />
          </span>

          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <input
                value={meeting.title}
                onChange={(e) => updateTitle(e.target.value)}
                aria-label="Judul rapat"
                className="bg-transparent font-semibold text-sm sm:text-[15px] text-[var(--text-primary)] truncate rounded-lg px-1.5 -mx-1.5 hover:bg-[var(--bg-subtle)] focus:bg-[var(--bg-subtle)] min-w-0 flex-1"
              />
              <span className="hidden md:inline-flex shrink-0">
                {unclearCount > 0 ? (
                  <Badge color="amber">{unclearCount} perlu cek</Badge>
                ) : (
                  <Badge color="green">Selesai</Badge>
                )}
              </span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)] tabular truncate">
              {formatTimecode(meeting.durationMs)} · {speakerCount} pembicara · {meeting.segments.length} segmen
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <ExportMenu meeting={meeting} viewMode={viewMode} />
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Buka pengaturan dan BYOK"
              title="Pengaturan dan BYOK"
              className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors"
            >
              <Settings size={17} aria-hidden="true" />
            </button>
            <ThemeToggle />
          </div>
        </div>

        <div className="border-t border-[var(--border)] bg-[var(--bg-subtle)] px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-1.5 shrink-0 text-xs text-[var(--text-secondary)]">
            <label htmlFor="studio-source-lang" className="hidden md:inline">
              Dari:
            </label>
            <Select
              id="studio-source-lang"
              aria-label="Bahasa asal rekaman"
              value={sourceLang}
              onChange={(e) => {
                setSourceLang(e.target.value)
                persist({ ...meeting, sourceLang: e.target.value })
              }}
              className="min-h-[40px] sm:min-h-[32px] text-xs py-1"
              options={SOURCE_LANG_OPTIONS}
            />
            <span className="text-[var(--text-muted)]" aria-hidden="true">
              →
            </span>
            <label htmlFor="studio-target-lang" className="hidden md:inline">
              Ke:
            </label>
            <Select
              id="studio-target-lang"
              aria-label="Bahasa tujuan terjemahan"
              value={targetLang}
              onChange={(e) => {
                setTargetLang(e.target.value)
                persist({ ...meeting, targetLang: e.target.value })
              }}
              className="min-h-[40px] sm:min-h-[32px] text-xs py-1"
              options={TARGET_LANG_OPTIONS}
            />
            <Button variant="secondary" size="sm" onClick={translate} disabled={translating}>
              {translating ? 'Menerjemahkan...' : 'Terjemahkan'}
            </Button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <SegmentedPill
              ariaLabel="Mode tampilan transkrip"
              value={viewMode}
              onChange={(v) => setViewMode(v as 'source' | 'target' | 'dual')}
              options={[
                { value: 'source', label: 'Asli' },
                { value: 'target', label: 'Terjemahan' },
                { value: 'dual', label: 'Bandingkan' }
              ]}
            />
            <select
              aria-label="Gaya bahasa transkrip atau terjemahan"
              value={tone}
              onChange={(e) => {
                const next = e.target.value as Tone
                setTone(next)
                persist({ ...meeting, tone: next })
              }}
              className="min-h-[40px] sm:min-h-[32px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg px-2 text-xs"
            >
              <option value="verbatim">Verbatim</option>
              <option value="rapi">Rapi</option>
              <option value="formal">Resmi</option>
            </select>
          </div>
        </div>
      </header>

      {/* Area kerja tengah */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        <main className="flex-1 min-w-0 flex flex-col overflow-hidden relative bg-[var(--bg-canvas)]">
          {/* Toolbar tipis di atas naskah */}
          <div className="shrink-0 px-3 sm:px-6 py-2 flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[var(--bg-subtle)]">
            <div className="relative flex-1 min-w-[140px] max-w-sm">
              <Search
                size={14}
                aria-hidden="true"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari teks..."
                aria-label="Cari teks atau pembicara"
                className="w-full min-h-[44px] sm:min-h-[32px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg pl-8 pr-2.5 text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                aria-pressed={statusFilter === 'unclear'}
                onClick={() => setStatusFilter(statusFilter === 'all' ? 'unclear' : 'all')}
                className={`min-h-[44px] sm:min-h-[32px] px-2.5 text-xs font-medium rounded-lg border transition-colors ${
                  statusFilter === 'unclear'
                    ? 'bg-[var(--status-warn-bg)] border-[var(--status-warn-text)]/35 text-[var(--status-warn-text)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {statusFilter === 'unclear' ? `Perlu cek (${unclearCount})` : 'Semua'}
              </button>

              <select
                value={speakerFilter}
                onChange={(e) => setSpeakerFilter(e.target.value)}
                aria-label="Filter berdasarkan pembicara"
                className={`min-h-[44px] sm:min-h-[32px] rounded-lg px-2 text-xs border transition-colors ${
                  speakerFilter !== 'all'
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-strong)] text-[var(--text-secondary)]'
                }`}
              >
                <option value="all">Semua pembicara</option>
                {(meeting.speakers || []).map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                aria-pressed={player.autoScroll}
                onClick={() => {
                  const next = !player.autoScroll
                  player.setAutoScroll(next)
                  if (next) setFollowSignal((n) => n + 1)
                }}
                className={`min-h-[44px] sm:min-h-[32px] px-2.5 text-xs font-medium rounded-lg border transition-colors ${
                  player.autoScroll
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Gulir otomatis mengikuti rekaman saat diputar"
              >
                Ikuti Putar
              </button>

              <button
                type="button"
                aria-expanded={railOpen}
                onClick={() => setRailOpen((v) => !v)}
                className={`min-h-[44px] sm:min-h-[32px] px-2.5 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 transition-colors ${
                  railOpen
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Buka atau tutup panel kanan"
              >
                <PanelRight size={14} aria-hidden="true" />
                <span>Panel</span>
              </button>
            </div>
          </div>

          <TranscriptList
            segments={filteredSegments}
            translations={meeting.translations}
            viewMode={viewMode}
            tone={tone}
            targetLang={targetLang}
            highlightedId={highlightedId}
            searchQuery={searchQuery}
            speakers={meeting.speakers || []}
            statusFilter={statusFilter}
            speakerFilter={speakerFilter}
            followSignal={followSignal}
            onResetFilters={() => {
              setStatusFilter('all')
              setSpeakerFilter('all')
              setSearchQuery('')
            }}
            onSeek={seek}
            onUpdateText={updateSegmentText}
            onUpdateSpeaker={updateSpeaker}
            onAssignSpeaker={assignSegmentSpeaker}
            onAddSpeaker={addSpeaker}
            onRenameSpeakerAll={renameSpeakerAll}
            onVerify={verifySegment}
            onRecheck={recheckSegment}
            onApplyGuess={applyGuess}
            onMarkOk={verifySegment}
          />
        </main>

        {/* Rail kanan 360px di desktop, drawer di mobile */}
        {railOpen && (
          <>
            <div
              className="lg:hidden fixed inset-0 z-40"
              style={{ background: 'var(--backdrop)' }}
              onClick={() => setRailOpen(false)}
              aria-hidden="true"
            />
            <aside
              aria-label="Panel ringkasan, pembicara, dan antrean cek"
              className="fixed lg:static right-0 top-0 bottom-0 z-50 lg:z-auto w-[min(92vw,360px)] lg:w-[360px] shrink-0 bg-[var(--bg-subtle)] border-l border-[var(--border)] flex flex-col overflow-hidden"
            >
              {railContent}
            </aside>
          </>
        )}
      </div>

      <audio ref={audioRef} src={audioUrl || undefined} preload="metadata" />
      {showPip && isVideo && <VideoPreviewPiP src={audioUrl} videoRef={videoRef} />}

      <MediaDock
        audioUrl={audioUrl}
        durationMs={meeting.durationMs}
        playbackRate={player.playbackRate}
        onPlayPause={togglePlay}
        onSeek={seek}
        onRateChange={(r) => player.setPlaybackRate(r)}
        onLoopToggle={() =>
          player.setLoopRange(
            player.loopRange
              ? null
              : meeting.segments.find((s) => s.id === highlightedId)
                ? {
                    startMs: meeting.segments.find((s) => s.id === highlightedId)!.start_ms,
                    endMs: meeting.segments.find((s) => s.id === highlightedId)!.end_ms
                  }
                : null
          )
        }
        loopActive={Boolean(player.loopRange)}
        isVideo={isVideo}
        onPipToggle={() => setShowPip((v) => !v)}
        unclearPositions={meeting.segments.filter((s) => s.is_unclear && !s.verified).map((s) => s.start_ms)}
        segments={meeting.segments}
        speakers={meeting.speakers || []}
      />

      {securityModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] p-5 space-y-4 shadow-lg">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Verifikasi Keamanan</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              {securityStatus === 'interactive'
                ? 'Cloudflare meminta verifikasi manual. Silakan selesaikan tantangan di bawah ini.'
                : securityStatus === 'error'
                ? securityError || 'Verifikasi Turnstile gagal. Silakan coba lagi.'
                : 'Memverifikasi keamanan, mohon tunggu...'}
            </p>
            <TurnstileWidget
              ref={turnstileWidgetRef}
              turnstileRequired={turnstileRequired}
              isByok={!!byokKey}
              theme={theme}
              appearance="interaction-only"
              onToken={(token) => {
                setTurnstileToken(token)
                verifyResolverRef.current?.(token)
              }}
              onExpire={() => setTurnstileToken('')}
              onError={(msg) => {
                setSecurityStatus('error')
                setSecurityError(msg)
                verifyRejecterRef.current?.(new Error(msg))
              }}
              onBeforeInteractive={() => setSecurityStatus('interactive')}
              onAfterInteractive={() => setSecurityStatus('verifying')}
            />
            <div className="flex flex-wrap items-center gap-2 justify-end">
              {securityStatus === 'error' && (
                <button
                  type="button"
                  onClick={() => {
                    setSecurityStatus('verifying')
                    setSecurityError(null)
                    turnstileWidgetRef.current?.reset()
                  }}
                  className="inline-flex items-center min-h-[32px] px-3 rounded-lg border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                >
                  Coba Ulang Verifikasi
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const rej = verifyRejecterRef.current
                  verifyResolverRef.current = null
                  verifyRejecterRef.current = null
                  verifyPromiseRef.current = null
                  if (verifyTimerRef.current) {
                    window.clearTimeout(verifyTimerRef.current)
                    verifyTimerRef.current = null
                  }
                  setSecurityModalOpen(false)
                  rej?.(new Error('Verifikasi dibatalkan.'))
                }}
                className="inline-flex items-center min-h-[32px] px-3 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Batal
              </button>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Atau gunakan API key pribadi (BYOK) di menu Pengaturan.
            </p>
          </div>
        </div>
      )}
      <SettingsByokModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ToastContainer />
    </div>
  )
}

function SwapSpeakers({
  meeting,
  onSwap
}: {
  meeting: Meeting
  onSwap: (a: string, b: string, fromMs?: number) => void
}) {
  const [a, setA] = useState(meeting.speakers?.[0]?.id || '')
  const [b, setB] = useState(meeting.speakers?.[1]?.id || '')
  const [from, setFrom] = useState('')

  return (
    <div className="bg-[var(--bg-canvas)] border border-[var(--border)] rounded-xl p-3 space-y-2.5 text-xs">
      <div className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
        <ArrowLeftRight size={13} aria-hidden="true" />
        <span>Tukar Pembicara</span>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
        <select
          aria-label="Pembicara pertama untuk ditukar"
          value={a}
          onChange={(e) => setA(e.target.value)}
          className="min-h-[40px] sm:min-h-[30px] bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg px-2 min-w-0"
        >
          {(meeting.speakers || []).map((sp) => (
            <option key={sp.id} value={sp.id}>
              {sp.label}
            </option>
          ))}
        </select>
        <span className="text-[var(--text-muted)]" aria-hidden="true">
          ⇄
        </span>
        <select
          aria-label="Pembicara kedua untuk ditukar"
          value={b}
          onChange={(e) => setB(e.target.value)}
          className="min-h-[40px] sm:min-h-[30px] bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg px-2 min-w-0"
        >
          {(meeting.speakers || []).map((sp) => (
            <option key={sp.id} value={sp.id}>
              {sp.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-2">
        <input
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          placeholder="Mulai dari mm:ss (opsional)"
          aria-label="Mulai tukar dari waktu mm:ss"
          className="min-h-[40px] sm:min-h-[30px] bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg px-2 flex-1 min-w-0 tabular"
        />
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            let ms: number | undefined
            if (from.trim()) {
              const parts = from.trim().split(':')
              if (parts.length === 2) {
                ms = (Number(parts[0]) * 60 + Number(parts[1])) * 1000
              }
            }
            onSwap(a, b, ms)
          }}
        >
          Tukar
        </Button>
      </div>
    </div>
  )
}
