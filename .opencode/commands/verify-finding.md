---
description: Verifikasi temuan keamanan terhadap kode (read-only, tanpa apply)
---

Verifikasi temuan keamanan "$ARGUMENTS" mengikuti §1 docs/SECURITY_PLAYBOOK.md.
Bekerja read-only: baca file, JANGAN menulis/mengubah apa pun.

Langkah:
1. Baca AGENTS.md dan docs/SECURITY_PLAYBOOK.md bila belum dibaca sesi ini.
2. Baca file yang dituduh temuan (migrasi di supabase/migrations, policy,
   kode app terkait) — kutip nomor baris persis.
3. Grep seluruh supabase/migrations untuk mitigasi yang mungkin terlewat
   (trigger, policy lain, RPC gate) dan grep app/ untuk semua pembaca/
   penulis sah tabel yang terdampak.
4. Nilai PoC: apakah request yang diklaim benar-benar lolos grant + policy
   + trigger yang ada saat ini?
5. Nilai solusi yang diusulkan: arah benar saja tidak cukup — inventarisir
   alur legal yang akan rusak (scoring, review, seed service-key, dsb.)
   dan catat penyempurnaan yang diperlukan.

Output dengan format tetap per temuan:
file/lokasi → severity (critical/high/medium/low) → kenapa bahaya →
saran fix konkret. Akhiri dengan pertanyaan klarifikasi bila ada keputusan
desain yang harus dipilih user. Jangan mulai implementasi.
