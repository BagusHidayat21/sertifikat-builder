-- ============================================================
-- MIGRATION 012: Atomic certificate numbering
-- ============================================================
-- Templates may define `layout_config.numbering` (see NumberingConfig in src/types/template-layout.ts),
-- e.g. certificateNo "SERKOM/UBIG/JC/{SEQ:3}/{YYYY}". The {SEQ} value comes from next_certificate_seq(),
-- which increments a named counter atomically, so two people generating at the same time never get
-- the same number (the old client-side "read last number + 1" could).
--
-- To continue an existing paper series (e.g. last issued manually: 073), seed the counter once:
--   insert into public.certificate_counters (scope, last_value) values ('ubig-serkom-jc', 73)
--   on conflict (scope) do update set last_value = excluded.last_value;
-- Idempotent.
-- ============================================================

create table if not exists public.certificate_counters (
  scope      text primary key,
  last_value integer not null default 0 check (last_value >= 0),
  updated_at timestamptz not null default now()
);
-- No policies on purpose: the table is only reachable through the function below.
alter table public.certificate_counters enable row level security;

create or replace function public.next_certificate_seq(p_scope text) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v integer;
begin
  if not public.is_dashboard_user() then
    raise exception 'not allowed to issue certificate numbers';
  end if;
  if p_scope is null or length(p_scope) = 0 or length(p_scope) > 100 then
    raise exception 'invalid counter scope';
  end if;
  insert into certificate_counters as c (scope, last_value) values (p_scope, 1)
  on conflict (scope) do update set last_value = c.last_value + 1, updated_at = now()
  returning c.last_value into v;
  return v;
end $$;

revoke all on function public.next_certificate_seq(text) from public, anon, authenticated;
grant execute on function public.next_certificate_seq(text) to authenticated;

-- /cek/<check_number> must identify exactly one certificate
create unique index if not exists uq_certificates_check_number
  on public.certificates (check_number) where check_number is not null;

-- ROLLBACK
-- drop index if exists public.uq_certificates_check_number;
-- drop function if exists public.next_certificate_seq(text);
-- drop table if exists public.certificate_counters;
