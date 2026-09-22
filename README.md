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

## Testing

Jalankan unit/component test dengan Jest dan React Testing Library:

```bash
npm test
```

Jalankan deterministic end-to-end test dengan Playwright (Supabase dan OAuth
dimock, sehingga tidak memerlukan kredensial atau database nyata):

```bash
npx playwright install chromium
npm run test:e2e
```

Pull request checks menjalankan lint, unit test, build, dan Playwright melalui
`.github/workflows/pr.yml`. Trace, screenshot, video, dan report Playwright
diunggah sebagai artifact jika job gagal.

Setelah workflow berhasil berjalan sekali, maintainer harus membuka **Settings →
Branches** (atau repository ruleset), menambahkan branch protection untuk branch
utama, lalu mewajibkan check **Pull request checks / validate** sebelum merge.
Dengan begitu PR diblokir ketika salah satu tahap CI gagal. Konfigurasi ini adalah
pengaturan repository GitHub dan tidak dapat diaktifkan hanya dari file workflow.

### Uji keamanan otomatis

Regresi untuk kerentanan #49 (eskalasi role) dan #50 (eksposur kunci jawaban).
Menembak project **staging** (`cpns-simulator-prev`), bukan production:

```bash
npm run seed:security-staging   # seed akun + data uji (idempoten)
npx playwright test e2e/security-api.spec.ts  # PoC HTTP (tanpa browser)
npm run test:security           # asersi SQL grant/trigger/RPC
```

Butuh env staging di `.env.local` (lihat `.env.example`) dan CLI terhubung ke
project staging. Tanpa env tersebut, spec API otomatis di-skip. Di CI, job
`security` membutuhkan GitHub secrets: `STAGING_URL`, `STAGING_ANON_KEY`,
`STAGING_SERVICE_KEY`, `STAGING_DB_URL`, `SECURITY_TEST_PASSWORD`.
`STAGING_DB_URL` wajib memakai **Session pooler** (dashboard staging →
Settings → Database → Connection string, pilih mode Session, port 5432,
user `postgres.<project-ref>`), karena runner GitHub tidak mencapai koneksi
direct IPv6. Password di-percent-encode bila mengandung karakter khusus.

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

Migration `supabase/migrations/008_private_question_access.sql` menjadikan soal
yang memiliki `contributor_id` sebagai cluster privat berdasarkan contributor dan
kategori. Soal legacy tanpa `contributor_id` tetap dapat dibaca semua user.
Pengguna dapat meminta akses, lalu pemilik cluster mengapprove, menolak, atau
mencabut akses melalui `/contributor/access`; superuser selalu memiliki akses.
Migration ini juga menambahkan `question_clusters`, tabel
`question_access_requests`, notifikasi akses, dan RLS pengganti policy baca soal
publik.

Migration `supabase/migrations/009_grant_api_table_privileges.sql` memberikan
privilege tabel kepada role PostgREST `authenticated` (serta akses baca publik
untuk kategori dan soal). Policy RLS tetap menjadi lapisan pembatas akses
per-user.

Migration `supabase/migrations/010_grant_question_write_privileges.sql`
menambahkan privilege `INSERT` dan `UPDATE` pada `questions` untuk role
`authenticated`. Policy RLS tetap memastikan hanya contributor yang sudah
approved atau superuser yang dapat menggunakan operasi tersebut.

### Memindahkan konfigurasi ke project Supabase baru

Project Supabase lama di Mumbai dapat dipertahankan sebagai staging, sedangkan
project baru di Singapore digunakan oleh aplikasi utama. Repository ini belum
menyimpan `supabase/config.toml`, sehingga setiap project harus dipilih secara
eksplisit saat menggunakan Supabase CLI.

Migration berikut hanya memindahkan konfigurasi database: tabel, index, seed
kategori, RLS, policy, function, dan trigger. Migration ini tidak menyalin
`auth.users`, profil, attempt, jawaban, atau data workflow lama. Jangan
menjalankan `db push` ke project Mumbai jika project tersebut harus tetap
menjadi staging.

Setelah project Singapore dibuat, siapkan project ref-nya lalu jalankan:

```bash
npx supabase login
npx supabase link --project-ref <singapore-project-ref>
npx supabase db push
```

Periksa daftar migration di dashboard project Singapore setelah perintah
berhasil. Gunakan URL API dan anon key project Singapore untuk `.env.local`:

```bash
cp .env.example .env.local
```

Kemudian isi `NEXT_PUBLIC_SUPABASE_URL` dan
`NEXT_PUBLIC_SUPABASE_ANON_KEY`. Nilai yang sama perlu diperbarui pada
Environment Variables Vercel. Jangan memasukkan `service_role` key ke
repository, browser, atau Environment Variable yang terekspos ke client.

Konfigurasi ulang Google provider pada project Singapore dan daftarkan callback
berikut pada Google Cloud serta Supabase Authentication → URL Configuration:

```text
https://<singapore-project-ref>.supabase.co/auth/v1/callback
https://<vercel-domain>/auth/callback
http://localhost:3000/auth/callback
```

Setelah deployment, verifikasi `/api/health/supabase`, login Google, pembuatan
`profiles` otomatis, dan akses quiz. Tetapkan role `superuser` secara manual
di project Singapore bila diperlukan.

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
