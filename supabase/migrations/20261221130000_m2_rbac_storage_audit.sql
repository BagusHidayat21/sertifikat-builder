-- M2: 2-Layer RBAC foundation, tenant-aware Storage isolation, immutable audit_logs,
-- and authenticated recipient portal RPC (list_my_certificates).
--
-- Backward compatibility note:
-- Existing deployed code and policies continue using tenant_members.role in
-- ('owner', 'manager', 'staff'). The canonical SaaS mapping lives in
-- src/lib/auth/permissions.ts:
--   owner   <-> admin_tenant
--   manager <-> team_tenant
--   staff   <-> team_tenant
--   user    <-> user (recipient portal /my-certificates)
--
-- Security model:
-- - profiles.platform_role is writable by service_role only (existing grants revoke
--   INSERT/UPDATE/DELETE from anon and authenticated).
-- - public.audit_logs is append-only (no INSERT/UPDATE/DELETE grants for anon or authenticated).
-- - storage.objects enforces strict UUID folder ownership whenever the first path segment is a
--   valid UUID ({tenant_id}/... for templates/tenants/certificates, {user_id}/... for profile),
--   while preserving legacy non-UUID paths until existing objects are migrated.

-- ------------------------------------------------------------
-- 1. Platform / Internal Roles & global billing metadata columns
-- ------------------------------------------------------------
alter table public.profiles
  add column if not exists platform_role text
    check (platform_role in ('admin_certify', 'team_certify', 'billing_certify', 'support_certify')),
  add column if not exists welcome_bonus_claimed_at timestamptz;

comment on column public.profiles.platform_role is
  'Internal Certify staff role (separate from tenant membership). Written by service_role only.';
comment on column public.profiles.welcome_bonus_claimed_at is
  'Timestamp when the account claimed its one-time welcome bonus (anti-abuse for M3).';

create index if not exists profiles_platform_role_idx
  on public.profiles (platform_role)
  where platform_role is not null;

alter table public.tenants
  add column if not exists default_timezone text not null default 'UTC',
  add column if not exists country_code text,
  add column if not exists tax_id text,
  add column if not exists billing_email text,
  add column if not exists is_suspended boolean not null default false;

comment on column public.tenants.default_timezone is 'Default IANA timezone for this organization.';
comment on column public.tenants.country_code is 'ISO-3166 alpha-2 country code for billing/tax.';
comment on column public.tenants.tax_id is 'Customer tax identifier (NPWP / VAT ID) printed on invoices.';
comment on column public.tenants.billing_email is 'Dedicated billing/retention notification email.';
comment on column public.tenants.is_suspended is 'true = suspended by platform admin/billing.';

-- ------------------------------------------------------------
-- 2. Private SECURITY DEFINER helpers (all pin search_path = '')
-- ------------------------------------------------------------
create or replace function private.try_uuid(p_value text) returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is null or p_value !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return p_value::uuid;
end
$$;

create or replace function private.is_platform_role(p_roles text[]) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active
      and p.platform_role = any (p_roles)
  );
$$;
comment on function private.is_platform_role(text[]) is
  'True when the active caller holds one of the specified Certify internal platform roles.';

create or replace function private.can_access_tenant_storage(p_name text) returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_folder text := (storage.foldername(p_name))[1];
  v_tenant uuid := private.try_uuid(v_folder);
begin
  if v_tenant is not null then
    return private.is_tenant_member(v_tenant);
  end if;
  -- Legacy flat paths (e.g. signatures/..., xid_cert.png) remain scoped to active dashboard users
  -- until existing storage objects are migrated under {tenant_id}/.
  return private.is_dashboard_user();
end
$$;

create or replace function private.can_access_profile_storage(p_name text) returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_folder text := (storage.foldername(p_name))[1];
  v_owner  uuid := private.try_uuid(v_folder);
begin
  if v_owner is not null then
    return v_owner = (select auth.uid());
  end if;
  return (select auth.uid()) is not null;
end
$$;

revoke all on function private.try_uuid(text) from public;
revoke all on function private.is_platform_role(text[]) from public;
revoke all on function private.can_access_tenant_storage(text) from public;
revoke all on function private.can_access_profile_storage(text) from public;

grant execute on function private.is_platform_role(text[]) to authenticated;
grant execute on function private.can_access_tenant_storage(text) to authenticated;
grant execute on function private.can_access_profile_storage(text) to authenticated;

