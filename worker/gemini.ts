import { z } from 'zod'
import type { Env } from './security'

function normalizeMs(value: any): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.round(value))
  }
  if (typeof value === 'string') {
    const s = value.trim()
    // MM:SS.mmm or HH:MM:SS.mmm
    const m1 = s.match(/^(\d{1,2}):(\d{2}):(\d{2})\.(\d{1,3})$/)
    if (m1) {
      const h = Number(m1[1]); const m = Number(m1[2]); const sec = Number(m1[3]); const ms = Number(m1[4].padEnd(3, '0'))
      return Math.max(0, (h * 3600 + m * 60 + sec) * 1000 + ms)
    }
    if (/^\d{1,2}:\d{2}:\d{2}$/.test(s)) {
      const [h, m, sec] = s.split(':').map((x) => Number(x))
      return Math.max(0, (h * 3600 + m * 60 + sec) * 1000)
    }
    const m2 = s.match(/^(\d{1,2}):(\d{2})\.(\d{1,3})$/)
    if (m2) {
      const m = Number(m2[1]); const sec = Number(m2[2]); const ms = Number(m2[3].padEnd(3, '0'))
      return Math.max(0, (m * 60 + sec) * 1000 + ms)
    }
    if (/^\d{1,2}:\d{2}$/.test(s)) {
      const [m, sec] = s.split(':').map((x) => Number(x))
      return Math.max(0, (m * 60 + sec) * 1000)
    }
    const n = Number(s)
    if (Number.isFinite(n)) return Math.max(0, Math.round(n))
  }
  return 0
}

function toBool(value: any): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  if (typeof value === 'string') {
    const s = value.trim().toLowerCase()
    if (s === 'true' || s === '1' || s === 'yes') return true
    if (s === 'false' || s === '0' || s === 'no' || s === '') return false
  }
  return false
}

function normalizeConfidence(value: any, isUnclear: boolean): number {
  if (value === null || value === undefined || value === '') {
    return isUnclear ? 50 : 80
  }
  let n = typeof value === 'string' ? Number(value.trim()) : value
  if (typeof n !== 'number' || !Number.isFinite(n)) {
    return isUnclear ? 50 : 80
  }
  if (n > 0 && n <= 1) n = n * 100
  return Math.max(0, Math.min(100, Math.round(n)))
}

function normalizeSegment(raw: any): any {
  const o = raw && typeof raw === 'object' ? raw : {}
  const isUnclear = toBool(o.is_unclear)
  const speakerRaw = o.speaker
  const speaker = (speakerRaw === null || speakerRaw === undefined || String(speakerRaw).trim() === '')
    ? 'Pembicara 1'
    : String(speakerRaw).trim()
  const rawText = o.raw_text ?? o.text ?? o.transcript ?? ''
  const timestampEstimated = toBool(o.timestamp_estimated ?? o.timestampEstimated)
  const start = normalizeMs(o.start_ms ?? o.start ?? o.startMs)
  let end = normalizeMs(o.end_ms ?? o.end ?? o.endMs)
  if (end < start) end = start
  return {
    start_ms: start,
    end_ms: end,
    speaker,
    raw_text: String(rawText ?? ''),
    timestamp_estimated: timestampEstimated,
    confidence: normalizeConfidence(o.confidence, isUnclear),
    is_unclear: isUnclear,
    unclear_guess: o.unclear_guess == null ? null : String(o.unclear_guess),
    unclear_reason: o.unclear_reason == null ? null : String(o.unclear_reason)
  }
}

export const SegmentOutSchema = z.object({
  start_ms: z.number(),
  end_ms: z.number(),
  timestamp_estimated: z.boolean().optional(),
  speaker_id: z.string().optional(),
  speaker: z.string(),
  raw_text: z.string(),
  confidence: z.number(),
  is_unclear: z.boolean(),
  unclear_guess: z.string().nullable().optional(),
  unclear_reason: z.string().nullable().optional(),
  voice_hint: z.string().nullable().optional()
})

export const DetectedSpeakerSchema = z.object({
  id: z.string(),
  label: z.string(),
  voice_hint: z.string().nullable().optional(),
  suggested_name: z.string().nullable().optional(),
  name_source: z.string().nullable().optional(),
  name_confidence: z.number().nullable().optional()
})

export const TranscribeOutSchema = z.preprocess((raw: any) => {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  let arr: any = Array.isArray(raw) ? raw : (o.segments ?? o.data ?? o.result ?? [])
  const detected = Array.isArray(o.detected_speakers) ? o.detected_speakers : Array.isArray(o.speakers) ? o.speakers : []
  return {
    segments: (arr || []).map((s: any) => {
      const n = normalizeSegment(s)
      return {
        ...n,
        speaker_id: s?.speaker_id ?? s?.speakerId ?? n.speaker_id,
        voice_hint: s?.voice_hint ?? s?.voiceHint ?? null
      }
    }),
    detected_speakers: detected.map((d: any) => ({
      id: String(d?.id ?? ''),
      label: String(d?.label ?? d?.name ?? ''),
      voice_hint: d?.voice_hint ?? d?.voiceHint ?? null,
      suggested_name: d?.suggested_name ?? d?.suggestedName ?? null,
      name_source: d?.name_source ?? d?.nameSource ?? null,
      name_confidence: d?.name_confidence ?? d?.nameConfidence ?? null
    }))
  }
}, z.object({
  segments: z.array(SegmentOutSchema),
  detected_speakers: z.array(DetectedSpeakerSchema).optional().default([])
}))

