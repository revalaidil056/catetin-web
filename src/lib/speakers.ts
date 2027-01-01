import type { Meeting, Segment, SpeakerProfile } from '../types'

export const SPEAKER_PALETTE = [
  '#2563EB', // Biru kobalt
  '#0F766E', // Teal dalam
  '#B45309', // Amber gelap
  '#6D28D9', // Indigo lembut
  '#BE123C', // Crimson
  '#334155'  // Slate
]

const LEGACY_PALETTE = new Set(['#C9A47C', '#78B2C9', '#92B886', '#C98C8C', '#A998C4', '#D4A373'])

export function speakerColor(index: number): string {
  return SPEAKER_PALETTE[index % SPEAKER_PALETTE.length]
}

export function normalizeSpeakerColor(color: string | undefined, index: number): string {
  if (!color || LEGACY_PALETTE.has(color.toUpperCase()) || LEGACY_PALETTE.has(color)) {
    return speakerColor(index)
  }
  return color
}

export function newSpeakerId(index: number): string {
  return `spk_${index + 1}`
}

export function ensureSpeakers(meeting: Meeting): Meeting {
  if (meeting.speakers && meeting.speakers.length > 0) {
    const byLabel = new Map(meeting.speakers.map((s) => [s.label, s.id]))
    const segs = meeting.segments.map((seg) => {
      if (seg.speakerId) return seg
      const id = byLabel.get(seg.speaker)
      return id ? { ...seg, speakerId: id } : seg
    })
    const labels = new Set(meeting.speakers.map((s) => s.label))
    let nextIndex = meeting.speakers.length
    const extra: SpeakerProfile[] = []
    for (const seg of segs) {
      if (seg.speakerId) continue
      if (!labels.has(seg.speaker)) {
        const id = `spk_${nextIndex + 1}`
        nextIndex++
        labels.add(seg.speaker)
        extra.push({ id, label: seg.speaker, color: speakerColor(nextIndex - 1), nameSource: 'default' })
      }
      const prof = [...meeting.speakers, ...extra].find((p) => p.label === seg.speaker)
      if (prof) seg.speakerId = prof.id
    }
    const speakers = [...meeting.speakers, ...extra]
    speakers.forEach((s, i) => {
      if (!s.color) s.color = speakerColor(i)
    })
    return { ...meeting, speakers, segments: segs }
  }

  const unique: string[] = []
  for (const seg of meeting.segments) {
    if (!unique.includes(seg.speaker)) unique.push(seg.speaker)
  }
  if (unique.length === 0) unique.push('Pembicara 1')
  const speakers: SpeakerProfile[] = unique.map((label, i) => ({
    id: `spk_${i + 1}`,
    label,
    color: speakerColor(i),
    nameSource: 'default'
  }))
  const labelToId = new Map(speakers.map((s) => [s.label, s.id]))
  const segs = meeting.segments.map((seg) => ({
    ...seg,
    speakerId: seg.speakerId || labelToId.get(seg.speaker) || 'spk_1'
  }))
  return { ...meeting, speakers, segments: segs }
}

export function speakerById(meeting: Meeting, id?: string): SpeakerProfile | undefined {
  return meeting.speakers?.find((s) => s.id === id)
}

export function labelForSegment(meeting: Meeting, seg: Segment): string {
  if (seg.speakerId) {
    const p = speakerById(meeting, seg.speakerId)
    if (p) return p.label
  }
  return seg.speaker
}

export function segmentDuration(seg: Segment): number {
  return Math.max(0, seg.end_ms - seg.start_ms)
}
