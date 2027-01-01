# Design Direction: Catetin

> Dokumen ini berisi data arah desain (mode permukaan, dial, palet terverifikasi kontras, tipografi, motif identitas, dan alasan teknis per keputusan).

## Design Read

Reading this as: aplikasi ruang kerja transkripsi dan notulensi rapat (`Operate` + `Read`) untuk pengguna berbahasa Indonesia, dalam gaya dokumen daylight biru kobalt yang bersih, tenang, dan lapang, dial `ENERGY 1 / RHYTHM 2 / MOTION 1`.

- **Mode permukaan (`impeccable`)**: **`Operate`** (ruang kerja unggah, kontrol media dock, manajemen pembicara, filter transkrip) dipadukan **`Read`** (kanvas baca dialog rapat dan dokumen ringkasan notulensi berlebar nyaman).
- **Dial (`antislop`)**: **`ENERGY 1 / RHYTHM 2 / MOTION 1`**
  - `ENERGY 1` (Tenang): permukaan putih terang dengan kontras tegas dan aksen biru kobalt tunggal menjaga ketenangan visual saat membaca dan menyunting naskah rapat panjang.
  - `RHYTHM 2` (Terstruktur dengan pembeda jelas): Beranda membedakan ruang kerja utama (`#FFFFFF`) dari pustaka riwayat (`#F8FAFC`); Studio membedakan TopBar, kanvas transkrip (`#FFFFFF`), rail inspector (`#F8FAFC`), dan MediaDock (`#FFFFFF`).
  - `MOTION 1` (Fungsional): transisi 150ms hanya untuk hover, fokus, perubahan tab, dan perpindahan sorotan kata saat pemutaran audio, tanpa animasi dekoratif atau loop berulang.

## Physical Scene & Theme Choice (R-21)

Catetin dipakai di lingkungan kerja sehari-hari (ruang rapat, meja kerja kampus/kantor, jurnalis lapangan) untuk membaca notulensi seperti membaca dokumen kertas bersih di layar terang. Karena itu **Tema Terang (`Light / Clean Daylight Blue`)** menjadi default, dengan **Tema Gelap (`Dark / Slate Night Blue`)** yang setara penuh melalui pengalih tema untuk pengguna yang bekerja di pencahayaan minim.

## Palette & Contrast (R-01, R-25, R-29, R-34)

Strategi warna: **Restrained** (kanvas putih/slate netral + satu aksen biru kobalt `#2563EB`). Warna semantik status dipakai khusus untuk arti fungsional.

### Light Mode (Default: Clean Daylight Blue)
| Token | Hex / Nilai | Fungsi | Kontras Terukur |
|---|---|---|---|
| `--bg-canvas` | `#FFFFFF` | Kanvas utama Studio transkrip & kartu kerja Beranda | dasar |
| `--bg-subtle` | `#F8FAFC` | Latar Beranda riwayat, rail kanan, toolbar sekunder | pemisah regional |
| `--bg-muted` | `#F1F5F9` | Hover netral, chip netral, track waveform non-aktif | elevasi halus |
| `--border` | `#E2E8F0` | Hairline pemisah utama | batas struktural |
| `--border-strong` | `#CBD5E1` | Batas input, select, dan tombol sekunder | batas kontrol |
| `--text-primary` | `#0F172A` | Teks utama, judul, isi transkrip | `17.85:1` vs `#FFFFFF` |
| `--text-secondary` | `#475569` | Teks sekunder, label kontrol, deskripsi | `7.58:1` vs `#FFFFFF` |
| `--text-muted` | `#526071` | Metadata waktu, placeholder, petunjuk halus | `6.42:1` vs `#FFFFFF`, `6.14:1` vs `#F8FAFC` |
| `--accent` | `#2563EB` | CTA utama, tab aktif, tombol play, progress waveform | `5.17:1` teks putih |
| `--accent-hover` | `#1D4ED8` | Hover tombol CTA utama | elevasi klik |
| `--accent-text` | `#1D4ED8` | Teks/tautan biru di atas `#FFFFFF` atau `#DBEAFE` | `6.70:1` vs `#FFFFFF`, `5.49:1` vs `#DBEAFE` |
| `--accent-soft` | `#EFF6FF` / `#DBEAFE` | Sorot satu frasa H1 Beranda, latar baris aktif & kata karaoke | `8.49:1` (`#1E3A8A` on `#DBEAFE`) |
| `--status-success` | `#DCFCE7` / `#166534` | Status selesai / terverifikasi | `6.49:1` |
| `--status-warn` | `#FEF3C7` / `#92400E` | Status `Perlu cek` (suara samar) | `6.37:1` |
| `--status-danger` | `#FEE2E2` / `#B91C1C` | Indikator rekam aktif (`#DC2626`) dan aksi hapus | `5.30:1` |

