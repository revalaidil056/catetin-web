export type Tone = 'verbatim' | 'rapi' | 'formal'

export interface SpeakerProfile {
  id: string
  label: string
  color: string
  voiceHint?: string
  suggestedName?: string | null
  nameSource?: 'manual' | 'intro_audio' | 'transcript_intro' | 'mention' | 'default'
  nameConfidence?: number | null
  sampleBlob?: Blob | null
  sampleSource?: 'mic' | 'upload' | 'segment' | null
}

export interface Segment {
  id: string
  start_ms: number
  end_ms: number
  speaker: string
  speakerId?: string
  raw_text: string
  confidence: number
  is_unclear: boolean
  timestampEstimated?: boolean
  unclear_guess?: string | null
  unclear_reason?: string | null
  verified?: boolean
  edited?: boolean
}

export interface TranslationMap {
  [segmentId: string]: string
}

export interface ActionItem {
  task: string
  owner: string | null
  deadline: string | null
}

export interface Topic {
  heading: string
  points: string[]
}

export interface Summary {
  title_suggestion: string
  overview: string
  key_decisions: string[]
  action_items: ActionItem[]
  topics: Topic[]
}

export interface Meeting {
  id: string
  title: string
  createdAt: number
  durationMs: number
  sourceLang: string
  targetLang: string
  tone: Tone
  segments: Segment[]
  translations: Record<string, TranslationMap> // key `${targetLang}|${tone}`
  summary: Summary | null
  mediaBlobId?: string
  mediaType?: string
  mediaName?: string
  expectedSpeakerCount?: number | null
  speakers?: SpeakerProfile[]
}

export interface RecheckCandidate {
  text: string
  confidence: number
  note: string
}

export interface RecheckResult {
  candidates: RecheckCandidate[]
  recommendation: string
}
