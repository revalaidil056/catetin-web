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
  onToken?: (token: string) => void
  onExpire?: () => void
  onError?: (message: string) => void
}

const TurnstileWidget = forwardRef<TurnstileWidgetHandle, TurnstileWidgetProps>(
  ({ turnstileRequired = false, isByok = false, theme = 'light', onToken, onExpire, onError }, ref) => {
    const siteKey = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string) || ''
    const enabled = turnstileRequired && !isByok && !!siteKey

    const containerRef = useRef<HTMLDivElement>(null)
    const widgetIdRef = useRef<string | null>(null)
    const resolverRef = useRef<((token: string) => void) | null>(null)
    const rejecterRef = useRef<((err: Error) => void) | null>(null)

    const [scriptReady, setScriptReady] = useState(false)
    const [scriptError, setScriptError] = useState(false)

    // Muat skrip Cloudflare secara dinamis hanya saat widget aktif.
    useEffect(() => {
      if (!enabled) return
      if (window.turnstile) {
        setScriptReady(true)
        return
      }
      const existing = document.querySelector('script[data-turnstile-loader="true"]') as HTMLScriptElement | null
      if (existing) {
        const onLoad = () => setScriptReady(true)
        const onErrorLoad = () => {
          setScriptError(true)
          onError?.('Gagal memuat skrip Turnstile. Coba nonaktifkan pemblokir iklan atau gunakan API key pribadi di Pengaturan.')
        }
        existing.addEventListener('load', onLoad)
        existing.addEventListener('error', onErrorLoad)
        return () => {
          existing.removeEventListener('load', onLoad)
          existing.removeEventListener('error', onErrorLoad)
        }
      }
      const script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.defer = true
      script.dataset.turnstileLoader = 'true'
      script.onload = () => setScriptReady(true)
      script.onerror = () => {
        setScriptError(true)
        onError?.('Gagal memuat skrip Turnstile. Coba nonaktifkan pemblokir iklan atau gunakan API key pribadi di Pengaturan.')
      }
      document.head.appendChild(script)
      return () => {
        // Biarkan skrip tetap tersedia untuk penggunaan berikutnya.
      }
    }, [enabled, onError])

    // Render widget secara eksplisit.
    useEffect(() => {
      if (!enabled || !scriptReady || !containerRef.current || !window.turnstile) return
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
        callback: (token: string) => {
          onToken?.(token)
          if (resolverRef.current) {
            resolverRef.current(token)
            resolverRef.current = null
            rejecterRef.current = null
          }
        },
        'expired-callback': () => {
          onExpire?.()
        },
        'error-callback': () => {
          onError?.('Verifikasi Turnstile gagal. Silakan coba lagi.')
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
    }, [enabled, scriptReady, siteKey, theme, onToken, onExpire, onError])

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

    if (!enabled) return null
    if (scriptError) {
      return (
        <div className="text-sm text-[var(--status-danger-text)]">
          Gagal memuat verifikasi Turnstile (mungkin diblokir pemblokir iklan). Gunakan API key pribadi di Pengaturan.
        </div>
      )
    }
    return <div ref={containerRef} className="min-h-[65px]" />
  }
)

TurnstileWidget.displayName = 'TurnstileWidget'

export default TurnstileWidget