---
name: start-issue
description: Gunakan skill ini setiap kali user minta mulai mengerjakan issue GitHub baru (fitur, bug fix, atau chore). Meliputi update dari main, membuat branch dengan prefix yang sesuai, dan membaca detail issue.
---

# Memulai Issue Baru

Saat user minta mulai kerjakan issue (baik fitur baru, bug fix, atau
perbaikan minor), lakukan langkah berikut sebelum menulis kode apa pun:

1. `git checkout main && git pull`
2. Ambil detail issue: `gh issue view <nomor> --json title,body,labels`
3. Tentukan prefix branch dari tipe issue:
   - `feature/issue-<nomor>-<slug>` untuk fitur baru
   - `fix/issue-<nomor>-<slug>` untuk bug/perbaikan minor
   - `chore/issue-<nomor>-<slug>` untuk hal non-fitur (docs, config, dsb)
4. Buat dan checkout branch dengan prefix yang sesuai
5. Mulai implementasi sesuai deskripsi issue, ikuti konvensi di AGENTS.md
