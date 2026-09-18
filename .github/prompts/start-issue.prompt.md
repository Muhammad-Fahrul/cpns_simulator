---
agent: agent
---
Mulai kerjakan item baru dari issue:
1. Jalankan: git checkout main && git pull
2. Tanya nomor issue kalau belum disebutkan user
3. Ambil detail issue: gh issue view ${input:issueNumber} --json title,body,labels
4. Tentukan tipe branch dari label issue atau isi deskripsi:
   - feature/issue-<nomor>-<slug> untuk fitur baru
   - fix/issue-<nomor>-<slug> untuk bug/perbaikan minor
   - chore/issue-<nomor>-<slug> untuk hal non-fitur (docs, config, dsb)
5. Buat branch dengan prefix yang sesuai, checkout ke branch itu
6. Mulai implementasi sesuai deskripsi issue, ikuti konvensi di AGENTS.md
