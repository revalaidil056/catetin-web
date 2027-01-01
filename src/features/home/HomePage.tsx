import React, { useState, useRef, useEffect, useId } from 'react'
import AppShell from '../../components/layout/AppShell'
import PrivacyNoticeBanner from '../../components/modals/PrivacyNoticeBanner'
import ThemeToggle from '../../components/layout/ThemeToggle'
import CatetinLogo from '../../components/ui/CatetinLogo'
import Button from '../../components/ui/Button'
import Select from '../../components/ui/Select'
import Badge from '../../components/ui/Badge'
import TurnstileWidget from '../../components/ui/TurnstileWidget'
import type { TurnstileWidgetHandle } from '../../components/ui/TurnstileWidget'
import SettingsByokModal from '../../components/modals/SettingsByokModal'
import ConfirmDeleteModal from '../../components/modals/ConfirmDeleteModal'
import { useAppStore } from '../../stores/appStore'
import { useRecorder } from '../../hooks/useRecorder'
import { useTranscribePipeline } from '../../hooks/useTranscribePipeline'
import { db } from '../../lib/db'
import { loadDemoMeeting } from '../../lib/demoData'
import { formatTimecode } from '../../lib/formatters'
import { Upload, Mic, Square, Settings, ChevronDown, ChevronUp, FileAudio, Trash2, Play } from 'lucide-react'
import type { Meeting } from '../../types'

const LANG_OPTIONS = [
  { value: 'auto', label: 'Deteksi Otomatis' },
  { value: 'id', label: 'Indonesia' },
  { value: 'en', label: 'Inggris' },
  { value: 'ja', label: 'Jepang' },
  { value: 'ko', label: 'Korea' },
  { value: 'zh', label: 'Mandarin' },
  { value: 'ar', label: 'Arab' },
  { value: 'su', label: 'Sunda' },
  { value: 'jv', label: 'Jawa' },
  { value: 'fr', label: 'Prancis' },
  { value: 'de', label: 'Jerman' },
  { value: 'es', label: 'Spanyol' }
]

