import React, { useState, useEffect, useId } from 'react'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import { useAppStore } from '../../stores/appStore'
import { apiFetch } from '../../api/client'

export default function SettingsByokModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const byokKey = useAppStore((s) => s.byokKey)
  const byokStorage = useAppStore((s) => s.byokStorage)
  const setByok = useAppStore((s) => s.setByok)
  const clearByok = useAppStore((s) => s.clearByok)
  const toast = useAppStore((s) => s.toast)

  const [key, setKey] = useState(byokKey)
  const [storage, setStorage] = useState<'session' | 'local'>(byokStorage)
  const [health, setHealth] = useState<any>(null)
  const [checking, setChecking] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const inputId = useId()

  useEffect(() => {
    setKey(byokKey)
    setStorage(byokStorage)
    if (!open) setConfirmClear(false)
  }, [byokKey, byokStorage, open])

  async function check() {
    setChecking(true)
    try {
      const res = await apiFetch('/api/health')
      setHealth(await res.json())
    } catch (e: any) {
      toast(e?.message || 'Gagal cek koneksi ke server', 'error')
    } finally {
      setChecking(false)
    }
  }

  function save() {
    setByok(key.trim(), storage)
    toast('Pengaturan disimpan', 'success')
    onClose()
  }

  async function handleClearAll() {
    try {
      const { clearAllLocalData } = await import('../../lib/db')
      await clearAllLocalData()
      setConfirmClear(false)
      toast('Semua data rapat lokal dihapus', 'success')
    } catch {
      toast('Gagal menghapus data lokal', 'error')
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Pengaturan dan BYOK">
      <div className="space-y-5 text-sm">
        <section className="space-y-2.5">
          <label htmlFor={inputId} className="block font-medium text-[var(--text-primary)]">
            API key Gemini pribadi (opsional)
          </label>
          <p className="text-[var(--text-secondary)] text-xs leading-relaxed">
            Dikirim melalui header <code>X-Gemini-Key</code> dan tidak disimpan di server. Kosongkan untuk memakai kuota server jika tersedia.
          </p>
          <input
            id={inputId}
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="AIza..."
            autoComplete="off"
            className="w-full min-h-[44px] sm:min-h-[38px] bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-strong)] rounded-lg px-3 text-sm"
          />
          <fieldset className="flex flex-wrap gap-4 pt-1">
            <legend className="sr-only">Penyimpanan API key di browser</legend>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="radio"
                name="byok-storage"
                checked={storage === 'session'}
                onChange={() => setStorage('session')}
                className="accent-[var(--accent)]"
              />
              <span>Hanya sesi ini (sessionStorage)</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="radio"
                name="byok-storage"
                checked={storage === 'local'}
                onChange={() => setStorage('local')}
                className="accent-[var(--accent)]"
              />
              <span>Simpan di perangkat (localStorage)</span>
            </label>
          </fieldset>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button onClick={save}>Simpan Pengaturan</Button>
            {byokKey && (
              <Button
                variant="ghost"
                onClick={() => {
                  clearByok()
                  setKey('')
                  toast('API key dihapus', 'info')
                }}
              >
                Hapus Key
              </Button>
            )}
          </div>
        </section>

        <section className="pt-4 border-t border-[var(--border)] space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-medium text-[var(--text-primary)]">Status Server</span>
            <Button size="sm" variant="secondary" onClick={check} disabled={checking}>
              {checking ? 'Memeriksa...' : 'Cek Koneksi'}
            </Button>
          </div>
          {health && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs bg-[var(--bg-subtle)] border border-[var(--border)] rounded-lg p-3">
              <dt className="text-[var(--text-secondary)]">Status API</dt>
              <dd className="text-[var(--text-primary)] font-medium">
                {health.ok ? 'Terhubung' : 'Tidak aktif'}
              </dd>
              <dt className="text-[var(--text-secondary)]">Key Server</dt>
              <dd className="text-[var(--text-primary)]">
                {health.hasServerKey ? 'Tersedia' : 'Tidak tersedia'}
              </dd>
              <dt className="text-[var(--text-secondary)]">Model Akurasi</dt>
              <dd className="text-[var(--text-primary)]">
                {health.accurateModelConfigured ? 'Tersedia' : 'Belum dikonfigurasi'}
              </dd>
            </dl>
          )}
        </section>

        <section className="pt-4 border-t border-[var(--border)] space-y-2.5">
          <div className="font-medium text-[var(--text-primary)]">Data Lokal</div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Menghapus seluruh riwayat rapat dan rekaman audio/video yang tersimpan di IndexedDB browser ini.
          </p>
          {!confirmClear ? (
            <Button size="sm" variant="danger-ghost" onClick={() => setConfirmClear(true)}>
              Hapus Semua Data Lokal
            </Button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 bg-[var(--status-danger-bg)] border border-[var(--status-danger-text)]/30 rounded-lg p-3">
              <span className="text-xs text-[var(--text-primary)] flex-1 min-w-[180px]">
                Yakin hapus semua rapat lokal? Tindakan ini tidak dapat dibatalkan.
              </span>
              <Button size="sm" variant="danger" onClick={handleClearAll}>
                Ya, Hapus
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmClear(false)}>
                Batal
              </Button>
            </div>
          )}
        </section>
      </div>
    </Modal>
  )
}
