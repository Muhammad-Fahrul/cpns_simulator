# Security Playbook — CPNS Simulator

Sistem kerja keamanan end-to-end repo ini: dari temuan → verifikasi →
perbaikan → uji otomatis. Dokumen ini WAJIB dibaca setiap session yang
mengerjakan issue keamanan, melengkapi `AGENTS.md` (yang tetap menjadi
aturan umum semua session).

Perintah cepat (opencode): `/verify-finding`, `/security-plan`,
`/security-verify`. Detail di `.opencode/commands/`.

## §1 — Menerima temuan: protokol verifikasi (read-only dulu)

Setiap temuan (dari AI, audit manual, atau laporan) HARUS diverifikasi
terhadap kode sebelum direncanakan. Jangan percaya, jangan langsung fix.

1. Baca file yang dituduh (migrasi, policy, kode app) — kutip baris persis.
2. Jawab dengan format tetap: **file/lokasi → severity**
   (`critical`/`high`/`medium`/`low`) **→ kenapa bahaya → saran fix konkret**.
3. Nilai PoC-nya: apakah request yang diklaim benar-benar lolos grant +
   policy + trigger yang ada? Periksa juga mitigasi yang mungkin terlewat
   (grep seluruh `supabase/migrations`).
4. Nilai solusi yang diusulkan: arah benar saja tidak cukup — inventarisir
   semua pembaca/penulis sah yang terdampak (grep `from('tabel')`,
   `.rpc(`, policy terkait) agar fix tidak merusak alur legal.
5. JANGAN ubah file selama verifikasi (plan mode). Saran fix ≠ eksekusi.

## §2 — Checklist ancaman Supabase (model ancaman repo ini)

Arsitektur Supabase membuka database sebagai API: default-nya terbuka,
keamanan dikurangi aktif. Setiap review keamanan WAJIB memeriksa:

1. **Grant vs RLS (baris vs kolom).** RLS hanya membatasi BARIS.
   Policy `USING (auth.uid() = id)` tidak melindungi kolom lain di baris
   yang sama. Kolom sensitif (`role`, kunci, `pembahasan`, skor) wajib
   column-level GRANT atau tidak punya grant sama sekali.
2. **Trigger di tabel anak.** Guard di tabel induk tidak berlaku untuk
   tabel anak (`question_options`, `question_images`). Setiap policy
   `FOR ALL` tanpa syarat status = curigai bypass moderasi.
3. **Gate RPC definer.** Fungsi `security definer` bypass RLS: wajib ada
   pemeriksaan otorisasi DI DALAM fungsi (`is_superuser()` / kepemilikan /
   keanggotaan cluster). RPC tanpa gate = endpoint terbuka.
4. **Pengecualian peran.** Guard menyala HANYA untuk peran aplikasi
   PostgREST (`anon`, `authenticated`) — pola WHEN
   `IN ('anon', 'authenticated')`. Jangan daftar-hitam nama peran admin
   (nama peran pooler bervariasi — pelajaran #55). `service_role`/
   `postgres` memang bypass by design; PostgREST tak bisa naik ke sana.
5. **Seed memakai service key** (`auth.uid()` NULL): trigger/guard harus
   lolos untuknya, atau seed rusak. Uji ini di CI, bukan asumsi.
6. **Tulis langsung vs RPC.** Setiap tabel dengan grant tulis ke
   `authenticated` adalah permukaan pemalsuan — skor, attempt, jawaban.
   Penulisan sensitif harus eksklusif milik server (RPC definer + revoke).
7. **Migrasi yang sudah ter-apply tidak ditulis ulang.** Koreksi selalu
   maju via file migrasi baru (pelajaran `023`). File yang tak pernah bisa
   dieksekusi di DB manapun (kasus `017`) boleh diperbaiki langsung karena
   tidak ada DB yang menjalankannya — catat alasannya di komentar.

## §3 — Alur eksekusi standar

1. Issue GitHub (pakai template `security`) → branch
   `fix/issue-<N>-<slug>` dari `main` terbaru (`chore/` untuk non-fitur).
2. Migrasi bernomor urut berikutnya (`supabase/migrations/`); JANGAN
   mengisi gap nomor; JANGAN edit migrasi ter-apply (lihat §2.7).
3. Kode aplikasi minimal — hanya titik yang perlu (inventarisasi §1.4).
4. Uji (lihat §4), lalu `npm run build` + `npm run test` + `npm run lint`.
5. Push → CI hijau (job `validate` + `security`) → PR (closes #N).
6. Staging dulu (otomatis via CI: push migrasi → seed → uji). Production
   manual dan berurutan: pastikan kode pemanggil RPC SUDAH live di Vercel
   SEBELUM push migrasi revoke; lalu uji asap via UI (submit/aksi nyata).
7. Keputusan yang menyimpang dari usulan (mis. Opsi A vs B) dicatat di
   komentar migrasi + body PR — bukan di memori sesi.

## §4 — Memperluas otomasi keamanan

Otomasi hidup di tiga tempat; tambah ketiganya untuk tiap celah baru:

- **API-test** (`e2e/security-api.spec.ts`, mode `request` saja, tanpa
  browser): PoC HTTP sebagai user uji (positif + negatif). Skip graceful
  tanpa env; gagal eksplisit di CI tanpa secret (guard di workflow).
- **Asersi SQL** (`supabase/security-tests/NN_<slug>.sql`): grant
  (information_schema), trigger (pg_trigger + pg_get_triggerdef),
  perilaku via impersonasi (`SET ROLE authenticated` +
  `set_config('request.jwt.claims', ...)`), selalu dalam transaksi yang
  di-rollback. Tiap file diakhiri marker `NN_<slug>: PASS`. Sertakan blok
  anti-vakum: buktikan uji mampu melihat pelanggaran bila proteksi dibuka.
- **Seed** (`scripts/seed-security-staging.mjs`): fixture idempoten
  ber-prefix `SECURITY-TEST`, output JSON ke `e2e/security-seed.json`
  (di-gitignore). Runner: `scripts/run-security-tests.mjs`
  (`npm run test:security`).
- Urutan file SQL penting (glob terurut); token `__...__` diganti runner
  dari seed JSON. Target: project staging `cpns-simulator-prev` — JANGAN
  pernah arahkan suite ke production.

## §5 — Secret & environment

- Aplikasi: `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  (Vercel + `.env.local`). Tidak ada service key di runtime.
- Otomasi staging: `STAGING_URL`, `STAGING_ANON_KEY`,
  `STAGING_SERVICE_KEY`, `STAGING_DB_URL` (**Session pooler**, port 5432 —
  runner GitHub tak mencapai direct IPv6), `SECURITY_TEST_PASSWORD`.
  Hanya di GitHub Actions secrets / `.env.local`, tak pernah di-commit.
- Referensi nama (tanpa nilai) di `.env.example` — wajib diperbarui.