export const RecheckCandidateSchema = z.object({
  text: z.string(),
  confidence: z.number(),
  note: z.string()
})
export const RecheckOutSchema = z.preprocess((raw: any) => {
  const o = raw && typeof raw === 'object' ? raw : {}
  let candidates: any = o.candidates
  if (!Array.isArray(candidates)) {
    if (Array.isArray(raw)) candidates = raw
    else if (Array.isArray(o.items)) candidates = o.items
    else if (Array.isArray(o.results)) candidates = o.results
    else candidates = []
  }
  const rec = o.recommendation ?? o.recommended ?? o.suggestion ?? ''
  return {
    candidates: (candidates || []).map((c: any) => {
      const cc = c && typeof c === 'object' ? c : {}
      const isUnclear = toBool(cc.is_unclear)
      return {
        text: String(cc.text ?? cc.transcription ?? cc.candidate ?? ''),
        confidence: normalizeConfidence(cc.confidence, isUnclear),
        note: String(cc.note ?? cc.reason ?? cc.explanation ?? '')
      }
    }),
    recommendation: String(rec ?? '')
  }
}, z.object({
  candidates: z.array(RecheckCandidateSchema),
  recommendation: z.string()
}))

export const TranslateItemSchema = z.object({
  id: z.string(),
  translated_text: z.string()
})
export const TranslateOutSchema = z.preprocess((raw: any) => {
  let arr: any = raw
  if (!Array.isArray(arr)) {
    if (raw && typeof raw === 'object') {
      if (Array.isArray(raw.translations)) arr = raw.translations
      else if (Array.isArray(raw.items)) arr = raw.items
      else if (Array.isArray(raw.results)) arr = raw.results
      else if (Array.isArray(raw.segments)) arr = raw.segments
      else arr = []
    } else {
      arr = []
    }
  }
  return (arr || []).map((x: any) => {
    const o = x && typeof x === 'object' ? x : {}
    return {
      id: String(o.id ?? o.segment_id ?? o.segmentId ?? ''),
      translated_text: String(o.translated_text ?? o.translatedText ?? o.translation ?? o.text ?? '')
    }
  })
}, z.array(TranslateItemSchema))

export const ActionItemSchema = z.object({
  task: z.string(),
  owner: z.string().nullable(),
  deadline: z.string().nullable()
})
export const TopicSchema = z.object({
  heading: z.string(),
  points: z.array(z.string())
})
export const SummaryOutSchema = z.preprocess((raw: any) => {
  const o = raw && typeof raw === 'object' ? raw : {}
  const decisions = Array.isArray(o.key_decisions)
    ? o.key_decisions
    : Array.isArray(o.decisions) ? o.decisions : Array.isArray(o.keyDecisions) ? o.keyDecisions : []
  const actionItems = Array.isArray(o.action_items)
    ? o.action_items
    : Array.isArray(o.actionItems) ? o.actionItems : Array.isArray(o.actions) ? o.actions : []
  const topics = Array.isArray(o.topics) ? o.topics : Array.isArray(o.topic_list) ? o.topic_list : []
  return {
    title_suggestion: String(o.title_suggestion ?? o.title ?? o.titleSuggestion ?? ''),
    overview: String(o.overview ?? o.summary ?? o.overview_text ?? ''),
    key_decisions: decisions.map((x: any) => String(x)),
    action_items: actionItems.map((a: any) => {
      const aa = a && typeof a === 'object' ? a : {}
      return {
        task: String(aa.task ?? aa.action ?? aa.description ?? ''),
        owner: aa.owner == null || String(aa.owner).trim() === '' ? null : String(aa.owner).trim(),
        deadline: aa.deadline == null || String(aa.deadline).trim() === '' ? null : String(aa.deadline).trim()
      }
    }),
    topics: topics.map((t: any) => {
      const tt = t && typeof t === 'object' ? t : {}
      const pts = Array.isArray(tt.points) ? tt.points : Array.isArray(tt.items) ? tt.items : Array.isArray(tt.bullets) ? tt.bullets : []
      return {
        heading: String(tt.heading ?? tt.title ?? tt.topic ?? ''),
        points: pts.map((p: any) => String(p))
      }
    })
  }
}, z.object({
  title_suggestion: z.string(),
  overview: z.string(),
  key_decisions: z.array(z.string()),
  action_items: z.array(ActionItemSchema),
  topics: z.array(TopicSchema)
}))

