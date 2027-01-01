import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement | string, options: any) => string
      reset: (widgetId?: string) => void
      remove: (widgetId: string) => void
      getResponse: (widgetId?: string) => string | undefined
    }
  }
}

export interface TurnstileWidgetHandle {
  reset: () => void
  getFreshToken: () => Promise<string>
}

interface TurnstileWidgetProps {
  turnstileRequired?: boolean
  isByok?: boolean
  theme?: 'light' | 'dark'
  appearance?: 'always' | 'execute' | 'interaction-only'
  size?: 'normal' | 'compact' | 'flexible'
  onToken?: (token: string) => void
  onExpire?: () => void
  onError?: (message: string) => void
  onBeforeInteractive?: () => void
  onAfterInteractive?: () => void
}

// Loader singleton: muat skrip Cloudflare Turnstile hanya sekali di DOM.
let turnstileScriptPromise: Promise<void> | null = null

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('window tidak tersedia'))
  if (window.turnstile) return Promise.resolve()
  if (turnstileScriptPromise) return turnstileScriptPromise

  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[data-turnstile-loader="true"]') as HTMLScriptElement | null
    if (existing) {
      const finish = () => {
        if (window.turnstile) resolve()
        else reject(new Error('Skrip Turnstile tidak termuat.'))
      }
      existing.addEventListener('load', finish, { once: true })
      existing.addEventListener('error', () => reject(new Error('Gagal memuat skrip Turnstile.')), { once: true })
      // Jika skrip sudah selesai dimuat sebelum listener dipasang.
      if (window.turnstile) finish()
      return
    }

    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.defer = true
    script.dataset.turnstileLoader = 'true'
    script.onload = () => {
      if (window.turnstile) resolve()
      else reject(new Error('Skrip Turnstile tidak termuat.'))
    }
    script.onerror = () => reject(new Error('Gagal memuat skrip Turnstile.'))
    document.head.appendChild(script)
  }).catch((err) => {
    // Reset promise agar percobaan berikutnya dapat mencoba ulang.
    turnstileScriptPromise = null
    throw err
  })

  return turnstileScriptPromise
}

function turnstileErrorMessage(errorCode?: string): string {
  if (!errorCode) return 'Verifikasi Turnstile gagal. Silakan coba lagi.'
  return `Verifikasi Turnstile gagal (kode: ${errorCode}). Silakan coba lagi.`
}

