# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Pencatat rapat, mahasiswa, jurnalis, peneliti, dan tim produk berbahasa Indonesia yang merekam atau mengunggah diskusi audio/video serta membutuhkan transkrip multi-pembicara, verifikasi bagian suara samar, terjemahan per segmen, dan ringkasan notulensi siap bagikan.

## Product Purpose

Catetin adalah aplikasi web gratis tanpa login untuk merekam atau mengunggah audio/video rapat dan obrolan, menghasilkan transkrip bertanda waktu multi-pembicara, membantu pengguna memverifikasi bagian suara yang kurang jelas, menerjemahkan transkrip antar-bahasa, dan mengekspor ringkasan notulensi yang rapi.

## Positioning

Ruang kerja transkripsi dan notulensi berbasis browser yang memusatkan data rapat secara lokal di IndexedDB browser (`catetin-db` v2) dan memproses audio melalui Cloudflare Workers (server key opsional atau BYOK pengguna), tanpa memerlukan akun, langganan, maupun pemasangan aplikasi desktop.

## Operating Context

- Masukan media: unggah file audio/video (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.webm`, `.mp4`, `.mov`, `.mkv`), tempel file dari clipboard, atau rekam langsung melalui mikrofon browser.
- Pemrosesan audio di sisi klien: resample 16 kHz mono, pemotongan per chunk 115 detik, retry backoff, kontrol jeda/lanjut, pemotongan cuplikan ±2 detik untuk cek ulang segmen samar, serta ekstraksi klip 3 detik lintas chunk.
- Penyimpanan lokal: seluruh rapat dan rekaman media disimpan di IndexedDB `catetin-db` v2; skema data lama dipertahankan tanpa reset.
- Backend Worker: `/api/health`, `/api/transcribe`, `/api/recheck-segment`, `/api/reidentify-speakers`, `/api/translate`, `/api/summarize`. Tidak ada API key yang ditanam di frontend.

## Capabilities and Constraints

- Mode Demo (`Muat Contoh Rapat`) berjalan penuh tanpa API key atau koneksi server.
- Multi-pembicara lengkap: daftar nama dan sampel suara opsional di Beranda, tab `Pembicara` (ubah nama massal, gabung pembicara, saran nama otomatis dari perkenalan/panggilan, tukar pembicara `1 ⇄ 2` dengan opsi rentang waktu mulai, ambil sampel suara dari segmen, reidentifikasi ulang, dan pilihan kualitas `Hemat Kuota` / `Akurasi Tinggi`).
- Pemutaran tersinkron: sorotan live-follow / karaoke kata real-time, klik kata untuk lompat detik, auto-scroll pintar, dan pil `Kembali ke posisi putar`.
- Terjemahan multi-bahasa 1:1 dengan cache komposit `(meetingId, targetLang, tone)` dan perpindahan otomatis ke tampilan `Terjemahan` setelah berhasil.
- Ekspor dibatasi hanya 3 format: `.pdf` (cetak Unicode-safe), `.docx` (pustaka `docx` asli), dan `.txt`. Default mengekspor **Ringkasan Notulensi lengkap** (`title_suggestion`, `overview`, `topics`, `key_decisions`, `action_items`) dengan metadata terformat (`mm:ss`, `Otomatis -> [Bahasa]`), dan checkbox `Sertakan transkrip percakapan` bernilai default `false`.
- Pengaturan BYOK (`sessionStorage` / `localStorage`), pemeriksaan koneksi `/api/health`, hapus semua data lokal, dan banner informasi privasi jujur.
- Seluruh teks UI berbahasa Indonesia alami tanpa klaim fiktif, tanpa menu harga/login/unduh aplikasi, dan tanpa em dash (`—`).

## Brand Commitments

- Nama produk: **Catetin**.
- Logo orisinal: monogram geometris `C` dari 3 bilah gelombang audio membulat terbuka ke kanan (melambangkan merekam dan mencatat) dengan gradasi `#1D4ED8` ke `#60A5FA` dan wordmark `Catetin`.
- Dunia visual utama: ruang kerja siang terang (`Light / Clean Daylight Blue`) putih bersih `#FFFFFF`, latar sekunder `#F8FAFC`, aksen biru kobalt `#2563EB`, dilengkapi tema gelap (`Dark / Slate Night Blue`) `#0B1120` yang setara penuh.

## Evidence on Hand

- Contoh rapat sintetis bawaan di `src/lib/demoData.ts` (7 segmen dialog berlabel `(Contoh)`).
- Tidak ada data testimoni pengguna, statistik pemakaian, atau sertifikasi keamanan. Jangan membuat angka atau klaim semacam itu.

## Product Principles

1. **Langsung ke ruang kerja nyata**: layar pertama langsung menyajikan area unggah dan rekam, bukan halaman pemasaran dengan janji abstrak.
2. **Keterbacaan naskah adalah prioritas**: dialog panjang memiliki jarak baris lega, kolom waktu stabil, dan penanda pembicara yang jelas tanpa spam angka kepercayaan.
3. **Kendali lokal di tangan pengguna**: penyimpanan tetap di browser dan mode BYOK selalu terbuka agar rekaman sensitif tetap terkendali.
4. **Keluaran notulensi siap bagikan**: ekspor default berfokus pada ringkasan rapat terstruktur, dengan transkrip sebagai lampiran opsional.

## Accessibility & Inclusion

- Seluruh pasangan teks dan latar memenuhi standar kontras WCAG AA (minimal 4.5:1 teks normal, 3:1 teks besar/kontrol) di Light Mode maupun Dark Mode.
- Operasi keyboard penuh (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`), indikator fokus biru kobalt jelas, target sentuh minimal 44x44 px di perangkat mobile, dan menghormati `prefers-reduced-motion: reduce`.
