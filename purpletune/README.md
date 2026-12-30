# PurpleTune

Pencari musik dan pengelola playlist YouTube. Cari lewat teks, suara, atau foto daftar lagu, kumpulkan di antrean, lalu putar berurutan dengan pemutar resmi YouTube.

## Menjalankan

Butuh Node.js 20.9 atau lebih baru.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Isi `YOUTUBE_API_KEY` di `.env.local`, lalu:

```bash
npm run dev
```

Buka http://localhost:3000. Pencarian suara butuh `localhost` atau HTTPS.

### 1. YouTube Data API v3 (wajib)

1. Buka [Google Cloud Console](https://console.cloud.google.com/), buat project.
2. **APIs & Services → Library → YouTube Data API v3 → Enable**.
3. **Credentials → Create credentials → API key**. Batasi key hanya untuk YouTube Data API v3.
4. Tempel ke `YOUTUBE_API_KEY`. Key hanya dibaca di server.

**Kuota:** Google membatasi `search.list` 100 panggilan per hari per project (default). Satu judul lagu di Photo Recognition = satu panggilan, dan "Muat hasil lainnya" juga satu. Pencarian yang sama di-cache 24 jam sehingga tidak memakai kuota lagi. Kalau kuota habis di tengah pencarian massal, proses dijeda dan bisa dilanjutkan.

### 2. Supabase (opsional: akun dan sinkronisasi)

1. Buat project di [supabase.com](https://supabase.com/).
2. Jalankan `supabase/migrations/0001_init.sql` di SQL Editor. Row Level Security membatasi setiap pengguna ke datanya sendiri.
3. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Di **Authentication → URL Configuration**, isi alamat aplikasi Anda.

Tanpa Supabase, antrean, playlist, dan riwayat tersimpan di browser. Data itu ikut masuk ke akun saat pertama kali login.

### 3. Simpan ke akun YouTube (opsional)

Buat **OAuth Client ID** tipe Web di Google Cloud, tambahkan alamat aplikasi ke Authorized JavaScript origins, lalu isi `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. Tombol "Simpan ke YouTube" muncul di halaman playlist.

Variabel `NEXT_PUBLIC_*` dibaca saat build, jadi jalankan `npm run build` lagi setelah mengubahnya.

## Struktur

| Lokasi | Isi |
| --- | --- |
| `src/app/api/youtube` | Route server untuk `search.list` dan `videos.list` |
| `src/lib/youtube-server.ts` | Klien YouTube API, cache, terjemahan error |
| `src/lib/ocr.ts` | Perbaikan gambar dan Tesseract.js (berjalan di browser) |
| `src/lib/song-parser.ts` | Baris OCR menjadi judul + penyanyi, deteksi duplikat, skor kecocokan |
| `src/store` | State: library, player, pencarian, foto, akun |
| `src/components/player-dock.tsx` | Satu pemutar YouTube IFrame untuk seluruh aplikasi |

## Keputusan yang mengikuti aturan YouTube

- Video yang sedang diputar selalu terlihat, minimal 200×200 px. Menyembunyikannya akan menjeda video.
- Info video yang tersimpan diperbarui setelah 7 hari (batas YouTube 30 hari). Video yang sudah hilang ditandai.
- Tidak ada unduhan, ekstraksi audio, atau penghapusan branding dan iklan.

## Pemeriksaan

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npm run lint
```
