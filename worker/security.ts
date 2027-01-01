export interface Env {
  ASSETS?: { fetch: (req: Request) => Promise<Response> }
  GEMINI_API_KEY?: string
  GEMINI_MODEL?: string
  GEMINI_ACCURATE_MODEL?: string
  TURNSTILE_SECRET_KEY?: string
  ALLOWED_ORIGIN?: string
  MAX_CHUNK_BYTES?: string
}

const rateMap = new Map<string, { count: number; reset: number }>()

export function securityHeaders(): Record<string, string> {
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; " +
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
      "font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; " +
      "media-src 'self' blob:; frame-src https://challenges.cloudflare.com; " +
      "worker-src 'self' blob:; child-src 'self' blob:; " +
      "connect-src 'self' https://challenges.cloudflare.com;"
  }
}

export function corsHeaders(env: Env, origin?: string | null): Record<string, string> {
  const base = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Gemini-Key, X-Turnstile-Token',
    'Access-Control-Max-Age': '86400'
  }
  const allowed = env.ALLOWED_ORIGIN?.trim()
  if (allowed && origin && origin === allowed) {
    return { ...base, 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' }
  }
  // Fail-closed: tanpa ALLOWED_ORIGIN yang cocok, jangan pantulkan origin atau '*'.
  return base
}

export async function verifyTurnstile(env: Env, token: string, ip: string): Promise<boolean> {
  if (!env.TURNSTILE_SECRET_KEY) return true
  if (!token) return false
  try {
    const fd = new FormData()
    fd.append('secret', env.TURNSTILE_SECRET_KEY)
    fd.append('response', token)
    fd.append('remoteip', ip)
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: fd })
    if (!res.ok) return false
    const data: any = await res.json()
    return data?.success === true
  } catch {
    return false
  }
}

export function rateLimit(ip: string, limit = 30, windowMs = 60000): boolean {
  const now = Date.now()
  const entry = rateMap.get(ip)
  if (!entry || now > entry.reset) {
    rateMap.set(ip, { count: 1, reset: now + windowMs })
    return true
  }
  if (entry.count >= limit) return false
  entry.count++
  return true
}

export function checkSizeAndMime(file: File | null, maxBytes: number): { ok: boolean; error?: string } {
  if (!file) return { ok: false, error: 'File audio tidak ditemukan.' }
  const allowed = ['audio/', 'video/']
  const mimeOk = allowed.some((m) => file.type.startsWith(m)) || /\.(mp3|wav|m4a|ogg|webm|mp4|mov|mkv)$/i.test(file.name)
  if (!mimeOk) return { ok: false, error: 'Tipe file tidak didukung.' }
  if (file.size > maxBytes) return { ok: false, error: `Ukuran file melebihi batas ${maxBytes} bytes.` }
  return { ok: true }
}
