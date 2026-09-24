---
description: Susun rencana eksekusi perbaikan keamanan (tanpa mengubah kode)
---

Susun rencana eksekusi untuk "$ARGUMENTS" mengikuti §2-§3
docs/SECURITY_PLAYBOOK.md. Bekerja read-only: rencana saja, JANGAN
menulis kode/migrasi.

Langkah:
1. Baca AGENTS.md dan docs/SECURITY_PLAYBOOK.md bila belum dibaca sesi ini.
2. Petakan dependensi: nomor migrasi berikutnya (ls supabase/migrations),
   nomor issue berikutnya, tabel/kolom/RPC yang tersentuh, dan SEMUA
   pembaca/penulis sah yang terdampak (app/actions.ts, halaman, seed,
   suite e2e/security-api.spec.ts dan supabase/security-tests/).
3. Pilih strategi rilis: 1 PR (terima jendela outage singkat) vs 2 PR
   bertahap — aditif dulu (RPC/fungsi), revoke belakangan setelah kode
   live. Rekomendasikan dan minta keputusan bila berdampak.
4. Rancang uji: API-test baru (PoC + kontrol positif), berkas SQL baru
   (struktural + perilaku + anti-vakum), perlu-tidaknya fixture seed baru.
5. Tulis rencana bernomor (langkah, file, acceptance criteria, risiko,
   urutan push staging-vs-production). Tanyakan keputusan yang belum jelas
   via question tool (mis. allowlist vs denylist, cakupan trigger).
