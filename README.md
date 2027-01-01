# Catetin — Transkripsi & Notulensi Audio/Video

Aplikasi web untuk transkripsi dan notulensi audio/video berbahasa Indonesia, di-hosting gratis di Cloudflare Workers.

## Menjalankan Lokal

1. `npm install`
2. Buat `.dev.vars` dari `.dev.vars.example` dan isi `GEMINI_API_KEY` (dan opsional `GEMINI_MODEL`).
3. `npm run dev` (frontend) dan `npx wrangler dev` (worker) di terminal terpisah.

## Deploy ke Cloudflare Workers

```bash
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put GEMINI_MODEL
# opsional:
npx wrangler secret put TURNSTILE_SECRET_KEY
npm run build && npx wrangler deploy
```

## Batasan Free Tier

- Kuota API AI Gemini terbatas; gunakan BYOK untuk beban sendiri.
- Ukuran chunk audio maksimal ~4 MB (MAX_CHUNK_BYTES).
- Aktifkan Cloudflare Turnstile & Rate Limiting sebelum disebar ke publik.
- Penyimpanan data hanya di browser (IndexedDB); tidak ada database server.