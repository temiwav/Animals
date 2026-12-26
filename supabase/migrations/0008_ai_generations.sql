-- 0008_ai_generations.sql — AI listing-generation history (admin audit trail).
create table if not exists public.ai_generations (
  id         text primary key,
  uid        text not null,
  kind       text not null default 'animal_listing',
  input      jsonb not null default '{}'::jsonb,
  model      text,
  status     text not null default 'generated',
  "createdAt" timestamptz not null default now()
);
create index if not exists ai_generations_uid_idx on public.ai_generations(uid, "createdAt" desc);

alter table public.ai_generations enable row level security;
-- Staff read their own history; inserts happen via service role (worker).
create policy ai_generations_read_staff on public.ai_generations
  for select to authenticated
  using (exists (select 1 from public.staff_roles sr where sr.user_id = auth.uid()));
revoke all on public.ai_generations from anon, authenticated;
grant select, insert on public.ai_generations to service_role;
