import { useAppStore } from '../stores/appStore'

const API_BASE = ''

async function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)) }

export interface ApiOptions {
  turnstileToken?: string
  retries?: number
}

export async function apiFetch(path: string, init: RequestInit = {}, opts: ApiOptions = {}): Promise<Response> {
  const retries = opts.retries ?? 3
  const byok = useAppStore.getState().byokKey
  const headers = new Headers(init.headers || {})
  if (byok) headers.set('X-Gemini-Key', byok)
  if (opts.turnstileToken) headers.set('X-Turnstile-Token', opts.turnstileToken)
  let attempt = 0
  while (true) {
    const res = await fetch(API_BASE + path, { ...init, headers })
    if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
      if (attempt < retries) {
        const backoff = Math.pow(2, attempt) * 500 + Math.random() * 250
        await sleep(backoff)
        attempt++
        continue
      }
    }
    return res
  }
}

export async function apiJson<T>(path: string, init: RequestInit = {}, opts: ApiOptions = {}): Promise<T> {
  const res = await apiFetch(path, init, opts)
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}
