-- certificates, their atomic numbering counters, and the render inputs used to re-render on edit.

-- ------------------------------------------------------------
-- certificates
-- ------------------------------------------------------------
create table public.certificates (
  id                        uuid primary key default gen_random_uuid(),
  tenant_id                 uuid not null references public.tenants (id) on delete restrict,
  template_id               uuid references public.templates (id) on delete set null,
  member_id                 uuid references public.members (id) on delete set null,
  certificate_no            text not null unique,
  check_number              text,
  xid                       text unique,
  public_id                 text not null unique,
  is_public                 boolean not null default true,
  name                      text not null,
  description               text,
  issue_date                date not null,
  expired_date              date,
  category                  text,
  certificate_image_url     text,
  certificate_thumbnail_url text,
  score_image_url           text,
  score_thumbnail_url       text,
  text_layers               jsonb not null default '[]'::jsonb,
  pdf_url                   text,
  created_by                uuid references auth.users (id) on delete set null,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);
comment on table public.certificates is
  'Issued certificates. Rows with is_public = true are readable by anyone (verification pages).';
comment on column public.certificates.certificate_no is
  'Human number, may contain "/" (route /cek/[...certificate_no]). Issued via next_certificate_seq().';
comment on column public.certificates.check_number is 'Optional short number for /cek/<check_number>; unique when set.';
comment on column public.certificates.xid is 'Short id for /c/<xid> links.';
comment on column public.certificates.public_id is 'Public id for /c/redirect/<public_id> links.';
comment on column public.certificates.pdf_url is 'Vector PDF in the certificates bucket, when the template has pdfBackground.';

create unique index certificates_check_number_key on public.certificates (check_number) where check_number is not null;
create index certificates_tenant_id_idx on public.certificates (tenant_id);
create index certificates_template_id_idx on public.certificates (template_id);
create index certificates_member_id_idx on public.certificates (member_id);
create index certificates_created_by_idx on public.certificates (created_by);
create index certificates_created_at_idx on public.certificates (created_at desc);
create index certificates_name_idx on public.certificates (lower(name));

create trigger certificates_set_updated_at
  before update on public.certificates
  for each row execute function private.set_updated_at();

-- ------------------------------------------------------------
-- Atomic numbering: next_certificate_seq('<scope>') returns 1, 2, 3, ... without gaps caused by
-- concurrent generation. Scopes come from layout_config.numbering (docs/CERTIFICATE_NUMBERING.md).
-- ------------------------------------------------------------
create table public.certificate_counters (
  scope      text primary key,
  last_value integer not null default 0 check (last_value >= 0),
  updated_at timestamptz not null default now()
);
comment on table public.certificate_counters is
  'Numbering counters. No policy on purpose: only next_certificate_seq() touches this table.';

create function public.next_certificate_seq(p_scope text) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v integer;
begin
  if not private.is_dashboard_user() then
    raise exception 'not allowed to issue certificate numbers' using errcode = '42501';
  end if;
  if p_scope is null or length(p_scope) = 0 or length(p_scope) > 100 then
    raise exception 'invalid counter scope' using errcode = '22023';
  end if;
  insert into public.certificate_counters as c (scope, last_value) values (p_scope, 1)
  on conflict (scope) do update set last_value = c.last_value + 1, updated_at = now()
  returning c.last_value into v;
  return v;
end
$$;
comment on function public.next_certificate_seq(text) is
  'RPC: next number of a counter scope. Dashboard users only.';
revoke all on function public.next_certificate_seq(text) from public;
grant execute on function public.next_certificate_seq(text) to authenticated;

-- ------------------------------------------------------------
-- Render inputs (member name, raw input, Excel row, scores, numbering variables, date format,
-- layout version) so that editing a certificate re-renders its images and PDF. Separate table
-- because certificates are publicly readable and this data must stay inside the tenant.
-- ------------------------------------------------------------
create table public.certificate_render_data (
  certificate_id uuid primary key references public.certificates (id) on delete cascade,
  tenant_id      uuid not null references public.tenants (id) on delete cascade,
  data           jsonb not null,
  updated_at     timestamptz not null default now()
);
comment on table public.certificate_render_data is
  'Inputs a certificate was rendered from. Shape: src/features/certificates/render-data.ts.';

create index certificate_render_data_tenant_id_idx on public.certificate_render_data (tenant_id);

create trigger certificate_render_data_set_updated_at
  before update on public.certificate_render_data
  for each row execute function private.set_updated_at();

-- ------------------------------------------------------------
-- Access (anon read of public certificates: see public_access)
-- ------------------------------------------------------------
alter table public.certificates enable row level security;
alter table public.certificate_counters enable row level security;
alter table public.certificate_render_data enable row level security;

revoke all on public.certificates, public.certificate_counters, public.certificate_render_data
  from anon, authenticated;
grant select, insert, update, delete on public.certificates, public.certificate_render_data
  to authenticated, service_role;
grant select, insert, update, delete on public.certificate_counters to service_role;

-- Logged-in users see public certificates of any tenant (verification pages) and every
-- certificate of their own tenants.
create policy certificates_select_public_or_member on public.certificates
  for select to authenticated
  using (is_public or private.is_tenant_member(tenant_id));
create policy certificates_insert_tenant_member on public.certificates
  for insert to authenticated
  with check (private.is_tenant_member(tenant_id));
create policy certificates_update_tenant_member on public.certificates
  for update to authenticated
  using (private.is_tenant_member(tenant_id))
  with check (private.is_tenant_member(tenant_id));
create policy certificates_delete_tenant_member on public.certificates
  for delete to authenticated
  using (private.is_tenant_member(tenant_id));

create policy certificate_render_data_all_tenant_member on public.certificate_render_data
  for all to authenticated
  using (private.is_tenant_member(tenant_id))
  with check (private.is_tenant_member(tenant_id));
