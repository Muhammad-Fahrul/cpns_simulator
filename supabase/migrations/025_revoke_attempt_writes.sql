-- Penulisan attempt eksklusif milik server, Fase 2 revoke (issue #59).
--
-- Prasyarat ROLLOUT: gabungkan PR Fase 1 (#58) dan pastikan Vercel sudah
-- deploy kode yang memakai RPC submit_attempt SEBELUM file ini di-push ke
-- production. Kode lama (insert langsung) rusak seketika setelah revoke.
-- Staging bebas di-push kapan saja via CI (tidak ada aplikasi yang dibaca).
--
-- Isi: cabut hak tulis langsung attempts/attempt_answers dari authenticated
-- (sebelumnya siapa pun bisa POST skor 100), hapus policy tulis yang yatim
-- (SELECT dipertahankan untuk history/result/admin), dan hapus RPC
-- get_answer_keys yang tak terpakai lagi sejak Fase 1 agar tidak menjadi
-- permukaan istimewa yang tak dirawat.

revoke insert, update, delete on public.attempts from authenticated;
revoke insert, update, delete on public.attempt_answers from authenticated;

drop policy if exists "Users can create their own attempts"
  on public.attempts;
drop policy if exists "Users can update their own attempts"
  on public.attempts;
drop policy if exists "Users can delete their own attempts"
  on public.attempts;

drop policy if exists "Users can create answers for their own attempts"
  on public.attempt_answers;
drop policy if exists "Users can update answers from their own attempts"
  on public.attempt_answers;
drop policy if exists "Users can delete answers from their own attempts"
  on public.attempt_answers;

drop function if exists public.get_answer_keys(uuid, uuid, uuid[]);
