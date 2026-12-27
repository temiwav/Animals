-- Store generated drafts + input hash so identical requests are served from
-- history instead of consuming provider tokens again.
alter table public.ai_generations add column if not exists draft jsonb;
alter table public.ai_generations add column if not exists "inputHash" text;
create index if not exists ai_generations_hash_idx
  on public.ai_generations(kind, "inputHash", "createdAt" desc);