const TurnstileWidget = forwardRef<TurnstileWidgetHandle, TurnstileWidgetProps>(
  ({ turnstileRequired = false, isByok = false, theme = 'light', appearance = 'interaction-only', size = 'normal', onToken, onExpire, onError, onBeforeInteractive, onAfterInteractive }, ref) => {
    const siteKey = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string) || ''
    const enabled = turnstileRequired && !isByok && !!siteKey

    const containerRef = useRef<HTMLDivElement>(null)
    const widgetIdRef = useRef<string | null>(null)
    const resolverRef = useRef<((token: string) => void) | null>(null)
    const rejecterRef = useRef<((err: Error) => void) | null>(null)

    // Simpan callback terbaru di ref agar useEffect render tidak bergantung pada identitasnya.
    const onTokenRef = useRef(onToken)
    const onExpireRef = useRef(onExpire)
    const onErrorRef = useRef(onError)
    const onBeforeInteractiveRef = useRef(onBeforeInteractive)
    const onAfterInteractiveRef = useRef(onAfterInteractive)
    onTokenRef.current = onToken
    onExpireRef.current = onExpire
    onErrorRef.current = onError
    onBeforeInteractiveRef.current = onBeforeInteractive
    onAfterInteractiveRef.current = onAfterInteractive

    const [scriptReady, setScriptReady] = useState(false)
    const [scriptError, setScriptError] = useState(false)
    const [errorCode, setErrorCode] = useState<string | null>(null)

    // Muat skrip Cloudflare secara dinamis hanya saat widget aktif.
    useEffect(() => {
      if (!enabled) return
      let cancelled = false
      setScriptError(false)
      setErrorCode(null)
      loadTurnstileScript()
        .then(() => {
          if (!cancelled) setScriptReady(true)
        })
        .catch(() => {
          if (!cancelled) {
            setScriptError(true)
            setScriptReady(false)
            const msg = 'Gagal memuat skrip Turnstile. Coba nonaktifkan pemblokir iklan atau gunakan API key pribadi di Pengaturan.'
            onErrorRef.current?.(msg)
          }
        })
      return () => {
        cancelled = true
      }
    }, [enabled])

    // Render widget secara eksplisit. Dependency hanya siteKey dan theme (serta kesiapan skrip).
    useEffect(() => {
      if (!enabled || !scriptReady || !containerRef.current || !window.turnstile) return

      // Bersihkan widget sebelumnya bila ada.
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current)
        } catch {
          // Abaikan kegagalan pembersihan.
        }
        widgetIdRef.current = null
      }

      const id = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme,
        appearance,
        size,
        callback: (token: string) => {
          setErrorCode(null)
          onTokenRef.current?.(token)
          if (resolverRef.current) {
            resolverRef.current(token)
            resolverRef.current = null
            rejecterRef.current = null
          }
        },
        'expired-callback': () => {
          onExpireRef.current?.()
        },
        'before-interactive-callback': () => {
          onBeforeInteractiveRef.current?.()
        },
        'after-interactive-callback': () => {
          onAfterInteractiveRef.current?.()
        },
        'error-callback': (code?: string) => {
          const c = code ? String(code) : undefined
          setErrorCode(c || 'error')
          const msg = turnstileErrorMessage(c)
          onErrorRef.current?.(msg)
          if (rejecterRef.current) {
            rejecterRef.current(new Error(msg))
            resolverRef.current = null
            rejecterRef.current = null
          }
        },
        'timeout-callback': () => {
          setErrorCode('timeout')
          const msg = 'Verifikasi Turnstile kedaluwarsa. Silakan ulangi verifikasi.'
          onErrorRef.current?.(msg)
          if (rejecterRef.current) {
            rejecterRef.current(new Error(msg))
            resolverRef.current = null
            rejecterRef.current = null
          }
        }
      })
      widgetIdRef.current = id

      return () => {
        if (widgetIdRef.current && window.turnstile) {
          try {
            window.turnstile.remove(widgetIdRef.current)
          } catch {
            // Abaikan kegagalan pembersihan.
          }
        }
        widgetIdRef.current = null
      }
    }, [enabled, scriptReady, siteKey, theme, appearance, size])

    useImperativeHandle(
      ref,
      () => ({
        reset: () => {
          if (widgetIdRef.current && window.turnstile) {
            try {
              window.turnstile.reset(widgetIdRef.current)
            } catch {
              // Abaikan kegagalan reset.
            }
          }
          setErrorCode(null)
        },
        getFreshToken: () =>
          new Promise<string>((resolve, reject) => {
            if (!enabled) {
              reject(new Error('Turnstile tidak aktif.'))
              return
            }
            resolverRef.current = resolve
            rejecterRef.current = reject
            if (widgetIdRef.current && window.turnstile) {
              try {
                window.turnstile.reset(widgetIdRef.current)
              } catch {
                const response = window.turnstile.getResponse?.(widgetIdRef.current)
                if (response) {
                  resolverRef.current = null
                  rejecterRef.current = null
                  resolve(response)
                  return
                }
                resolverRef.current = null
                rejecterRef.current = null
                reject(new Error('Verifikasi Turnstile gagal. Silakan ulangi verifikasi.'))
                return
              }
            } else {
              resolverRef.current = null
              rejecterRef.current = null
              reject(new Error('Widget Turnstile belum siap.'))
              return
            }
            window.setTimeout(() => {
              if (resolverRef.current) {
                resolverRef.current = null
                rejecterRef.current = null
                reject(new Error('Verifikasi Turnstile kedaluwarsa atau gagal. Silakan ulangi verifikasi.'))
              }
            }, 30000)
          })
      }),
      [enabled]
    )

    const handleRetry = () => {
      setErrorCode(null)
      setScriptError(false)
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.reset(widgetIdRef.current)
        } catch {
          // Abaikan kegagalan reset.
        }
      }
    }

    if (!enabled) return null
    if (scriptError) {
      return (
        <div className="space-y-2 text-sm text-[var(--status-danger-text)]">
          <div>Gagal memuat verifikasi Turnstile (mungkin diblokir pemblokir iklan). Gunakan API key pribadi di Pengaturan.</div>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center min-h-[32px] px-3 rounded-lg border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
          >
            Coba Ulang Verifikasi
          </button>
        </div>
      )
    }
    return (
      <div className="space-y-2">
        <div ref={containerRef} className="min-h-[65px]" />
        {errorCode && (
          <div className="space-y-2 text-sm text-[var(--status-danger-text)]">
            <div>{turnstileErrorMessage(errorCode === 'error' ? undefined : errorCode)}</div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center min-h-[32px] px-3 rounded-lg border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
              >
                Coba Ulang Verifikasi
              </button>
              <span className="text-xs text-[var(--text-secondary)]">
                Atau gunakan API key pribadi (BYOK) di menu Pengaturan.
              </span>
            </div>
          </div>
        )}
      </div>
    )
  }
)

TurnstileWidget.displayName = 'TurnstileWidget'

export default TurnstileWidget