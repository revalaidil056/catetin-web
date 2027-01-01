import { z } from 'zod'
import type { Env } from './security'
import {
  securityHeaders, corsHeaders, verifyTurnstile, rateLimit, checkSizeAndMime
} from './security'
import {
  transcribePrompt, recheckPrompt, translatePrompt, summarizePrompt, reidentifyPrompt
} from './prompts'
import {
  callGemini, resolveApiKey, resolveModel, extractJson,
  TranscribeOutSchema, RecheckOutSchema, TranslateOutSchema, SummaryOutSchema, ReidentifyOutSchema
} from './gemini'

function json(data: any, status = 200, env?: Env, origin?: string | null): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...securityHeaders(), ...(env ? corsHeaders(env, origin) : {}) }
  })
}

function err(msg: string, status = 400, env?: Env, origin?: string | null): Response {
  return json({ error: msg }, status, env, origin)
}

async function arrayBufferToBase64(buf: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buf)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export default {
  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    const url = new URL(request.url)
    const origin = request.headers.get('Origin')

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...securityHeaders(), ...corsHeaders(env, origin) } })
    }

    // health
    if (url.pathname === '/api/health' && request.method === 'GET') {
      const maxBytes = parseInt(env.MAX_CHUNK_BYTES || '4500000', 10)
      return json({
        ok: true,
        hasServerKey: !!env.GEMINI_API_KEY,
        modelConfigured: !!env.GEMINI_MODEL,
        modelName: env.GEMINI_MODEL || null,
        accurateModelConfigured: !!env.GEMINI_ACCURATE_MODEL,
        accurateModelName: env.GEMINI_ACCURATE_MODEL || null,
        turnstileRequired: !!env.TURNSTILE_SECRET_KEY,
        maxChunkBytes: maxBytes
      }, 200, env, origin)
    }

    if (!url.pathname.startsWith('/api/')) {
      // serve assets
      // @ts-ignore
      return env.ASSETS.fetch(request)
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
    if (!rateLimit(ip)) {
      return err('Terlalu banyak permintaan. Coba lagi nanti.', 429, env, origin)
    }

    const maxBytes = parseInt(env.MAX_CHUNK_BYTES || '4500000', 10)

    // transcribe
    if (url.pathname === '/api/transcribe' && request.method === 'POST') {
      const cl = request.headers.get('content-length')
      if (cl && Number(cl) > maxBytes) return err('Payload terlalu besar.', 413, env, origin)
      const rawByok = request.headers.get('X-Gemini-Key')
      const byokHeaderPresent = rawByok !== null
      const byokKey = rawByok ? rawByok.trim() : null
      if (byokHeaderPresent && !byokKey) return err('API key BYOK tidak valid.', 400, env, origin)
      const isByok = !!byokKey
      const turnstileToken = request.headers.get('X-Turnstile-Token') || ''
      if (!isByok && env.TURNSTILE_SECRET_KEY) {
        if (!turnstileToken) return err('Token Turnstile tidak ditemukan.', 400, env, origin)
        const ok = await verifyTurnstile(env, turnstileToken, ip)
        if (!ok) return err('Verifikasi Turnstile gagal atau kedaluwarsa.', 403, env, origin)
      }

      let form: FormData
      try { form = await request.formData() } catch { return err('Body tidak valid.', 400, env, origin) }
      const file = form.get('audio') as File | null
      const check = checkSizeAndMime(file, maxBytes)
      if (!check.ok) return err(check.error || 'File tidak valid.', 400, env, origin)

      const offsetMs = parseInt(String(form.get('offsetMs') || '0'), 10) || 0
      const chunkDurationMs = parseInt(String(form.get('chunkDurationMs') || '0'), 10) || 0
      const sourceLang = String(form.get('sourceLang') || 'auto')
      const qualityMode = String(form.get('qualityMode') || 'fast')
      const previousContext = String(form.get('previousContext') || '')
      const expectedRaw = form.get('expectedSpeakerCount')
      const expectedSpeakerCount = expectedRaw ? (parseInt(String(expectedRaw), 10) || null) : null
      const knownSpeakers = String(form.get('knownSpeakers') || '')
      let samplesMeta: any[] = []
      try { const r = form.get('speakerSamples'); if (r) samplesMeta = JSON.parse(String(r)) } catch { samplesMeta = [] }
      if (!Array.isArray(samplesMeta)) samplesMeta = []

      const apiKey = resolveApiKey(env, byokKey)
      if (!apiKey) return err('API key Gemini tidak tersedia. Masukkan BYOK atau konfigurasi server secret.', 401, env, origin)

      const model = resolveModel(env, qualityMode)
      const base64 = await arrayBufferToBase64(await file!.arrayBuffer())
      const mimeType = file!.type || 'audio/wav'

      // build multimodal parts: prompt, samples, main audio
      const parts: any[] = [{ text: transcribePrompt(sourceLang, previousContext, expectedSpeakerCount, knownSpeakers) }]
      for (let i = 0; i < Math.min(samplesMeta.length, 5); i++) {
        const meta = samplesMeta[i] || {}
        const sampleFile = form.get(`sample_${i}`) as File | null
        if (!sampleFile) continue
        const chk = checkSizeAndMime(sampleFile, maxBytes)
        if (!chk.ok) continue
        const label = String(meta.label || meta.id || `Pembicara ${i + 1}`)
        parts.push({ text: `Referensi suara untuk [${label}]:` })
        const b64 = await arrayBufferToBase64(await sampleFile.arrayBuffer())
        parts.push({ inlineData: { mimeType: sampleFile.type || 'audio/wav', data: b64 } })
      }
      parts.push({ text: 'Audio utama untuk ditranskripsi:' })
      parts.push({ inlineData: { mimeType, data: base64 } })

      let text: string
      try {
        text = await callGemini(env, apiKey, model, parts)
      } catch (e: any) {
        return err(e?.message || 'Gagal transkripsi.', 502, env, origin)
      }

      let parsed: any
      try { parsed = extractJson(text) } catch (e: any) { return err(`${e?.message || 'JSON invalid.'} (panjang respons ${text.length})`, 502, env, origin) }
      let validated: any
      try { validated = TranscribeOutSchema.parse(parsed) } catch (e: any) {
        const issues = Array.isArray(e?.issues) ? e.issues.map((i: any) => (i.path || []).join('.')).filter(Boolean).join(', ') : ''
        return err(`Format respons AI tidak valid: ${issues || e?.message || 'validasi gagal'} (panjang respons ${text.length}).`, 502, env, origin)
      }

      // timestamp sanity check / estimation
      const segsIn = validated.segments || []
      const needsEstimate = segsIn.length >= 3 && (
        segsIn.filter((s: any) => (s.start_ms || 0) === 0).length > segsIn.length / 2 ||
        new Set(segsIn.map((s: any) => s.start_ms)).size === 1
      )
      if (needsEstimate) {
        const totalChars = segsIn.reduce((a: number, s: any) => a + Math.max(1, String(s.raw_text || '').length), 0)
        const dur = chunkDurationMs > 0 ? chunkDurationMs : (segsIn[segsIn.length - 1]?.end_ms || 60000)
        let cursor = 0
        for (const s of segsIn) {
          const w = Math.max(1, String(s.raw_text || '').length)
          const part = Math.round((w / totalChars) * dur)
          s.start_ms = cursor
          s.end_ms = Math.min(dur, cursor + Math.max(500, part))
          cursor = s.end_ms
          s.timestamp_estimated = true
        }
      }

      const segments = segsIn.map((s: any) => ({
        start_ms: s.start_ms + offsetMs,
        end_ms: s.end_ms + offsetMs,
        speaker_id: s.speaker_id,
        speaker: s.speaker,
        raw_text: s.raw_text,
        confidence: s.confidence,
        is_unclear: s.is_unclear,
        unclear_guess: s.unclear_guess ?? null,
        unclear_reason: s.unclear_reason ?? null,
        voice_hint: s.voice_hint ?? null,
        timestamp_estimated: !!s.timestamp_estimated
      }))

      return json({ segments, detected_speakers: validated.detected_speakers || [] }, 200, env, origin)
    }

    // recheck-segment
    if (url.pathname === '/api/recheck-segment' && request.method === 'POST') {
      const cl = request.headers.get('content-length')
      if (cl && Number(cl) > maxBytes) return err('Payload terlalu besar.', 413, env, origin)
      const rawByok = request.headers.get('X-Gemini-Key')
      const byokHeaderPresent = rawByok !== null
      const byokKey = rawByok ? rawByok.trim() : null
      if (byokHeaderPresent && !byokKey) return err('API key BYOK tidak valid.', 400, env, origin)
      const isByok = !!byokKey
      const turnstileToken = request.headers.get('X-Turnstile-Token') || ''
      if (!isByok && env.TURNSTILE_SECRET_KEY) {
        if (!turnstileToken) return err('Token Turnstile tidak ditemukan.', 400, env, origin)
        const ok = await verifyTurnstile(env, turnstileToken, ip)
        if (!ok) return err('Verifikasi Turnstile gagal atau kedaluwarsa.', 403, env, origin)
      }

      let form: FormData
      try { form = await request.formData() } catch { return err('Body tidak valid.', 400, env, origin) }
      const file = form.get('audio') as File | null
      const check = checkSizeAndMime(file, maxBytes)
      if (!check.ok) return err(check.error || 'File tidak valid.', 400, env, origin)

      const currentText = String(form.get('currentText') || '')
      const beforeContext = String(form.get('beforeContext') || '')
      const afterContext = String(form.get('afterContext') || '')
      const sourceLang = String(form.get('sourceLang') || 'auto')

      const apiKey = resolveApiKey(env, byokKey)
      if (!apiKey) return err('API key Gemini tidak tersedia.', 401, env, origin)

      const model = resolveModel(env)
      const base64 = await arrayBufferToBase64(await file!.arrayBuffer())
      const mimeType = file!.type || 'audio/wav'

      let text: string
      try {
        text = await callGemini(env, apiKey, model, [
          { text: recheckPrompt(sourceLang, currentText, beforeContext, afterContext) },
          { inlineData: { mimeType, data: base64 } }
        ])
      } catch (e: any) { return err(e?.message || 'Gagal recheck.', 502, env, origin) }

      let parsed: any
      try { parsed = extractJson(text) } catch (e: any) { return err(`${e?.message || 'JSON invalid.'} (panjang respons ${text.length})`, 502, env, origin) }
      let validated: any
      try { validated = RecheckOutSchema.parse(parsed) } catch (e: any) {
        const issues = Array.isArray(e?.issues) ? e.issues.map((i: any) => (i.path || []).join('.')).filter(Boolean).join(', ') : ''
        return err(`Format respons AI tidak valid: ${issues || e?.message || 'validasi gagal'} (panjang respons ${text.length}).`, 502, env, origin)
      }

      return json(validated, 200, env, origin)
    }

    // reidentify-speakers
    if (url.pathname === '/api/reidentify-speakers' && request.method === 'POST') {
      const cl = request.headers.get('content-length')
      if (cl && Number(cl) > maxBytes) return err('Payload terlalu besar.', 413, env, origin)
      const rawByok = request.headers.get('X-Gemini-Key')
      const byokHeaderPresent = rawByok !== null
      const byokKey = rawByok ? rawByok.trim() : null
      if (byokHeaderPresent && !byokKey) return err('API key BYOK tidak valid.', 400, env, origin)
      const isByok = !!byokKey
      const turnstileToken = request.headers.get('X-Turnstile-Token') || ''
      if (!isByok && env.TURNSTILE_SECRET_KEY) {
        if (!turnstileToken) return err('Token Turnstile tidak ditemukan.', 400, env, origin)
        const ok = await verifyTurnstile(env, turnstileToken, ip)
        if (!ok) return err('Verifikasi Turnstile gagal atau kedaluwarsa.', 403, env, origin)
      }

      let form: FormData
      try { form = await request.formData() } catch { return err('Body tidak valid.', 400, env, origin) }
      const file = form.get('audio') as File | null
      const check = checkSizeAndMime(file, maxBytes)
      if (!check.ok) return err(check.error || 'File tidak valid.', 400, env, origin)

      const sourceLang = String(form.get('sourceLang') || 'auto')
      const expectedRaw = form.get('expectedSpeakerCount')
      const expectedSpeakerCount = expectedRaw ? (parseInt(String(expectedRaw), 10) || null) : null
      const knownSpeakers = String(form.get('knownSpeakers') || '')
      const qualityMode = String(form.get('qualityMode') || 'fast')
      let segments: any[] = []
      try { const r = form.get('segments'); if (r) segments = JSON.parse(String(r)) } catch { segments = [] }
      if (!Array.isArray(segments)) segments = []

      let samplesMeta: any[] = []
      try { const r = form.get('speakerSamples'); if (r) samplesMeta = JSON.parse(String(r)) } catch { samplesMeta = [] }
      if (!Array.isArray(samplesMeta)) samplesMeta = []

      const apiKey = resolveApiKey(env, byokKey)
      if (!apiKey) return err('API key Gemini tidak tersedia.', 401, env, origin)

      const model = resolveModel(env, qualityMode)
      const base64 = await arrayBufferToBase64(await file!.arrayBuffer())
      const mimeType = file!.type || 'audio/wav'

      const parts: any[] = [{ text: reidentifyPrompt(sourceLang, expectedSpeakerCount, knownSpeakers) }]
      parts.push({ text: 'Segmen yang sudah ada (jangan ubah teksnya): ' + JSON.stringify(segments.map((s: any) => ({ id: s.id, start_ms: s.start_ms, end_ms: s.end_ms }))) })
      for (let i = 0; i < Math.min(samplesMeta.length, 5); i++) {
        const meta = samplesMeta[i] || {}
        const sampleFile = form.get(`sample_${i}`) as File | null
        if (!sampleFile) continue
        const chk = checkSizeAndMime(sampleFile, maxBytes)
        if (!chk.ok) continue
        const label = String(meta.label || meta.id || `Pembicara ${i + 1}`)
        parts.push({ text: `Referensi suara untuk [${label}]:` })
        const b64 = await arrayBufferToBase64(await sampleFile.arrayBuffer())
        parts.push({ inlineData: { mimeType: sampleFile.type || 'audio/wav', data: b64 } })
      }
      parts.push({ text: 'Audio utama:' })
      parts.push({ inlineData: { mimeType, data: base64 } })

      let text: string
      try {
        text = await callGemini(env, apiKey, model, parts)
      } catch (e: any) { return err(e?.message || 'Gagal reidentifikasi.', 502, env, origin) }

      let parsed: any
      try { parsed = extractJson(text) } catch (e: any) { return err(`${e?.message || 'JSON invalid.'} (panjang respons ${text.length})`, 502, env, origin) }
      let validated: any
      try { validated = ReidentifyOutSchema.parse(parsed) } catch (e: any) {
        const issues = Array.isArray(e?.issues) ? e.issues.map((i: any) => (i.path || []).join('.')).filter(Boolean).join(', ') : ''
        return err(`Format respons AI tidak valid: ${issues || e?.message || 'validasi gagal'} (panjang respons ${text.length}).`, 502, env, origin)
      }

      const inputById = new Map(segments.map((s: any) => [String(s.id), s]))
      const inputByRange = new Map(segments.map((s: any) => [`${s.start_ms}|${s.end_ms}`, s]))
      const outSegs = (validated.segments || []).map((s: any) => {
        const match = (s.id != null && inputById.get(String(s.id))) || inputByRange.get(`${s.start_ms}|${s.end_ms}`)
        if (match) {
          return { ...s, start_ms: match.start_ms, end_ms: match.end_ms }
        }
        return s
      })
      return json({ segments: outSegs, detected_speakers: validated.detected_speakers || [] }, 200, env, origin)
    }

    // translate
    if (url.pathname === '/api/translate' && request.method === 'POST') {
      const cl = request.headers.get('content-length')
      if (cl && Number(cl) > maxBytes) return err('Payload terlalu besar.', 413, env, origin)
      const rawByok = request.headers.get('X-Gemini-Key')
      const byokHeaderPresent = rawByok !== null
      const byokKey = rawByok ? rawByok.trim() : null
      if (byokHeaderPresent && !byokKey) return err('API key BYOK tidak valid.', 400, env, origin)
      const isByok = !!byokKey
      const turnstileToken = request.headers.get('X-Turnstile-Token') || ''
      if (!isByok && env.TURNSTILE_SECRET_KEY) {
        if (!turnstileToken) return err('Token Turnstile tidak ditemukan.', 400, env, origin)
        const ok = await verifyTurnstile(env, turnstileToken, ip)
        if (!ok) return err('Verifikasi Turnstile gagal atau kedaluwarsa.', 403, env, origin)
      }

      let body: any
      try { body = await request.json() } catch { return err('Body tidak valid.', 400, env, origin) }
      const schema = z.object({
        segments: z.array(z.object({ id: z.string(), text: z.string() })),
        sourceLang: z.string(),
        targetLang: z.string(),
        tone: z.enum(['verbatim', 'rapi', 'formal'])
      })
      let input: any
      try { input = schema.parse(body) } catch { return err('Parameter tidak valid.', 400, env, origin) }

      const apiKey = resolveApiKey(env, byokKey)
      if (!apiKey) return err('API key Gemini tidak tersedia.', 401, env, origin)

      const model = resolveModel(env)
      const batchSize = 20
      const collected: any[] = []
      try {
        for (let i = 0; i < input.segments.length; i += batchSize) {
          const batch = input.segments.slice(i, i + batchSize)
          const prompt = translatePrompt(input.sourceLang, input.targetLang, input.tone) + '\n\nINPUT:\n' + JSON.stringify(batch)
          const text = await callGemini(env, apiKey, model, [{ text: prompt }], { temperature: 0.2, maxOutputTokens: 16384 })
          let parsed: any
          try { parsed = extractJson(text) } catch (e: any) { throw new Error(`${e?.message || 'JSON invalid.'} (panjang respons ${text.length})`) }
          let validated: any
          try { validated = TranslateOutSchema.parse(parsed) } catch (e: any) {
            const issues = Array.isArray(e?.issues) ? e.issues.map((i: any) => (i.path || []).join('.')).filter(Boolean).join(', ') : ''
            throw new Error(`Format respons AI tidak valid: ${issues || e?.message || 'validasi gagal'} (panjang respons ${text.length}).`)
          }
          collected.push(...validated)
        }
      } catch (e: any) {
        return err(e?.message || 'Gagal terjemah.', 502, env, origin)
      }

      // ensure 1:1 id order
      const map = new Map(collected.map((v: any) => [v.id, v.translated_text]))
      const result = input.segments.map((s: any) => ({ id: s.id, translated_text: map.get(s.id) ?? '' }))
      return json({ translations: result }, 200, env, origin)
    }

    // summarize
    if (url.pathname === '/api/summarize' && request.method === 'POST') {
      const cl = request.headers.get('content-length')
      if (cl && Number(cl) > maxBytes) return err('Payload terlalu besar.', 413, env, origin)
      const rawByok = request.headers.get('X-Gemini-Key')
      const byokHeaderPresent = rawByok !== null
      const byokKey = rawByok ? rawByok.trim() : null
      if (byokHeaderPresent && !byokKey) return err('API key BYOK tidak valid.', 400, env, origin)
      const isByok = !!byokKey
      const turnstileToken = request.headers.get('X-Turnstile-Token') || ''
      if (!isByok && env.TURNSTILE_SECRET_KEY) {
        if (!turnstileToken) return err('Token Turnstile tidak ditemukan.', 400, env, origin)
        const ok = await verifyTurnstile(env, turnstileToken, ip)
        if (!ok) return err('Verifikasi Turnstile gagal atau kedaluwarsa.', 403, env, origin)
      }

      let body: any
      try { body = await request.json() } catch { return err('Body tidak valid.', 400, env, origin) }
      const schema = z.object({
        segments: z.array(z.object({ timecode: z.string(), speaker: z.string(), text: z.string() })),
        targetLang: z.string()
      })
      let input: any
      try { input = schema.parse(body) } catch { return err('Parameter tidak valid.', 400, env, origin) }

      const apiKey = resolveApiKey(env, byokKey)
      if (!apiKey) return err('API key Gemini tidak tersedia.', 401, env, origin)

      const model = resolveModel(env)
      const prompt = summarizePrompt(input.targetLang) + '\n\nTRANSCRIPT:\n' + JSON.stringify(input.segments)
      let text: string
      try {
        text = await callGemini(env, apiKey, model, [{ text: prompt }], { temperature: 0.2 })
      } catch (e: any) { return err(e?.message || 'Gagal ringkas.', 502, env, origin) }

      let parsed: any
      try { parsed = extractJson(text) } catch (e: any) { return err(`${e?.message || 'JSON invalid.'} (panjang respons ${text.length})`, 502, env, origin) }
      let validated: any
      try { validated = SummaryOutSchema.parse(parsed) } catch (e: any) {
        const issues = Array.isArray(e?.issues) ? e.issues.map((i: any) => (i.path || []).join('.')).filter(Boolean).join(', ') : ''
        return err(`Format respons AI tidak valid: ${issues || e?.message || 'validasi gagal'} (panjang respons ${text.length}).`, 502, env, origin)
      }

      return json(validated, 200, env, origin)
    }

    return err('Not found', 404, env, origin)
  }
}
