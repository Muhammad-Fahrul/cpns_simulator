# AGENTS.md — Konvensi Project CPNS App

Dokumen ini WAJIB dibaca setiap session baru (opencode, atau agent lain) sebelum
mengerjakan issue apapun di repo ini. Tujuannya: menjaga konsistensi kode antar-session,
karena tiap fitur dikerjakan di issue/PR terpisah oleh session yang berbeda.

## Tentang Project

Aplikasi web latihan soal CPNS (Calon Pegawai Negeri Sipil) dengan kategori resmi
TWK, TIU, TKP. User login via Google, mengerjakan soal per kategori, melihat hasil
dan riwayat pengerjaan. Ada role superuser untuk memantau user terdaftar dan progress
mereka.

## Stack

- Next.js 14+ (App Router), TypeScript
- Supabase (PostgreSQL + Auth + Row Level Security)
- Tailwind CSS
- Hosting: Vercel (frontend) + Supabase (database/auth), keduanya free tier

## Struktur Folder

```
/app
  /(auth)/login          → halaman login
  /quiz/[category]        → halaman pengerjaan soal
  /result/[attemptId]     → halaman hasil
  /history                → riwayat attempt user
  /admin                  → dashboard superuser
  /api/...                → route handlers (jika perlu server logic di luar Server Action)
/components               → komponen reusable (Button, QuestionCard, dll)
/lib
  /supabase
    client.ts             → Supabase client untuk Client Component
    server.ts             → Supabase client untuk Server Component/Route Handler
  /types.ts                → shared TypeScript types (Question, Attempt, Profile, dll)
/supabase
  /migrations              → file SQL schema, urut berdasarkan nomor issue
```

## Aturan Supabase Client

- **Server Component / Server Action / Route Handler** → gunakan `lib/supabase/server.ts`
  (pakai cookies dari request, bukan client-side key).
- **Client Component** (butuh interaktivitas) → gunakan `lib/supabase/client.ts`.
- JANGAN mix keduanya dalam satu komponen.

## Aturan Auth & Role

- Login menggunakan Google OAuth via Supabase Auth.
- Role user disimpan di tabel `profiles.role` (`'user'` | `'superuser'`), default `'user'`.
- Superuser di-assign manual lewat SQL editor Supabase (bukan lewat UI signup).
- Cek role di server-side (Server Component/middleware), jangan hanya di client —
  role check di client bisa di-bypass.
- Halaman `/admin` wajib redirect kalau role bukan `'superuser'`.
- Semua tabel yang menyimpan data user (`attempts`, `attempt_answers`, `profiles`)
  wajib punya RLS aktif: user biasa hanya boleh baca/tulis datanya sendiri,
  superuser boleh baca semua.

## Konvensi Penamaan

- Nama tabel & kolom database: snake_case, boleh bahasa Indonesia — konsisten dengan
  schema yang sudah ada (`pertanyaan`, `kunci_jawaban`, `pilihan_a`, dst).
- Nama file/komponen React: PascalCase untuk komponen, camelCase untuk fungsi/variabel.
- Route folder: kebab-case.

## Kerjaan Keamanan

- WAJIB baca `docs/SECURITY_PLAYBOOK.md` sebelum mengerjakan issue
  keamanan — di sana ada protokol verifikasi, checklist ancaman Supabase,
  alur eksekusi, dan panduan otomasi. Perintah cepat (opencode):
  `/verify-finding`, `/security-plan`, `/security-verify`.
- Setiap permukaan istimewa baru (grant, policy, RPC definer, trigger)
  WAJIB disertai uji regresi (API-test dan/atau asersi SQL, lihat §4
  playbook) — jangan cuma implementasi tanpa test.

## Scope per Issue

- Setiap issue dikerjakan sebagai 1 PR terpisah.
- JANGAN implementasi fitur di luar acceptance criteria issue yang sedang dikerjakan,
  meskipun terlihat related — itu scope issue lain.
- Kalau butuh keputusan yang tidak disebutkan di issue (misal styling detail, edge case
  yang tidak jelas), TANYA dulu di komentar issue/PR — jangan asumsi arsitektur sendiri.

## Environment Variables

- Semua secret di `.env.local` (tidak di-commit).
- Referensi lengkap selalu ada di `.env.example` — wajib diperbarui kalau menambah
  env var baru.

## Testing

- Unit test (Jest): logic murni yang berisiko tinggi kalau salah —
  perhitungan skor, validasi role, transisi status soal (draft →
  pending_review → approved/rejected)
- E2E test (Playwright): alur kritis end-to-end — login → quiz → submit
  → hasil; apply kontributor → submit soal → approval flow
- Setiap fitur baru yang menyentuh logic di atas WAJIB disertai test yang
  relevan sebelum PR dibuka — jangan cuma implementasi tanpa test
- Jalankan sebelum push:
  - npm run build
  - npm run test
  - npm run test:e2e (kalau fitur menyentuh alur kritis)
- PR akan diblokir otomatis lewat CI/GitHub Actions kalau salah satu gagal

## Memulai Issue Baru

Untuk memulai kerjaan dari issue baru:

1. Jalankan: `git checkout main && git pull`
2. Ambil detail issue: `gh issue view <nomor> --json title,body,labels`
3. Buat branch dengan prefix yang sesuai tipe issue:
   - `feature/issue-<nomor>-<slug>` untuk fitur baru
   - `fix/issue-<nomor>-<slug>` untuk bug/perbaikan minor
   - `chore/issue-<nomor>-<slug>` untuk hal non-fitur (docs, config, dsb)
4. Mulai implementasi sesuai deskripsi issue, ikuti konvensi dokumen ini.

Catatan penomoran: issue #18 tidak pernah ada (dilewati permanen — GitHub
tidak memakai ulang nomor issue yang dihapus). Rangkaian modernisasi
dashboard admin memakai #19–#25; nomor issue baru lanjut dari #26. Jangan
mencari atau membuat ulang #18.

## Sebelum Submit PR

- Pastikan `npm run build` sukses tanpa error.
- Pastikan RLS Supabase aktif dan benar untuk tabel yang menyimpan data user.
- Pastikan tidak ada fitur yang ditambahkan di luar acceptance criteria issue.