-- ------------------------------------------------------------
-- 3. Immutable audit_logs table
-- ------------------------------------------------------------
create table if not exists public.audit_logs (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid references public.tenants (id) on delete set null,
  actor_user_id uuid references auth.users (id) on delete set null,
  actor_role    text,
  action        text not null,
  resource_type text not null,
  resource_id   text,
  ip_address    text,
  user_agent    text,
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

comment on table public.audit_logs is
  'Immutable append-only security and billing audit trail. Written by service_role / SECURITY DEFINER only.';

create index if not exists audit_logs_tenant_created_idx
  on public.audit_logs (tenant_id, created_at desc);
create index if not exists audit_logs_actor_created_idx
  on public.audit_logs (actor_user_id, created_at desc);
create index if not exists audit_logs_action_created_idx
  on public.audit_logs (action, created_at desc);

alter table public.audit_logs enable row level security;

revoke all on public.audit_logs from anon, authenticated;
grant select on public.audit_logs to authenticated;
grant select, insert on public.audit_logs to service_role;

drop policy if exists audit_logs_select_authorized on public.audit_logs;
create policy audit_logs_select_authorized on public.audit_logs
  for select to authenticated
  using (
    (tenant_id is not null and private.is_tenant_member(tenant_id, array['owner', 'manager']))
    or private.is_platform_role(array['admin_certify', 'team_certify', 'billing_certify', 'support_certify'])
  );

-- ------------------------------------------------------------
-- 4. Tighten storage.objects RLS for tenant & profile isolation
-- ------------------------------------------------------------
drop policy if exists storage_templates_all_dashboard_user on storage.objects;
create policy storage_templates_all_tenant_member on storage.objects
  for all to authenticated
  using (bucket_id = 'templates' and private.can_access_tenant_storage(name))
  with check (bucket_id = 'templates' and private.can_access_tenant_storage(name));

drop policy if exists storage_tenants_all_dashboard_user on storage.objects;
create policy storage_tenants_all_tenant_member on storage.objects
  for all to authenticated
  using (bucket_id = 'tenants' and private.can_access_tenant_storage(name))
  with check (bucket_id = 'tenants' and private.can_access_tenant_storage(name));

drop policy if exists storage_profile_all_authenticated on storage.objects;
create policy storage_profile_all_owner on storage.objects
  for all to authenticated
  using (bucket_id = 'profile' and private.can_access_profile_storage(name))
  with check (bucket_id = 'profile' and private.can_access_profile_storage(name));

drop policy if exists storage_certificates_delete_dashboard_user on storage.objects;
create policy storage_certificates_delete_tenant_member on storage.objects
  for delete to authenticated
  using (bucket_id = 'certificates' and private.can_access_tenant_storage(name));

-- ------------------------------------------------------------
-- 5. Recipient portal RPC: list_my_certificates()
-- Returns certificates issued to the caller's CONFIRMED email address across all tenants.
-- Identity comes strictly from auth.uid() / auth.users, never from request parameters.
-- ------------------------------------------------------------
create or replace function public.list_my_certificates()
returns table (
  id                        uuid,
  certificate_no            text,
  name                      text,
  category                  text,
  issue_date                date,
  expired_date              date,
  is_public                 boolean,
  certificate_image_url     text,
  certificate_thumbnail_url text,
  pdf_url                   text,
  tenant_name               text,
  template_name             text,
  updated_at                timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  select lower(u.email)
    into v_email
  from auth.users u
  where u.id = (select auth.uid())
    and u.email_confirmed_at is not null;

  if v_email is null or v_email = '' then
    return;
  end if;

  return query
    select
      c.id,
      c.certificate_no,
      c.name,
      coalesce(c.category, tpl.category) as category,
      c.issue_date,
      c.expired_date,
      c.is_public,
      c.certificate_image_url,
      c.certificate_thumbnail_url,
      c.pdf_url,
      t.name as tenant_name,
      tpl.name as template_name,
      c.updated_at
    from public.certificates c
    join public.members m on m.id = c.member_id
    left join public.tenants t on t.id = c.tenant_id
    left join public.templates tpl on tpl.id = c.template_id
    where lower(m.email) = v_email
    order by c.issue_date desc, c.created_at desc;
end
$$;

comment on function public.list_my_certificates() is
  'RPC: returns certificates matching the caller''s confirmed auth.users email across organizations.';

revoke all on function public.list_my_certificates() from public;
grant execute on function public.list_my_certificates() to authenticated;