### Dark Mode (Pendamping Wajib: Slate Night Blue)
| Token | Hex / Nilai | Fungsi | Kontras Terukur |
|---|---|---|---|
| `--bg-canvas` | `#0B1120` | Kanvas utama gelap | dasar |
| `--bg-subtle` | `#111827` | Rail kanan, toolbar sekunder, riwayat | pemisah regional |
| `--bg-muted` | `#1E293B` | Hover, input, chip netral | elevasi halus |
| `--border` | `rgba(148, 163, 184, 0.18)` | Hairline pemisah | batas struktural |
| `--border-strong` | `rgba(148, 163, 184, 0.34)` | Batas input dan kontrol | batas kontrol |
| `--text-primary` | `#F8FAFC` | Teks utama dan dialog transkrip | `18.00:1` vs `#0B1120` |
| `--text-secondary` | `#CBD5E1` | Teks sekunder dan label | `12.68:1` vs `#0B1120` |
| `--text-muted` | `#94A3B8` | Metadata halus dan placeholder | `7.34:1` vs `#0B1120`, `6.92:1` vs `#111827` |
| `--accent` | `#2563EB` | Tombol solid utama dengan teks `#FFFFFF` | `5.17:1` |
| `--accent-text` | `#60A5FA` | Teks/link/tab aktif di atas latar gelap | `7.41:1` vs `#0B1120`, `6.98:1` vs `#111827` |
| `--accent-soft` | `rgba(37, 99, 235, 0.20)` | Baris aktif dan sorotan biru lembut | kontras AA |
| `--status-success` | `rgba(34,197,94,0.16)` / `#4ADE80` | Status selesai / terverifikasi | `10.18:1` |
| `--status-warn` | `rgba(245,158,11,0.18)` / `#FBBF24` | Status `Perlu cek` | `10.63:1` |
| `--status-danger` | `rgba(239,68,68,0.18)` / `#F87171` | Rekam aktif dan aksi hapus | `6.41:1` |

### Palet Pembicara Terukur
- Light Mode: `#2563EB` (Kobalt, `5.17:1`), `#0F766E` (Teal dalam, `5.47:1`), `#B45309` (Amber gelap, `5.02:1`), `#6D28D9` (Indigo, `7.10:1`), `#BE123C` (Crimson), `#334155` (Slate).
- Dark Mode (penyesuaian visibilitas untuk dot/indikator): tetap menggunakan warna profil pembicara dengan kecerahan cukup atau aksen terang pada label agar tidak tenggelam di `#0B1120`.

## Typography (R-06 & R-31)

- **Font utama (`Plus Jakarta Sans`)**: bersih, ramah aksara Indonesia, kontras bobot tegas antara judul (`font-semibold` / `font-bold`, `tracking-tight`) dan paragraf dialog (`15px`, `line-height: 1.7`).
- **Angka waktu (`tabular-nums`)**: diterapkan pada kolom timecode, durasi rapat, timer rekaman, dan progres persentase agar angka tidak bergeser secara horizontal ketika diperbarui setiap frame. Tidak ada gaya monospace terminal besar pada heading maupun tombol.

## Identity Motif

**Garis Timeline Pembicara + Pita Biru Penanda Aktif**: strip warna pembicara pada MediaDock tersambung secara visual dengan pita kiri tipis `3px` berwarna pembicara pada baris dialog yang sedang aktif di kanvas baca, menyatukan navigasi audio dan pembacaan teks dalam satu isyarat visual.

## One-Line Reasons (R-31)

- **Warna**: Putih bersih `#FFFFFF`, latar slate `#F8FAFC`, dan biru kobalt `#2563EB` dipilih agar ruang baca transkrip terasa lapang seperti dokumen kerja modern dengan kontras tinggi di siang hari, serta diimbangi mode gelap `#0B1120` untuk malam hari.
- **Layout**: Beranda memakai ruang tugas tunggal yang langsung dapat dioperasikan di viewport pertama diikuti pustaka riwayat di zona `#F8FAFC`; Studio mengunci `h-dvh` agar kontrol atas, kanvas baca, rail inspector, dan dock media tetap berada dalam satu layar tanpa ruang mati.
- **Tipografi**: `Plus Jakarta Sans` memberikan keterbacaan tinggi pada naskah panjang Bahasa Indonesia, sementara `tabular-nums` menstabilkan kolom waktu saat pemutaran berjalan.
- **Spasi**: Skala dasar `4px` (`4, 8, 12, 16, 20, 24, 32`) menjaga pemisahan bersih antar-pergantian pembicara sekaligus menyatukan baris berurutan dari pembicara yang sama.
- **Border vs Shadow**: Strategi *borders-only* (`1px solid var(--border)`) menjaga hirarki tetap datar dan bebas *nested boxes*, sementara `shadow-sm` / overlay shadow hanya dipakai pada panel kerja utama Beranda, popover, modal, dan pil mengambang.
- **Ikon**: Menggunakan ikon fungsional minimalis (unggah, mikrofon, putar/jeda, maju/mundur, tema, pengaturan, cari, panel, ekspor, tutup) beserta logo geometris `C` 3-bilah gelombang audio; tanpa ikon AI dekoratif (sparkle/star/robot).
- **Motion**: Transisi 150ms dibatasi untuk respons state dan sorotan karaoke agar sejalan dengan dial `MOTION 1` dan langsung dimatikan di bawah `prefers-reduced-motion: reduce`.
