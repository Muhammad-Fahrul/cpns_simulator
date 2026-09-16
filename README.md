# CPNS Simulator

Project awal aplikasi latihan soal CPNS menggunakan Next.js App Router, TypeScript,
Tailwind CSS, dan Supabase.

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` pada `.env.local`.

Endpoint `GET /api/health/supabase` digunakan untuk memeriksa koneksi Supabase tanpa
bergantung pada schema database. Endpoint tersebut memanggil Supabase Auth dan
mengembalikan status `503` jika environment variable belum dikonfigurasi atau
Supabase tidak dapat diakses.

## Database

Migration schema CPNS berada di `supabase/migrations/002_create_cpns_schema.sql`.
Jalankan seluruh isi file tersebut sekali melalui **Supabase Dashboard → SQL
Editor → New query**. Migration membuat tabel kategori, soal, attempt, jawaban
attempt, seed kategori TWK/TIU/TKP, foreign key, index, dan RLS.

Migration lanjutan `supabase/migrations/003_add_attempt_created_at.sql` menambahkan
timestamp `created_at` untuk pengurutan riwayat attempt. Jika menggunakan Supabase
CLI, jalankan `npx supabase db push` untuk menerapkan migration yang belum berjalan.

Migration `supabase/migrations/004_create_profiles.sql` membuat tabel profil user
dengan role `user` atau `superuser`, RLS, dan trigger untuk membuat profil otomatis
saat user Google selesai signup.

Migration `supabase/migrations/005_add_contributor_workflow.sql` menambahkan alur
contributor: `contributor_applications`, status review pada `questions`, dan
`notifications`, termasuk foreign key, validasi status, serta RLS untuk user,
contributor approved, dan superuser.

## Google OAuth

Aktifkan provider Google di **Supabase Dashboard → Authentication → Providers →
Google** menggunakan Client ID dan Client Secret dari Google Cloud. Tambahkan
URL callback berikut di Google Cloud dan Supabase **Authentication → URL
Configuration**:

```text
https://<project-ref>.supabase.co/auth/v1/callback
https://<vercel-domain>/auth/callback
http://localhost:3000/auth/callback
```

Halaman `/quiz/*` dilindungi oleh `proxy.ts` dan otomatis mengarahkan user yang
belum login ke `/login`.

## Deploy ke Vercel

1. Import repository ini di [Vercel](https://vercel.com/new) dan pilih framework
   `Next.js`.
2. Tambahkan `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` pada
   Environment Variables untuk environment yang akan dideploy.
3. Deploy dengan konfigurasi pada `vercel.json` (`npm ci` lalu `npm run build`).
4. Setelah deploy, buka `/api/health/supabase` pada URL deployment dan pastikan
   response berisi `"connected": true`.
