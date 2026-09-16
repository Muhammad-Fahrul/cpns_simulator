-- CPNS Simulator schema

create extension if not exists "pgcrypto";

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  created_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  question text not null,
  option_a text not null,
  option_b text not null,
  option_c text not null,
  option_d text not null,
  option_e text not null,
  kunci_jawaban text not null check (kunci_jawaban in ('A', 'B', 'C', 'D', 'E')),
  explanation text,
  created_at timestamptz not null default now()
);

create index questions_category_id_idx on public.questions (category_id);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete restrict,
  total_questions integer not null check (total_questions >= 0),
  correct_answers integer not null default 0
    check (correct_answers >= 0 and correct_answers <= total_questions),
  score numeric(5, 2) not null default 0 check (score >= 0 and score <= 100),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index attempts_user_id_idx on public.attempts (user_id);
create index attempts_category_id_idx on public.attempts (category_id);

create table public.attempt_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete restrict,
  selected_answer text check (
    selected_answer is null
    or selected_answer in ('A', 'B', 'C', 'D', 'E')
  ),
  is_correct boolean not null default false,
  answered_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);

create index attempt_answers_attempt_id_idx
  on public.attempt_answers (attempt_id);
create index attempt_answers_question_id_idx
  on public.attempt_answers (question_id);

insert into public.categories (code, name)
values
  ('TWK', 'Tes Wawasan Kebangsaan'),
  ('TIU', 'Tes Intelegensia Umum'),
  ('TKP', 'Tes Karakteristik Pribadi')
on conflict (code) do nothing;

alter table public.categories enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_answers enable row level security;

create policy "Anyone can read categories"
  on public.categories for select
  using (true);

create policy "Anyone can read questions"
  on public.questions for select
  using (true);

create policy "Users can read their own attempts"
  on public.attempts for select
  using (auth.uid() = user_id);

create policy "Users can create their own attempts"
  on public.attempts for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own attempts"
  on public.attempts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own attempts"
  on public.attempts for delete
  using (auth.uid() = user_id);

create policy "Users can read answers from their own attempts"
  on public.attempt_answers for select
  using (
    exists (
      select 1
      from public.attempts
      where attempts.id = attempt_answers.attempt_id
        and attempts.user_id = auth.uid()
    )
  );

create policy "Users can create answers for their own attempts"
  on public.attempt_answers for insert
  with check (
    exists (
      select 1
      from public.attempts
      where attempts.id = attempt_answers.attempt_id
        and attempts.user_id = auth.uid()
    )
  );

create policy "Users can update answers from their own attempts"
  on public.attempt_answers for update
  using (
    exists (
      select 1
      from public.attempts
      where attempts.id = attempt_answers.attempt_id
        and attempts.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.attempts
      where attempts.id = attempt_answers.attempt_id
        and attempts.user_id = auth.uid()
    )
  );

create policy "Users can delete answers from their own attempts"
  on public.attempt_answers for delete
  using (
    exists (
      select 1
      from public.attempts
      where attempts.id = attempt_answers.attempt_id
        and attempts.user_id = auth.uid()
    )
  );
