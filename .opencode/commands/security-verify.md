---
description: Jalankan matriks verifikasi standar sebelum push/PR
---

Jalankan verifikasi standar repo ini sebelum commit/push/PR, mengikuti
konvensi AGENTS.md dan §3 docs/SECURITY_PLAYBOOK.md.

Langkah berurutan, hentikan dan laporkan bila ada yang merah:
1. `npm run build` — harus sukses tanpa error.
2. `npm run test` — Jest harus hijau (bila watchman EIO di sandbox,
   ulangi dengan `npx jest --runInBand --ci --watchman=false` dan catat).
3. `npm run lint` — 0 error (warning pre-existing di app/page.tsx diabaikan).
4. `npx tsc --noEmit --skipLibCheck --module esnext --moduleResolution bundler --target es2020 e2e/security-api.spec.ts` — spec harus typecheck bersih.
5. `npx playwright test e2e/security-api.spec.ts --reporter=list` — tanpa
   env staging harus SKIP graceful (bukan gagal, bukan butuh browser).
6. Untuk perubahan migrasi: pastikan penomoran berurut tanpa gap, tidak
   mengedit migrasi ter-apply (kecuali yang tak pernah bisa dieksekusi —
   catat alasannya), dan migrasi baru tercantum di push berikutnya.
7. Ringkas hasil per langkah (hijau/merah + bukti), lalu nyatakan siap
   commit/push/PR atau perbaikan apa yang kurang.
