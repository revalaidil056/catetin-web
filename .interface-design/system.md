# Design System Memory: Catetin

## Direction
- Personality: Clean Daylight Workspace (tenang, presisi, lapang untuk membaca notulensi)
- Surface Mode: Operate + Read
- Foundation: Light Default (`#FFFFFF` / `#F8FAFC` / `#2563EB`) + Dark Companion (`#0B1120` / `#111827` / `#2563EB`)
- Depth: Borders-only (`1px solid var(--border)`) + shadow terukur hanya untuk panel fokus Beranda dan overlay mengambang
- Dials: ENERGY 1 / RHYTHM 2 / MOTION 1

## Tokens

### Spacing (4px base)
Scale: `4px, 8px, 12px, 16px, 20px, 24px, 32px`
- Kontrol sejajar: `8px` (`gap-2`)
- Grup rapat: `4px` (`gap-1`)
- Padding panel/rail: `20px` (`p-5`)
- Ritme antar-seksi Beranda: `24px` hingga `40px`
- Jarak baris transkrip: `16px` saat ganti pembicara, `4px` saat pembicara sama

### Radii (non-pill-all, R-11)
- Kontrol (`ButtonPrimary`, `ButtonSecondary`, `ButtonGhost`, `Input`, `Select`, `TabBar` segment): `8px` (`rounded-lg`)
- Panel, Kartu Fokus Beranda, Dropzone, Modal, Popover: `12px` (`rounded-xl`)
- Badge status & chip kecil: `6px` (`rounded-md`)
- Hanya tombol Play bulat, dot warna pembicara, dot indikator rekam, dan pil mengambang `Kembali ke posisi putar` yang `9999px` (`rounded-full`)

### Control Heights & Tap Targets
- Desktop standar: `36px` (`h-9`) hingga `40px` (`h-10`)
- Desktop kompak (`sm` di toolbar Studio): `32px` (`h-8`)
- Mobile (`< 640px`): minimal `44px` tap target (`min-h-[44px]`)

## Component Patterns

### ButtonPrimary / ButtonSecondary / ButtonGhost
- `ButtonPrimary`: `bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white`, radius `8px`.
- `ButtonSecondary`: `bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]`, radius `8px`.
- `ButtonGhost`: transparan, `text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]`, radius `8px`.
- Seluruh tombol disabled memakai `opacity-50 cursor-not-allowed`.

### Input & Select
- `bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-[var(--text-primary)] rounded-lg`, focus ring `2px solid var(--accent)`.

### TopBar
- `h-14` (`56px`) pada baris utama, latar `var(--bg-canvas)`, garis bawah `1px solid var(--border)`.
- Satu CTA biru solid utama (`Ekspor` di Studio).

### TabBar (Rail Kanan)
- Header `shrink-0`, latar `var(--bg-subtle)`, garis bawah `1px solid var(--border)`.
- Tab aktif memakai garis bawah `2px solid var(--accent)` dan teks `var(--accent-text)` tebal.
- Area isi `flex-1 min-h-0 overflow-y-auto p-5` sehingga tombol di atas isi tidak menempel pada garis tab.

### SegmentRow
- Kanvas `var(--bg-canvas)`, `max-width: 74ch`, `15px`, `line-height: 1.7`.
- Baris aktif memakai tint `var(--accent-soft)` + indikator kiri `3px` berwarna pembicara + garis progres `2px` di dasar baris.
- Tidak ada persentase kepercayaan di baris normal; tampilkan badge amber `Perlu cek` hanya bila `is_unclear` atau `confidence < 75` (selama belum `verified`).

### MediaDock
- `shrink-0`, latar `var(--bg-canvas)`, garis atas `1px solid var(--border)`.
- Strip timeline pembicara + marker `Perlu cek` di atas waveform WaveSurfer (`#CBD5E1` belum diputar, `#2563EB` sudah diputar; adaptif di Dark Mode).
- Tombol Play bulat `#2563EB` teks putih di tengah kiri bersama `-3d`, `+3d`, timecode `tabular-nums`, kecepatan putar, ulang segmen, ikuti putar, dan PiP video.

### Modal, Toast & EmptyState
- `Modal`: radius `12px`, `Escape` dan klik backdrop menutup dialog, fokus kembali ke pemicu.
- `Toast`: `<button>` native, muncul di kanan bawah di atas MediaDock.
- `EmptyState`: selalu menyebut penyebab kosong/gagal dan menyediakan aksi lanjutan nyata.
