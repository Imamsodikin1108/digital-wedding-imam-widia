This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Ucapan & RSVP tamu

Ucapan dari form "RSVP & Ucapan" disimpan di server lewat `app/api/wishes` (logika penyimpanan di `lib/wishes.ts`), sehingga semua tamu bisa menulis dan saling membaca. Daftar disegarkan otomatis tiap 30 detik.

Penyimpanan dipilih otomatis:

| Hosting | Yang perlu diatur |
| --- | --- |
| Komputer sendiri / VPS / Docker | Tidak ada. Ucapan disimpan di `data/wishes.json` (sudah di `.gitignore`). Di Docker, pasang volume ke folder `data/`. Lokasi bisa diganti dengan `WISHES_FILE`. |
| Vercel / hosting serverless | Wajib pakai database **Neon (Postgres)**. Isi Environment Variable `DATABASE_URL` dengan connection string Neon (pilih yang "pooled", dari dashboard Neon: Connect). Bisa juga lewat integrasi Neon di Vercel, yang mengisi `POSTGRES_URL` otomatis (keduanya didukung). Tanpa ini form menampilkan pesan "Penyimpanan ucapan belum disiapkan", karena disk Vercel tidak permanen. |

Tabel `imam_widia_wishes` dibuat otomatis saat pertama dipakai (kolom: `id`, `name`, `status`, `message`, `created_at`). Namanya sengaja khusus agar aman bila database Neon yang sama dipakai aplikasi lain.

Catatan: jika `DATABASE_URL` ada di `.env.local`, `npm run dev` juga menulis ke database itu (data asli). Untuk uji coba lokal tanpa mengotori data, jangan isi `DATABASE_URL` di komputer (otomatis memakai `data/wishes.json`), atau pakai branch Neon terpisah.

Perlindungan spam: batas 5 kiriman per IP per 10 menit, nama maks. 60 dan ucapan maks. 500 karakter, serta kolom jebakan untuk bot. Mode berkas menyimpan maksimal 1000 ucapan terakhir; Neon tidak dibatasi.

Melihat atau menghapus ucapan: di dashboard Neon buka **SQL Editor** atau **Tables**, lalu pilih tabel `imam_widia_wishes`. Contoh menghapus satu ucapan: `DELETE FROM imam_widia_wishes WHERE id = '...';`. Di mode berkas, hapus entrinya dari `data/wishes.json`.