export default function HomePage({ onOpenStudio }: { onOpenStudio: (id: string) => void }) {
  const toast = useAppStore((s) => s.toast)
  const byokKey = useAppStore((s) => s.byokKey)
  const theme = useAppStore((s) => s.theme)
  const mode = byokKey ? 'BYOK' : 'Server'

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [sourceLang, setSourceLang] = useState('auto')
  const [title, setTitle] = useState('')
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Meeting | null>(null)

  const [file, setFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const recorder = useRecorder()
  const sampleRecorder = useRecorder()
  const pipeline = useTranscribePipeline()
  const [transcribeError, setTranscribeError] = useState<string | null>(null)

  const [speakersOpen, setSpeakersOpen] = useState(false)
  const [expectedSpeakerCount, setExpectedSpeakerCount] = useState<number | null>(null)
  const [speakerEntries, setSpeakerEntries] = useState<
    { id: string; label: string; sampleBlob?: Blob | null; sampleSource?: 'mic' | 'upload' | null }[]
  >([])
  const [nameInput, setNameInput] = useState('')
  const [autoName, setAutoName] = useState(true)
  const [sampleTargetId, setSampleTargetId] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [qualityMode, setQualityMode] = useState<'fast' | 'accurate'>('fast')
  const [accurateConfigured, setAccurateConfigured] = useState(false)
  const [turnstileRequired, setTurnstileRequired] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState('')
  const turnstileWidgetRef = useRef<TurnstileWidgetHandle | null>(null)
  const titleRef = useRef(title)
  titleRef.current = title

  const titleInputId = useId()
  const langSelectId = useId()
  const speakerCountId = useId()
  const speakerNamesId = useId()

  useEffect(() => {
    refresh()
  }, [])

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: any) => {
        if (d?.accurateModelConfigured) setAccurateConfigured(true)
        if (d?.turnstileRequired) setTurnstileRequired(true)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!sampleRecorder.isRecording && sampleRecorder.blob && sampleTargetId) {
      setSpeakerEntries((prev) =>
        prev.map((e) =>
          e.id === sampleTargetId ? { ...e, sampleBlob: sampleRecorder.blob, sampleSource: 'mic' } : e
        )
      )
      setSampleTargetId(null)
      toast('Sampel suara tersimpan', 'success')
    }
  }, [sampleRecorder.isRecording, sampleRecorder.blob, sampleTargetId, toast])

  async function refresh() {
    setHistoryLoading(true)
    setHistoryError(null)
    try {
      const list = await db.meetings.orderBy('createdAt').reverse().toArray()
      setMeetings(list)
    } catch (e: any) {
      setHistoryError(e?.message || 'Tidak dapat membaca riwayat rapat dari browser.')
    } finally {
      setHistoryLoading(false)
    }
  }

  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items
      if (!items) return
      for (const it of items) {
        if (it.kind === 'file') {
          const f = it.getAsFile()
          if (f) {
            setFile(f)
            setTranscribeError(null)
            toast('File ditempel dari clipboard', 'success')
            if (!titleRef.current) setTitle(f.name.replace(/\.[^.]+$/, ''))
          }
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [toast])

  function handleFile(f: File) {
    setFile(f)
    setTranscribeError(null)
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, ''))
  }

  function addSpeakerNames(raw: string) {
    const parts = raw
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (parts.length === 0) return
    const next = [...speakerEntries]
    for (const p of parts) {
      if (next.some((e) => e.label.toLowerCase() === p.toLowerCase())) continue
      next.push({ id: `spk_${next.length + 1}`, label: p, sampleBlob: null, sampleSource: null })
    }
    setSpeakerEntries(next.map((e, i) => ({ ...e, id: `spk_${i + 1}` })))
  }

  function removeSpeaker(id: string) {
    setSpeakerEntries((prev) =>
      prev.filter((e) => e.id !== id).map((e, i) => ({ ...e, id: `spk_${i + 1}` }))
    )
  }

  async function uploadSample(id: string, sampleFile: File) {
    try {
      const { decodeAudioFile, processToMono16k, sliceAudioSnippet } = await import('../../lib/audioProcessor')
      const buf = await decodeAudioFile(sampleFile)
      const processed = await processToMono16k(buf)
      const blob = await sliceAudioSnippet(processed, 0, Math.min(processed.duration * 1000, 5000), 0)
      setSpeakerEntries((prev) =>
        prev.map((e) => (e.id === id ? { ...e, sampleBlob: blob, sampleSource: 'upload' } : e))
      )
      toast('Sampel suara diunggah', 'success')
    } catch {
      toast('Gagal memproses klip suara', 'error')
    }
  }

  async function startTranscribe() {
    const targetFile =
      file ||
      (recorder.blob ? new File([recorder.blob], 'rekaman.webm', { type: recorder.blob.type }) : null)
    if (!targetFile) {
      setTranscribeError('Pilih file audio/video atau rekam dari mikrofon terlebih dahulu.')
      return
    }
    setTranscribeError(null)
    const byok = byokKey
    const turnstileActive = turnstileRequired && !byok
    if (turnstileActive && !turnstileToken) {
      setTranscribeError('Verifikasi Turnstile belum selesai. Silakan selesaikan verifikasi terlebih dahulu.')
      return
    }
    try {
      const meeting = await pipeline.run({
        title: title.trim() || targetFile.name.replace(/\.[^.]+$/, ''),
        sourceLang,
        file: targetFile,
        mediaBlob: targetFile,
        mediaType: targetFile.type,
        mediaName: targetFile.name,
        expectedSpeakerCount,
        qualityMode,
        knownSpeakers: speakerEntries.map((e) => ({ id: e.id, label: e.label })),
        samples: speakerEntries
          .filter((e) => e.sampleBlob)
          .map((e) => ({ id: e.id, label: e.label, blob: e.sampleBlob! })),
        turnstileToken: turnstileActive ? turnstileToken : undefined,
        getTurnstileToken: turnstileActive
          ? async () => {
              const fresh = await turnstileWidgetRef.current?.getFreshToken()
              if (!fresh) throw new Error('Verifikasi Turnstile gagal. Silakan ulangi verifikasi.')
              setTurnstileToken(fresh)
              return fresh
            }
          : undefined,
        resetTurnstile: turnstileActive ? () => turnstileWidgetRef.current?.reset() : undefined
      })
      toast('Transkripsi selesai', 'success')
      await refresh()
      onOpenStudio(meeting.id)
    } catch (e: any) {
      const msg = e?.message || 'Gagal memproses transkripsi. Periksa koneksi atau API key di Pengaturan.'
      setTranscribeError(msg)
      toast(msg, 'error')
    }
  }

  async function loadDemo() {
    try {
      const m = await loadDemoMeeting()
      await refresh()
      onOpenStudio(m.id)
    } catch (e: any) {
      toast(e?.message || 'Gagal memuat contoh rapat', 'error')
    }
  }

  async function confirmDeleteMeeting() {
    if (!deleteTarget) return
    try {
      await db.meetings.delete(deleteTarget.id)
      if (deleteTarget.mediaBlobId) {
        await db.mediaBlobs.delete(deleteTarget.mediaBlobId)
      }
      toast('Rapat dihapus dari browser', 'info')
      await refresh()
    } catch {
      toast('Gagal menghapus rapat', 'error')
    } finally {
      setDeleteTarget(null)
    }
  }

  const hasMedia = Boolean(file || (recorder.blob && !recorder.isRecording))

  return (
    <AppShell>
      <div className="min-h-dvh flex flex-col">
        {/* Navbar atas bersih 56px */}
        <header className="h-14 border-b border-[var(--border)] bg-[var(--bg-canvas)]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <a
                href="#/"
                className="inline-flex items-center rounded-lg focus-visible:outline-2"
                aria-label="Beranda Catetin"
              >
                <CatetinLogo size={26} />
              </a>
            </div>

            <nav aria-label="Pengaturan dan tema" className="flex items-center gap-1.5">
              <ThemeToggle />
              <Button variant="secondary" size="sm" onClick={() => setSettingsOpen(true)}>
                <Settings size={15} aria-hidden="true" />
                <span>Pengaturan</span>
              </Button>
            </nav>
          </div>
        </header>

        <main className="flex-1 flex flex-col">
          {/* Zona fokus tugas utama di latar putih bersih */}
          <section className="bg-[var(--bg-canvas)] py-8 sm:py-12 px-4 sm:px-6">
            <div className="max-w-4xl mx-auto space-y-6">
              <div className="space-y-3 max-w-2xl">
                <h1 className="text-2xl sm:text-[34px] font-bold tracking-tight leading-[1.2] text-[var(--text-primary)]">
                  Catat obrolan dan rapat ke{' '}
                  <span className="inline-block bg-[var(--accent-highlight)] text-[var(--accent-text)] rounded-md px-2 py-0.5">
                    ringkasan siap pakai
                  </span>
                </h1>
                <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                  Rekam atau unggah audio/video langsung di browser, verifikasi bagian samar, pisahkan pembicara, terjemahkan per segmen, dan ekspor notulensi.
                </p>
              </div>

              <PrivacyNoticeBanner />

              {/* Panel ruang kerja tunggal berbingkai tipis */}
              <div
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] overflow-hidden"
                style={{ boxShadow: 'var(--panel-shadow)' }}
              >
                <div className="p-5 sm:p-7 space-y-5">
                  {/* Dropzone utama */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault()
                      setDragOver(true)
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault()
                      setDragOver(false)
                      const f = e.dataTransfer.files?.[0]
                      if (f) handleFile(f)
                    }}
                    className={`rounded-xl border border-dashed p-6 sm:p-8 text-center transition-colors ${
                      dragOver
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <div className="flex flex-col items-center space-y-4">
                      <div className="space-y-1">
                        <p className="text-base font-semibold text-[var(--text-primary)]">
                          {dragOver
                            ? 'Lepaskan file rekaman di sini'
                            : 'Unggah file audio/video atau rekam langsung'}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          Mendukung MP3, WAV, M4A, OGG, WEBM, MP4, MOV, dan MKV. Anda juga dapat menempel file dari clipboard.
                        </p>
                      </div>

                      <div className="flex flex-wrap justify-center gap-2.5">
                        <Button onClick={() => fileInputRef.current?.click()}>
                          <Upload size={16} aria-hidden="true" />
                          <span>Pilih File Audio atau Video</span>
                        </Button>
                        <Button
                          variant={recorder.isRecording ? 'danger' : 'secondary'}
                          onClick={() => (recorder.isRecording ? recorder.stop() : recorder.start())}
                        >
                          {recorder.isRecording ? (
                            <>
                              <Square size={15} aria-hidden="true" />
                              <span>Hentikan Rekam</span>
                            </>
                          ) : (
                            <>
                              <Mic size={16} aria-hidden="true" />
                              <span>Mulai Rekam Mikrofon</span>
                            </>
                          )}
                        </Button>
                        <Button variant="ghost" onClick={loadDemo}>
                          Muat Contoh Rapat
                        </Button>
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        className="hidden"
                        accept=".mp3,.wav,.m4a,.ogg,.webm,.mp4,.mov,.mkv"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) handleFile(f)
                        }}
                      />

                      {recorder.isRecording && (
                        <div
                          role="status"
                          aria-live="polite"
                          className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs font-medium tabular"
                        >
                          <span
                            className="w-2 h-2 rounded-full bg-[var(--status-danger-dot)]"
                            aria-hidden="true"
                          />
                          <span>
                            Merekam {formatTimecode(recorder.elapsedMs)} · level suara{' '}
                            {Math.round(recorder.level * 100)}%
                          </span>
                        </div>
                      )}

                      {hasMedia && (
                        <div className="inline-flex items-center gap-2.5 text-sm text-[var(--text-primary)] pt-1">
                          <FileAudio size={16} className="text-[var(--accent-text)] shrink-0" aria-hidden="true" />
                          <span className="font-medium truncate max-w-[300px]">
                            {file
                              ? file.name
                              : `Rekaman mikrofon (${Math.round((recorder.blob?.size || 0) / 1024)} KB)`}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setFile(null)
                              setTranscribeError(null)
                            }}
                            className="text-xs text-[var(--accent-text)] hover:underline"
                          >
                            Ganti
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Opsi judul & bahasa */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor={titleInputId} className="block text-xs font-medium text-[var(--text-secondary)]">
                        Judul Rapat
                      </label>
                      <input
                        id={titleInputId}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Contoh: Rapat Koordinasi Mingguan"
                        className="w-full min-h-[44px] sm:min-h-[38px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg px-3 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor={langSelectId} className="block text-xs font-medium text-[var(--text-secondary)]">
                        Bahasa Rekaman
                      </label>
                      <Select
                        id={langSelectId}
                        value={sourceLang}
                        onChange={(e) => setSourceLang(e.target.value)}
                        options={LANG_OPTIONS}
                        className="w-full sm:min-h-[38px]"
                      />
                    </div>
                  </div>

                  {transcribeError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-[var(--status-danger-text)]/30 bg-[var(--status-danger-bg)] px-4 py-3 text-sm text-[var(--status-danger-text)] flex flex-wrap items-center justify-between gap-3"
                    >
                      <span>{transcribeError}</span>
                      <Button size="sm" variant="secondary" onClick={() => setSettingsOpen(true)}>
                        Cek Pengaturan
                      </Button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    {turnstileRequired && !byokKey && (
                      import.meta.env.VITE_TURNSTILE_SITE_KEY ? (
                        <TurnstileWidget
                          ref={turnstileWidgetRef}
                          turnstileRequired={turnstileRequired}
                          isByok={!!byokKey}
                          theme={theme}
                          appearance="interaction-only"
                          onToken={setTurnstileToken}
                          onExpire={() => setTurnstileToken('')}
                          onError={(msg) => setTranscribeError(msg)}
                        />
                      ) : (
                        <div className="text-sm text-[var(--status-danger-text)]">
                          Konfigurasi Turnstile belum lengkap. Gunakan API key pribadi di Pengaturan.
                        </div>
                      )
                    )}
                    <Button
                      onClick={startTranscribe}
                      disabled={
                        pipeline.running || (turnstileRequired && !byokKey && !import.meta.env.VITE_TURNSTILE_SITE_KEY)
                      }
                    >
                      {pipeline.running ? pipeline.progress.message || 'Memproses...' : 'Mulai Transkripsi'}
                    </Button>
                    {pipeline.running && (
                      <Button
                        variant="secondary"
                        onClick={pipeline.paused ? pipeline.resume : pipeline.pause}
                      >
                        {pipeline.paused ? 'Lanjutkan' : 'Jeda'}
                      </Button>
                    )}
                  </div>

                  {pipeline.running && (
                    <div className="space-y-1.5" aria-live="polite">
                      <div className="w-full h-1.5 rounded bg-[var(--bg-muted)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--accent)] transition-all duration-150"
                          style={{ width: `${Math.min(100, Math.max(0, pipeline.progress.percent))}%` }}
                        />
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] tabular">
                        {pipeline.progress.message} ({Math.round(pipeline.progress.percent)}%)
                      </p>
                    </div>
                  )}
                </div>

                {/* Opsi pembicara terlipat di bagian bawah panel */}
                <div className="border-t border-[var(--border)] bg-[var(--bg-subtle)] px-5 sm:px-7">
                  <button
                    type="button"
                    aria-expanded={speakersOpen}
                    onClick={() => setSpeakersOpen((v) => !v)}
                    className="w-full min-h-[44px] py-3 flex items-center justify-between text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-colors"
                  >
                    <span>
                      Pembicara dan Perkenalan (Opsional)
                      {speakerEntries.length > 0 && (
                        <span className="ml-2 text-xs text-[var(--text-secondary)] font-normal">
                          {speakerEntries.length} peserta
                        </span>
                      )}
                    </span>
                    {speakersOpen ? (
                      <ChevronUp size={16} className="text-[var(--text-muted)]" aria-hidden="true" />
                    ) : (
                      <ChevronDown size={16} className="text-[var(--text-muted)]" aria-hidden="true" />
                    )}
                  </button>

                  {speakersOpen && (
                    <div className="pb-6 pt-2 space-y-4 text-sm border-t border-[var(--border)]">
                      <div className="grid grid-cols-1 sm:grid-cols-[190px_1fr] gap-4 pt-2">
                        <div className="space-y-1.5">
                          <label htmlFor={speakerCountId} className="block text-xs font-medium text-[var(--text-secondary)]">
                            Perkiraan Jumlah Pembicara
                          </label>
                          <select
                            id={speakerCountId}
                            value={expectedSpeakerCount === null ? 'auto' : String(expectedSpeakerCount)}
                            onChange={(e) =>
                              setExpectedSpeakerCount(e.target.value === 'auto' ? null : Number(e.target.value))
                            }
                            className="w-full min-h-[44px] sm:min-h-[36px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg px-2.5 text-sm"
                          >
                            <option value="auto">Otomatis</option>
                            <option value="1">1 pembicara</option>
                            <option value="2">2 pembicara</option>
                            <option value="3">3 pembicara</option>
                            <option value="4">4 pembicara</option>
                            <option value="5">5+ pembicara</option>
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label htmlFor={speakerNamesId} className="block text-xs font-medium text-[var(--text-secondary)]">
                            Nama Peserta (pisahkan dengan koma)
                          </label>
                          <div className="flex gap-2">
                            <input
                              id={speakerNamesId}
                              value={nameInput}
                              onChange={(e) => setNameInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  addSpeakerNames(nameInput)
                                  setNameInput('')
                                }
                              }}
                              className="min-h-[44px] sm:min-h-[36px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg px-3 text-sm flex-1 min-w-0"
                              placeholder="Farhan, Rani, Dika"
                            />
                            <Button
                              variant="secondary"
                              onClick={() => {
                                addSpeakerNames(nameInput)
                                setNameInput('')
                              }}
                            >
                              Tambah
                            </Button>
                          </div>
                        </div>
                      </div>

                      {speakerEntries.length > 0 && (
                        <ul className="divide-y divide-[var(--border)] border-t border-b border-[var(--border)] bg-[var(--bg-canvas)] rounded-lg px-3">
                          {speakerEntries.map((e) => (
                            <li key={e.id} className="py-2.5 flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-[var(--text-primary)] flex-1 min-w-[120px]">
                                {e.label}
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    if (sampleRecorder.isRecording && sampleTargetId === e.id) {
                                      sampleRecorder.stop()
                                    } else {
                                      setSampleTargetId(e.id)
                                      sampleRecorder.start()
                                    }
                                  }}
                                >
                                  {sampleRecorder.isRecording && sampleTargetId === e.id
                                    ? 'Hentikan'
                                    : 'Rekam ~4 dtk'}
                                </Button>
                                <label className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[32px] px-2.5 rounded-lg text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors">
                                  <input
                                    type="file"
                                    accept="audio/*,video/*"
                                    className="hidden"
                                    onChange={(ev) => {
                                      const f = ev.target.files?.[0]
                                      if (f) uploadSample(e.id, f)
                                    }}
                                  />
                                  <span>Unggah Klip</span>
                                </label>
                                {e.sampleBlob && (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => {
                                        const u = URL.createObjectURL(e.sampleBlob!)
                                        new Audio(u).play()
                                      }}
                                    >
                                      <Play size={13} aria-hidden="true" />
                                      <span>Putar</span>
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() =>
                                        setSpeakerEntries((prev) =>
                                          prev.map((x) =>
                                            x.id === e.id ? { ...x, sampleBlob: null, sampleSource: null } : x
                                          )
                                        )
                                      }
                                    >
                                      Hapus Sampel
                                    </Button>
                                  </>
                                )}
                                <Button size="sm" variant="danger-ghost" onClick={() => removeSpeaker(e.id)}>
                                  Hapus
                                </Button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">Mode kualitas:</span>
                        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-canvas)] p-0.5 gap-0.5">
                          <button
                            type="button"
                            aria-pressed={qualityMode === 'fast'}
                            onClick={() => setQualityMode('fast')}
                            className={`min-h-[40px] sm:min-h-[30px] px-2.5 rounded-md text-xs font-medium transition-colors ${
                              qualityMode === 'fast'
                                ? 'bg-[var(--accent)] text-white'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            Hemat Kuota
                          </button>
                          <button
                            type="button"
                            aria-pressed={qualityMode === 'accurate'}
                            onClick={() => {
                              if (accurateConfigured) setQualityMode('accurate')
                            }}
                            disabled={!accurateConfigured}
                            title={
                              !accurateConfigured
                                ? 'Model akurasi tinggi belum dikonfigurasi pada server'
                                : 'Gunakan model akurasi lebih tinggi'
                            }
                            className={`min-h-[40px] sm:min-h-[30px] px-2.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50 ${
                              qualityMode === 'accurate'
                                ? 'bg-[var(--accent)] text-white'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            Akurasi Tinggi
                          </button>
                        </div>
                        {!accurateConfigured && (
                          <span className="text-xs text-[var(--text-muted)]">
                            (Model akurasi belum aktif di server)
                          </span>
                        )}
                      </div>

                      <label className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
                        <input
                          type="checkbox"
                          checked={autoName}
                          onChange={(e) => setAutoName(e.target.checked)}
                          className="mt-0.5 accent-[var(--accent)]"
                        />
                        <span>Sarankan nama pembicara otomatis jika ada perkenalan atau panggilan di rekaman</span>
                      </label>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Pustaka Riwayat Rapat di latar subtle #F8FAFC (RHYTHM 2) */}
          <section className="flex-1 bg-[var(--bg-subtle)] border-t border-[var(--border)] py-8 sm:py-10 px-4 sm:px-6">
            <div className="max-w-4xl mx-auto space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">Riwayat Rapat</h2>
                {meetings.length > 0 && (
                  <span className="text-xs text-[var(--text-muted)] tabular">
                    {meetings.length} tersimpan lokal
                  </span>
                )}
              </div>

              {historyLoading ? (
                <div className="py-6 space-y-3 border-t border-[var(--border)]" aria-live="polite">
                  <div className="h-4 w-1/3 rounded bg-[var(--bg-muted)]" />
                  <div className="h-3 w-1/2 rounded bg-[var(--bg-muted)]" />
                </div>
              ) : historyError ? (
                <div role="alert" className="py-6 border-t border-b border-[var(--border)] space-y-3">
                  <p className="text-sm text-[var(--status-danger-text)]">{historyError}</p>
                  <Button size="sm" variant="secondary" onClick={refresh}>
                    Coba Muat Ulang
                  </Button>
                </div>
              ) : meetings.length === 0 ? (
                <div className="py-10 rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] text-center px-4 space-y-3">
                  <p className="text-sm text-[var(--text-secondary)]">
                    Belum ada riwayat rapat tersimpan di browser ini. Unggah rekaman pertama atau buka contoh rapat untuk mencoba ruang kerja Studio.
                  </p>
                  <Button size="sm" variant="secondary" onClick={loadDemo}>
                    Muat Contoh Rapat
                  </Button>
                </div>
              ) : (
                <ul className="rounded-xl border border-[var(--border)] bg-[var(--bg-canvas)] divide-y divide-[var(--border)] overflow-hidden">
                  {meetings.map((m) => {
                    const unclearCount = m.segments.filter((s) => s.is_unclear && !s.verified).length
                    const spCount = (m.speakers || []).length || new Set(m.segments.map((s) => s.speaker)).size
                    return (
                      <li
                        key={m.id}
                        className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-subtle)] transition-colors"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm sm:text-[15px] text-[var(--text-primary)] truncate">
                              {m.title}
                            </span>
                            {unclearCount > 0 ? (
                              <Badge color="amber">{unclearCount} perlu cek</Badge>
                            ) : (
                              <Badge color="green">Selesai</Badge>
                            )}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] tabular">
                            {new Date(m.createdAt).toLocaleString('id-ID')} · {formatTimecode(m.durationMs)} ·{' '}
                            {spCount} pembicara · {m.segments.length} segmen
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button size="sm" variant="secondary" onClick={() => onOpenStudio(m.id)}>
                            Buka
                          </Button>
                          <Button
                            size="sm"
                            variant="danger-ghost"
                            onClick={() => setDeleteTarget(m)}
                            aria-label={`Hapus rapat ${m.title}`}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            <span className="sm:hidden">Hapus</span>
                          </Button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </section>

          {/* Konten informasi SEO di bagian bawah */}
          <section className="bg-[var(--bg-canvas)] border-t border-[var(--border)] py-10 px-4 sm:px-6">
            <div className="max-w-4xl mx-auto space-y-10">
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">Fitur Utama</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-1">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">Notulensi dan Ringkasan Rapat</h3>
                    <p className="text-xs text-[var(--text-secondary)]">Ubah rekaman menjadi notulensi rapat otomatis dengan ringkasan yang siap dibagikan.</p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-1">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">Transkripsi dan Pemisahan Pembicara</h3>
                    <p className="text-xs text-[var(--text-secondary)]">Transkrip audio ke teks dengan pemisahan pembicara agar setiap bagian mudah ditelusuri.</p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-1">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">Terjemahan Multi-Bahasa dan Ekspor</h3>
                    <p className="text-xs text-[var(--text-secondary)]">Terjemahkan per segmen dan ekspor notulensi ke PDF, DOCX, atau TXT.</p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-1">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">Privasi Lokal Browser dan BYOK</h3>
                    <p className="text-xs text-[var(--text-secondary)]">Riwayat tersimpan di browser. Gunakan API key pribadi (BYOK) bila diperlukan.</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">Cara Membuat Notulensi dari Rekaman</h2>
                <ol className="list-decimal pl-5 space-y-1 text-sm text-[var(--text-secondary)]">
                  <li>Unggah file audio atau video, atau rekam langsung dari mikrofon.</li>
                  <li>Pilih bahasa dan mulai transkripsi; cek bagian samar bila perlu.</li>
                  <li>Buat ringkasan, terjemahkan per segmen, lalu ekspor ke PDF, DOCX, atau TXT.</li>
                </ol>
              </div>

              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">Pertanyaan Umum</h2>
                <div className="space-y-2">
                  <details className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
                    <summary className="cursor-pointer text-sm font-medium text-[var(--text-primary)]">Apakah Catetin gratis?</summary>
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">Catetin dapat digunakan untuk transkripsi dan notulensi rapat. Beberapa pemakaian memerlukan API key Gemini pribadi (BYOK) atau konfigurasi server.</p>
                  </details>
                  <details className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
                    <summary className="cursor-pointer text-sm font-medium text-[var(--text-primary)]">Apakah riwayat rapat tersimpan di server atau di browser?</summary>
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">Riwayat rapat dan rekaman tersimpan lokal di browser pengguna, bukan di server Catetin.</p>
                  </details>
                  <details className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
                    <summary className="cursor-pointer text-sm font-medium text-[var(--text-primary)]">Format audio dan video apa yang didukung?</summary>
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">Catetin mendukung format MP3, WAV, M4A, OGG, WEBM, MP4, MOV, dan MKV.</p>
                  </details>
                  <details className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
                    <summary className="cursor-pointer text-sm font-medium text-[var(--text-primary)]">Apakah bisa membuat notulensi dan ekspor PDF, DOCX, atau TXT?</summary>
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">Ya. Catetin dapat membuat notulensi dan ringkasan rapat, lalu mengekspornya ke PDF, DOCX, atau TXT.</p>
                  </details>
                  <details className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
                    <summary className="cursor-pointer text-sm font-medium text-[var(--text-primary)]">Kapan perlu memakai API key pribadi (BYOK)?</summary>
                    <p className="mt-2 text-xs text-[var(--text-secondary)]">Gunakan API key pribadi (BYOK) jika server tidak menyediakan key, atau jika Anda ingin memakai kuota dan kontrol API sendiri.</p>
                  </details>
                </div>
              </div>

              <footer className="pt-4 border-t border-[var(--border)]">
                <a
                  href="https://www.revalaidilhidayah.my.id/"
                  className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Portofolio pengembang
                </a>
              </footer>
            </div>
          </section>
        </main>
      </div>

      <SettingsByokModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteMeeting}
        title={
          deleteTarget
            ? `Hapus "${deleteTarget.title}" beserta rekaman lokalnya dari browser ini?`
            : ''
        }
      />
    </AppShell>
  )
}
