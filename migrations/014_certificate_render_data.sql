-- ============================================================
-- MIGRATION 014: Certificate render data (re-render on edit)
-- ============================================================
-- Stores the inputs a certificate was rendered from (member name, raw certificate input, Excel
-- row, score values, numbering variables, date format, layout version). With it, an admin can fix
-- a typo and the front, back and PDF are rendered again and overwrite the stored files, instead of
-- only the database row changing.
--
-- It lives in its own table, not on `certificates`: certificates are readable by anyone (public
-- verification pages use `select *`), while render data holds Excel columns and score values that
-- only the tenant should see. No anon policy exists, so anon cannot read it.
--
-- Certificates issued before this migration have no row here: editing them updates the data only,
-- and the dialog says the image stays as it is.
-- Run it before deploying the code that uses it. Idempotent.
-- ============================================================

create table if not exists public.certificate_render_data (
  certificate_id uuid primary key references public.certificates(id) on delete cascade,
  tenant_id      uuid references public.tenants(id) on delete cascade,
  data           jsonb not null,
  updated_at     timestamptz not null default now()
);

create index if not exists certificate_render_data_tenant_idx
  on public.certificate_render_data (tenant_id);

drop trigger if exists certificate_render_data_set_updated_at on public.certificate_render_data;
create trigger certificate_render_data_set_updated_at
  before update on public.certificate_render_data
  for each row execute function public.set_updated_at();

alter table public.certificate_render_data enable row level security;

drop policy if exists crd_select on public.certificate_render_data;
drop policy if exists crd_insert on public.certificate_render_data;
drop policy if exists crd_update on public.certificate_render_data;
drop policy if exists crd_delete on public.certificate_render_data;
create policy crd_select on public.certificate_render_data for select to authenticated
  using (public.is_tenant_member(tenant_id));
create policy crd_insert on public.certificate_render_data for insert to authenticated
  with check (public.is_tenant_member(tenant_id));
create policy crd_update on public.certificate_render_data for update to authenticated
  using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
create policy crd_delete on public.certificate_render_data for delete to authenticated
  using (public.is_tenant_member(tenant_id));

-- ROLLBACK
-- drop table if exists public.certificate_render_data;
