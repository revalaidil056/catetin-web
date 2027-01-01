import { useState, useRef, useCallback } from 'react'
import { db } from '../lib/db'
import { processToMono16k, chunkAudio, decodeAudioFile } from '../lib/audioProcessor'
import { apiFetch } from '../api/client'
import type { Meeting, Segment } from '../types'

function newId() { return Math.random().toString(36).slice(2) + Date.now().toString(36) }

export interface PipelineProgress {
  current: number
  total: number
  percent: number
  message: string
}

export function useTranscribePipeline() {
  const [progress, setProgress] = useState<PipelineProgress>({ current: 0, total: 0, percent: 0, message: '' })
  const [running, setRunning] = useState(false)
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false)
  const cancelRef = useRef(false)

  const pause = useCallback(() => { pausedRef.current = true; setPaused(true) }, [])
  const resume = useCallback(() => { pausedRef.current = false; setPaused(false) }, [])

  const run = useCallback(async (params: {
    title: string
    sourceLang: string
    file?: File
    audioBuffer?: AudioBuffer
    mediaBlob?: Blob
    mediaType?: string
    mediaName?: string
    turnstileToken?: string
    getTurnstileToken?: () => Promise<string>
    resetTurnstile?: () => void
    expectedSpeakerCount?: number | null
    knownSpeakers?: any[]
    samples?: { id: string; label: string; blob: Blob }[]
    qualityMode?: 'fast' | 'accurate'
  }): Promise<Meeting> => {
    setRunning(true)
    cancelRef.current = false
    pausedRef.current = false
    setPaused(false)

    let buffer = params.audioBuffer
    if (!buffer && params.file) {
      buffer = await decodeAudioFile(params.file)
    }
    if (!buffer) throw new Error('Tidak ada audio untuk diproses.')

    const processed = await processToMono16k(buffer)
    const chunks = await chunkAudio(processed, 115)

    const meetingId = newId()
    let mediaBlobId: string | undefined
    if (params.mediaBlob) {
      mediaBlobId = newId()
      await db.mediaBlobs.put({ id: mediaBlobId, blob: params.mediaBlob, type: params.mediaType || '', name: params.mediaName || '', createdAt: Date.now() })
    }

    const meeting: Meeting = {
      id: meetingId,
      title: params.title || 'Rapat Tanpa Judul',
      createdAt: Date.now(),
      durationMs: Math.round(processed.duration * 1000),
      sourceLang: params.sourceLang,
      targetLang: 'id',
      tone: 'rapi',
      segments: [],
      translations: {},
      summary: null,
      mediaBlobId,
      mediaType: params.mediaType,
      mediaName: params.mediaName,
      expectedSpeakerCount: params.expectedSpeakerCount ?? null,
      speakers: (params.knownSpeakers || []).map((s: any, i: number) => ({
        id: s.id || `spk_${i + 1}`,
        label: s.label || `Pembicara ${i + 1}`,
        color: (['#BFA181','#7DA8B8','#9AB37E','#C48B8B','#A998C4','#D4A373'])[i % 6],
        voiceHint: s.voiceHint,
        sampleBlob: s.sampleBlob || null,
        sampleSource: s.sampleSource || null,
        nameSource: 'manual'
      }))
    }
    await db.meetings.put(meeting)

    let allSegments: Segment[] = []
    const total = chunks.length
    let autoSamples: { id: string; label: string; blob: Blob }[] = params.samples ? [...params.samples] : []

    for (let i = 0; i < chunks.length; i++) {
      if (cancelRef.current) break
      // wait if paused
      while (pausedRef.current && !cancelRef.current) {
        await new Promise((r) => setTimeout(r, 200))
      }
      const chunk = chunks[i]
      setProgress({ current: i + 1, total, percent: Math.round(((i) / total) * 100), message: `Chunk ${i + 1}/${total} - ${Math.round((i / total) * 100)}%` })

      // auto-extract reference samples after first chunk
      if (i >= 1 && autoSamples.length === (params.samples?.length || 0) && allSegments.length > 0) {
        try {
          const chunk0Segs = allSegments.filter((s) => s.start_ms < chunks[0].endMs && s.end_ms > chunks[0].startMs)
          const bySpeaker = new Map<string, Segment>()
          for (const seg of chunk0Segs) {
            const key = seg.speakerId || seg.speaker
            const prev = bySpeaker.get(key)
            if (!prev || (seg.confidence || 0) > (prev.confidence || 0) || (seg.end_ms - seg.start_ms) > (prev.end_ms - prev.start_ms)) {
              bySpeaker.set(key, seg)
            }
          }
          const extracted: { id: string; label: string; blob: Blob }[] = []
          for (const [key, seg] of bySpeaker.entries()) {
            const prof = (meeting.speakers || []).find((s) => s.id === (seg.speakerId || '') || s.label === seg.speaker)
            const id = prof?.id || seg.speakerId || key
            const label = prof?.label || seg.speaker
            const blob = await (await import('../lib/audioProcessor')).sliceAudioSnippet(processed, seg.start_ms, seg.end_ms, 1000)
            extracted.push({ id, label, blob })
          }
          if (extracted.length) {
            // merge with existing user samples by id
            const existingIds = new Set(autoSamples.map((s) => s.id))
            for (const e of extracted) if (!existingIds.has(e.id)) autoSamples.push(e)
          }
        } catch {}
      }

      const fd = new FormData()
      fd.append('audio', chunk.blob, 'chunk.wav')
      fd.append('offsetMs', String(chunk.startMs))
      fd.append('chunkDurationMs', String(chunk.endMs - chunk.startMs))
      fd.append('sourceLang', params.sourceLang)
      const prevCtx = allSegments.slice(-2).map((s) => s.raw_text).join(' ')
      fd.append('previousContext', prevCtx)
      if (params.expectedSpeakerCount != null) fd.append('expectedSpeakerCount', String(params.expectedSpeakerCount))
      if (params.knownSpeakers && params.knownSpeakers.length) {
        fd.append('knownSpeakers', JSON.stringify(params.knownSpeakers.map((s: any) => ({ id: s.id, label: s.label, voiceHint: s.voiceHint }))))
      }
      if (params.qualityMode) fd.append('qualityMode', params.qualityMode)
      const samplesToSend = autoSamples
      if (samplesToSend && samplesToSend.length) {
        fd.append('speakerSamples', JSON.stringify(samplesToSend.map((s) => ({ id: s.id, label: s.label }))))
        samplesToSend.forEach((s, i) => {
          fd.append(`sample_${i}`, s.blob, `sample_${i}.wav`)
        })
      }

      let token = params.turnstileToken
      if (params.getTurnstileToken) {
        try {
          token = await params.getTurnstileToken()
        } catch (e: any) {
          params.resetTurnstile?.()
          throw new Error(e?.message || 'Verifikasi Turnstile gagal. Silakan ulangi verifikasi.')
        }
      }
      const res = await apiFetch('/api/transcribe', { method: 'POST', body: fd }, { turnstileToken: token })
      if (!res.ok) {
        const txt = await res.text()
        if (res.status === 403 && /turnstile/i.test(txt)) {
          params.resetTurnstile?.()
          throw new Error('Verifikasi Turnstile kedaluwarsa atau gagal. Silakan ulangi verifikasi.')
        }
        throw new Error(txt || `Gagal transkripsi chunk ${i + 1}`)
      }
      const data = await res.json() as { segments: any[]; detected_speakers?: any[] }
      const newSegs: Segment[] = (data.segments || []).map((s: any) => ({
        id: newId(),
        start_ms: s.start_ms,
        end_ms: s.end_ms,
        timestampEstimated: !!s.timestamp_estimated,
        speakerId: s.speaker_id,
        speaker: s.speaker || 'Pembicara',
        raw_text: s.raw_text,
        confidence: s.confidence ?? 50,
        is_unclear: !!s.is_unclear,
        unclear_guess: s.unclear_guess ?? null,
        unclear_reason: s.unclear_reason ?? null,
        verified: false
      }))
      allSegments = allSegments.concat(newSegs)
      // merge detected speakers
      if (data.detected_speakers && data.detected_speakers.length) {
        const existing = meeting.speakers || []
        const byId = new Map(existing.map((s) => [s.id, s]))
        for (const d of data.detected_speakers) {
          const prev = byId.get(d.id)
          byId.set(d.id, {
            id: d.id,
            label: d.label || prev?.label || d.id,
            color: prev?.color || (['#BFA181','#7DA8B8','#9AB37E','#C48B8B','#A998C4','#D4A373'])[byId.size % 6],
            voiceHint: d.voice_hint || prev?.voiceHint,
            suggestedName: d.suggested_name ?? prev?.suggestedName ?? null,
            nameSource: (d.name_source as any) || prev?.nameSource || 'default',
            nameConfidence: d.name_confidence ?? prev?.nameConfidence ?? null,
            sampleBlob: prev?.sampleBlob,
            sampleSource: prev?.sampleSource
          })
        }
        meeting.speakers = Array.from(byId.values())
      }
      // ensure speakerId mapping by label fallback
      const speakers = meeting.speakers || []
      const labelToId = new Map(speakers.map((s) => [s.label, s.id]))
      for (const seg of newSegs) {
        if (!seg.speakerId) {
          const id = labelToId.get(seg.speaker)
          if (id) seg.speakerId = id
        }
      }
      meeting.segments = allSegments
      await db.meetings.put({ ...meeting })
      setProgress({ current: i + 1, total, percent: Math.round(((i + 1) / total) * 100), message: `Chunk ${i + 1}/${total} - ${Math.round(((i + 1) / total) * 100)}%` })
    }

    setProgress({ current: total, total, percent: 100, message: 'Selesai' })
    setRunning(false)
    await db.meetings.put(meeting)
    return meeting
  }, [])

  const cancel = useCallback(() => { cancelRef.current = true }, [])

  return { run, progress, running, paused, pause, resume, cancel }
}