export function extractJson(text: string): any {
  const cleaned = String(text || '').trim()
  // remove markdown code fences
  let body = cleaned
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenced) body = fenced[1].trim()

  // try direct
  try { return JSON.parse(body) } catch {}

  const trySlice = (s: string, open: string, close: string): any => {
    const start = s.indexOf(open)
    const end = s.lastIndexOf(close)
    if (start !== -1 && end !== -1 && end > start) {
      try { return JSON.parse(s.slice(start, end + 1)) } catch {}
    }
    return undefined
  }

  // choose by first non-whitespace char
  const first = body.trim()[0]
  if (first === '[') {
    const r = trySlice(body, '[', ']')
    if (r !== undefined) return r
    const r2 = trySlice(body, '{', '}')
    if (r2 !== undefined) return r2
  } else {
    const r = trySlice(body, '{', '}')
    if (r !== undefined) return r
    const r2 = trySlice(body, '[', ']')
    if (r2 !== undefined) return r2
  }

  // fallback try both
  const r3 = trySlice(body, '{', '}')
  if (r3 !== undefined) return r3
  const r4 = trySlice(body, '[', ']')
  if (r4 !== undefined) return r4

  throw new Error('Gagal mengekstrak JSON dari respons AI.')
}

export interface CallGeminiOptions {
  responseMimeType?: string
  temperature?: number
  maxOutputTokens?: number
}

export async function callGemini(
  env: Env,
  apiKey: string,
  model: string,
  parts: any[],
  options?: CallGeminiOptions
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`
  const body = {
    contents: [{ parts }],
    generationConfig: {
      responseMimeType: options?.responseMimeType ?? 'application/json',
      temperature: options?.temperature ?? 0.1,
      maxOutputTokens: options?.maxOutputTokens ?? 16384
    }
  }
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) {
    const t = await res.text()
    throw new Error(`Gemini error ${res.status}: ${t.slice(0, 300)}`)
  }
  const data: any = await res.json()
  const candidate = data?.candidates?.[0]
  if (!candidate) {
    const block = data?.promptFeedback?.blockReason
    if (block) throw new Error(`Respons AI diblokir: ${block}.`)
    throw new Error('Respons AI tidak menghasilkan kandidat.')
  }
  const finishReason = candidate?.finishReason
  if (finishReason === 'MAX_TOKENS') {
    throw new Error('Respons AI terpotong karena melebihi batas token.')
  }
  if (finishReason === 'SAFETY') {
    throw new Error('Respons AI diblokir oleh filter keamanan.')
  }
  const partsArr = candidate?.content?.parts || []
  const text = partsArr
    .filter((p: any) => p && p.thought !== true)
    .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
    .join('')
  if (!text) throw new Error('Respons Gemini kosong.')
  return text
}

export function resolveApiKey(env: Env, headerKey?: string | null): string | null {
  if (headerKey && headerKey.trim()) return headerKey.trim()
  if (env.GEMINI_API_KEY) return env.GEMINI_API_KEY
  return null
}

export const ReidentifySegmentSchema = z.object({
  id: z.string().optional(),
  start_ms: z.number(),
  end_ms: z.number(),
  speaker_id: z.string().optional(),
  speaker: z.string(),
  voice_hint: z.string().nullable().optional()
})
export const ReidentifyOutSchema = z.preprocess((raw: any) => {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  let arr: any = Array.isArray(raw) ? raw : (o.segments ?? o.data ?? o.result ?? [])
  const detected = Array.isArray(o.detected_speakers) ? o.detected_speakers : Array.isArray(o.speakers) ? o.speakers : []
  return {
    segments: (arr || []).map((s: any) => ({
      id: s?.id != null ? String(s.id) : undefined,
      start_ms: normalizeMs(s?.start_ms ?? s?.start ?? s?.startMs),
      end_ms: normalizeMs(s?.end_ms ?? s?.end ?? s?.endMs),
      speaker_id: s?.speaker_id ?? s?.speakerId ?? undefined,
      speaker: String(s?.speaker ?? 'Pembicara 1'),
      voice_hint: s?.voice_hint ?? s?.voiceHint ?? null
    })),
    detected_speakers: detected.map((d: any) => ({
      id: String(d?.id ?? ''),
      label: String(d?.label ?? d?.name ?? ''),
      voice_hint: d?.voice_hint ?? d?.voiceHint ?? null,
      suggested_name: d?.suggested_name ?? d?.suggestedName ?? null,
      name_source: d?.name_source ?? d?.nameSource ?? null,
      name_confidence: d?.name_confidence ?? d?.nameConfidence ?? null
    }))
  }
}, z.object({
  segments: z.array(ReidentifySegmentSchema),
  detected_speakers: z.array(DetectedSpeakerSchema).optional().default([])
}))

export function resolveModel(env: Env, qualityMode?: string): string {
  if (qualityMode === 'accurate' && env.GEMINI_ACCURATE_MODEL && env.GEMINI_ACCURATE_MODEL.trim()) {
    return env.GEMINI_ACCURATE_MODEL.trim()
  }
  return env.GEMINI_MODEL || 'gemini-2.0-flash'
}