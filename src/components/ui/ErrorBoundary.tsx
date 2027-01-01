import React, { Component, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(err: any): State {
    return { hasError: true, message: err?.message || 'Terjadi kesalahan tak terduga.' }
  }

  componentDidCatch(err: any) {
    console.error('ErrorBoundary:', err)
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <div className="min-h-dvh flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <div className="max-w-md w-full space-y-4">
            <h1 className="text-xl font-semibold">Terjadi kesalahan pada tampilan</h1>
            <p className="text-sm text-[var(--text-secondary)]">{this.state.message}</p>
            <button
              type="button"
              className="min-h-[44px] sm:min-h-[38px] px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium"
              onClick={() => {
                this.setState({ hasError: false, message: '' })
                window.location.hash = '/'
              }}
            >
              Kembali ke Beranda
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
