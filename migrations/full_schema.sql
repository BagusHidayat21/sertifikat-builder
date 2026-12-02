-- ============================================================
-- CERTIFY: full schema for a FRESH Supabase database (schema only, no application data)
-- ============================================================
-- Accounts live in Supabase Auth; each one gets a row in public.profiles from a database trigger.
-- Paste the whole file into the SQL Editor and run it once. It is the final state of
-- migrations 000 + 009..017 (001..008 are already part of 000; the policy shapes from 011
-- are written directly, so no policy is created and then replaced).
--
-- NOT for an existing database: it aborts if public.certificates already exists.
-- Empty database that still has an older Certify schema: run scripts/sql/reset-app-schema.sql first.
-- Runs in one transaction: on any error nothing is applied.
-- The only rows inserted are the four storage bucket definitions (configuration, not data).
--
-- Keep it in sync: a new numbered migration must also be folded into this file.
-- ============================================================

begin;

do $$
begin
  if to_regclass('public.certificates') is not null then
    raise exception 'full_schema.sql is for an empty database only; use the numbered migrations instead';
  end if;
end $$;


-- ============================================================
-- 1. Tables, indexes, updated_at triggers
-- ============================================================
-- Shared trigger: keep updated_at current
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ------------------------------------------------------------
-- profiles: one row per Supabase Auth account (role, subscription and profile data).
-- Written by the server only (service role); created by a trigger on auth.users.
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null,
  full_name     text not null default '',
  username      varchar(50),
  gender        varchar(20) check (gender in ('male','female','other','prefer_not_to_say')),
  avatar_url    text,
  organization  varchar(100),
  phone         varchar(20),
  role          text not null default 'user' check (role in ('owner','manager','staff','user')),
  subscription  boolean not null default false,
  is_active     boolean not null default true,
  auth_provider text not null default 'email' check (auth_provider in ('email','google','github')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index if not exists uq_profiles_username on public.profiles (lower(username)) where username is not null;
create index if not exists idx_profiles_email on public.profiles (lower(email));

-- ------------------------------------------------------------
-- tenants and membership
-- ------------------------------------------------------------
create table if not exists public.tenants (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  slug          text,
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  status        text not null default 'active' check (status in ('active','archived')),
  tenant_type   text,
  description   text,
  logo_url      text,
  cover_url     text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_tenants_owner on public.tenants (owner_user_id);
create index if not exists idx_tenants_slug on public.tenants (slug);

create table if not exists public.tenant_members (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null default 'staff' check (role in ('owner','manager','staff')),
  status     text not null default 'active',
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);
create index if not exists idx_tenant_members_user on public.tenant_members (user_id);

create table if not exists public.tenant_invites (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null references public.tenants (id) on delete cascade,
  token              text not null unique,
  role               text not null default 'staff' check (role in ('manager','staff')),
  status             text not null default 'pending',
  invited_by_user_id uuid references auth.users (id) on delete set null,
  created_by_user_id uuid references auth.users (id) on delete set null,
  expires_at         timestamptz,
  created_at         timestamptz not null default now()
);
create index if not exists idx_tenant_invites_tenant on public.tenant_invites (tenant_id);

-- ------------------------------------------------------------
-- members: certificate recipients (contains personal data)
-- ------------------------------------------------------------
create table if not exists public.members (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid references public.tenants (id) on delete restrict,
  name          text not null,
  organization  text,
  phone         text,
  email         text,
  job           text,
  date_of_birth date,
  address       text,
  city          text,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists idx_members_email on public.members (lower(email));

-- ------------------------------------------------------------
-- templates (includes columns from migrations 002, 005, 006)
-- ------------------------------------------------------------
create table if not exists public.templates (
  id                         uuid primary key default gen_random_uuid(),
  tenant_id                  uuid references public.tenants (id) on delete restrict,
  name                       text not null,
  category                   text not null,
  orientation                text not null,
  image_path                 text,
  preview_image_path         text,
  thumbnail_path             text,
  preview_thumbnail_path     text,
  certificate_thumbnail_path text,
  score_thumbnail_path       text,
  certificate_image_url      text,
  score_image_url            text,
  is_dual_template           boolean not null default false,
  layout_config              jsonb check (layout_config is null or jsonb_typeof(layout_config) = 'object'),
  layout_config_updated_at   timestamptz,
  layout_config_updated_by   uuid references auth.users (id) on delete set null,
  is_layout_configured       boolean not null default false,
  status                     text not null default 'draft' check (status in ('ready','draft')),
  use_check_number           boolean not null default false,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now()
);
create index if not exists idx_templates_is_layout_configured on public.templates (is_layout_configured);

-- ------------------------------------------------------------
-- certificates (includes columns from migrations 001, 004)
-- ------------------------------------------------------------
create table if not exists public.certificates (
  id                        uuid primary key default gen_random_uuid(),
  tenant_id                 uuid references public.tenants (id) on delete restrict,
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
create index if not exists idx_certificates_public_id on public.certificates (public_id) where is_public;
create index if not exists idx_certificates_name on public.certificates (lower(name));
create index if not exists idx_certificates_check_number on public.certificates (check_number);
create index if not exists idx_certificates_template on public.certificates (template_id);
create index if not exists idx_certificates_member on public.certificates (member_id);
create index if not exists idx_certificates_created_at on public.certificates (created_at desc);

-- ------------------------------------------------------------
-- scores (migration 003; not used by the UI any more, kept for existing data)
-- ------------------------------------------------------------
create table if not exists public.scores (
  id              uuid primary key default gen_random_uuid(),
  score_no        text not null unique,
  name            text not null,
  description     text,
  issue_date      date not null,
  expired_date    date,
  category        text,
  template_id     uuid references public.templates (id),
  member_id       uuid references public.members (id),
  score_image_url text,
  text_layers     jsonb default '[]'::jsonb,
  score_data      jsonb default '{}'::jsonb,
  public_id       text unique,
  is_public       boolean default true,
  created_by      uuid references auth.users (id),
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['profiles','tenants','members','templates','certificates','scores'] loop
    execute format('create trigger trg_%1$s_updated_at before update on public.%1$s for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

create table if not exists public.certificate_counters (
  scope      text primary key,
  last_value integer not null default 0 check (last_value >= 0),
  updated_at timestamptz not null default now()
);

-- Render inputs of a certificate (re-render on edit). Separate table because certificates are
-- publicly readable and this data must only be visible to the owning tenant.
create table if not exists public.certificate_render_data (
  certificate_id uuid primary key references public.certificates(id) on delete cascade,
  tenant_id      uuid references public.tenants(id) on delete cascade,
  data           jsonb not null,
  updated_at     timestamptz not null default now()
);

create index if not exists certificate_render_data_tenant_idx
  on public.certificate_render_data (tenant_id);

create trigger certificate_render_data_set_updated_at
  before update on public.certificate_render_data
  for each row execute function public.set_updated_at();

-- Extra indexes (from migrations 003, 009, 011, 012)
create index if not exists idx_scores_member_id on public.scores (member_id);
create index if not exists idx_scores_template_id on public.scores (template_id);
create index if not exists idx_certificates_created_by on public.certificates (created_by);
create index if not exists idx_templates_layout_updated_by on public.templates (layout_config_updated_by);
create index if not exists idx_tenant_invites_created_by on public.tenant_invites (created_by_user_id);
create index if not exists idx_tenant_invites_invited_by on public.tenant_invites (invited_by_user_id);
create index if not exists idx_tenant_members_lookup on public.tenant_members (tenant_id, user_id, status);
create index if not exists idx_certificates_tenant on public.certificates (tenant_id);
create index if not exists idx_members_tenant on public.members (tenant_id);
create index if not exists idx_templates_tenant on public.templates (tenant_id);

-- /cek/<check_number> must identify exactly one certificate
create unique index if not exists uq_certificates_check_number
  on public.certificates (check_number) where check_number is not null;


-- ============================================================
-- 2. Functions and triggers
-- ============================================================
create or replace function public.is_tenant_member(
  p_tenant uuid,
  p_roles text[] default array['owner','manager','staff']
) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
           select 1 from tenants t
           where t.id = p_tenant and t.owner_user_id = (select auth.uid())
         )
      or exists (
           select 1 from tenant_members m
           where m.tenant_id = p_tenant
             and m.user_id = (select auth.uid())
             and m.status = 'active'
             and lower(m.role) = any (p_roles)
         );
$$;

create or replace function public.is_tenant_owner(p_tenant uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from tenants t where t.id = p_tenant and t.owner_user_id = (select auth.uid()));
$$;

-- Global dashboard role (owner/manager/staff), read from profiles by account id. Used only for
-- storage writes and tenant creation; it is NOT an authorization boundary for tenant data.
create or replace function public.is_dashboard_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active
      and p.role in ('owner','manager','staff')
  );
$$;

-- Only logged-in users need these helpers (no anon policy calls them). They return facts about the
-- caller only, so exposing them as RPC is harmless, but keep the surface minimal anyway.
revoke all on function public.is_tenant_member(uuid, text[]) from public, anon, authenticated;
revoke all on function public.is_tenant_owner(uuid) from public, anon, authenticated;
revoke all on function public.is_dashboard_user() from public, anon, authenticated;
grant execute on function public.is_tenant_member(uuid, text[]) to authenticated;
grant execute on function public.is_tenant_owner(uuid) to authenticated;
grant execute on function public.is_dashboard_user() to authenticated;

-- Profile for every new account. raw_user_meta_data comes from the client at signUp, so it is NEVER
-- used for the role; only the name (truncated) and an https avatar are taken. The trigger must not
-- make signUp fail: on error the account still exists and the API creates the profile on first use.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_avatar text := nullif(coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'), '');
  v_provider text := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
begin
  insert into public.profiles (id, email, full_name, avatar_url, auth_provider)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    left(coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), nullif(new.raw_user_meta_data ->> 'name', ''),
                  split_part(coalesce(new.email, ''), '@', 1)), 100),
    case when v_avatar ~ '^https://' and length(v_avatar) <= 2048 then v_avatar end,
    case when v_provider in ('google', 'github') then v_provider else 'email' end
  )
  on conflict (id) do nothing;
  return new;
exception when others then
  raise warning 'handle_new_user failed for %: %', new.id, sqlerrm;
  return new;
end $$;

create or replace function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = lower(coalesce(new.email, '')) where id = new.id;
  return new;
end $$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_user_email_change() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- The creator of a tenant becomes its owner member (the UI reads the tenant role from tenant_members)
create or replace function public.handle_new_tenant() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.tenant_members (tenant_id, user_id, role, status)
  values (new.id, new.owner_user_id, 'owner', 'active')
  on conflict (tenant_id, user_id) do nothing;
  return new;
end $$;

revoke all on function public.handle_new_tenant() from public, anon, authenticated;

create trigger on_tenant_created after insert on public.tenants
  for each row execute function public.handle_new_tenant();

-- Atomic certificate numbering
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


-- ============================================================
-- 3. Row Level Security
-- ============================================================
alter table public.profiles enable row level security;
alter table public.tenants enable row level security;
alter table public.tenant_members enable row level security;
alter table public.tenant_invites enable row level security;
alter table public.members enable row level security;
alter table public.templates enable row level security;
alter table public.certificates enable row level security;
alter table public.scores enable row level security;
alter table public.certificate_counters enable row level security;
alter table public.certificate_render_data enable row level security;
-- certificate_counters has no policy on purpose: only next_certificate_seq() touches it.

-- ------------------------------------------------------------
-- Table privileges for the Data API. Stated explicitly because newer Supabase projects no longer
-- grant them automatically (without them every request fails with 42501 "permission denied",
-- including registration). Grants say which roles may touch a table; RLS below says which rows.
-- ------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on
  public.profiles, public.tenants, public.tenant_members, public.tenant_invites,
  public.members, public.templates, public.certificates, public.scores,
  public.certificate_counters, public.certificate_render_data
  to service_role;

grant select, insert, update, delete on
  public.tenants, public.tenant_members, public.tenant_invites,
  public.members, public.templates, public.certificates, public.scores,
  public.certificate_render_data
  to authenticated;

-- profiles: read-only for logged-in users (their own row). role, subscription and is_active can
-- therefore only be changed by the server, with no protective trigger needed.
grant select on public.profiles to authenticated;

-- anon: public verification pages only (members columns are granted further below)
grant select on public.certificates, public.templates, public.scores to anon;

-- profiles
create policy profiles_self_read on public.profiles for select to authenticated
  using (id = (select auth.uid()));

-- tenants
create policy tenants_select on public.tenants for select to authenticated
  using (owner_user_id = (select auth.uid()) or public.is_tenant_member(id));
create policy tenants_insert on public.tenants for insert to authenticated
  with check (owner_user_id = (select auth.uid()) and public.is_dashboard_user());
create policy tenants_update on public.tenants for update to authenticated
  using (owner_user_id = (select auth.uid())) with check (owner_user_id = (select auth.uid()));
create policy tenants_delete on public.tenants for delete to authenticated
  using (owner_user_id = (select auth.uid()));

-- tenant_members
create policy tm_select on public.tenant_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_tenant_member(tenant_id));
create policy tm_insert on public.tenant_members for insert to authenticated
  with check (public.is_tenant_member(tenant_id, array['owner','manager'])
              and (role <> 'owner' or public.is_tenant_owner(tenant_id)));
create policy tm_update on public.tenant_members for update to authenticated
  using (public.is_tenant_member(tenant_id, array['owner','manager']))
  with check (public.is_tenant_member(tenant_id, array['owner','manager'])
              and (role <> 'owner' or public.is_tenant_owner(tenant_id)));
create policy tm_delete on public.tenant_members for delete to authenticated
  using (public.is_tenant_member(tenant_id, array['owner','manager']));

-- tenant_invites
create policy ti_all on public.tenant_invites for all to authenticated
  using (public.is_tenant_member(tenant_id, array['owner','manager']))
  with check (public.is_tenant_member(tenant_id, array['owner','manager']));

-- members
-- Logged-out visitors may read only the columns shown on public certificate pages.
revoke select on public.members from anon;
grant  select (id, name, organization) on public.members to anon;
create policy members_public_read on public.members for select to anon using (true);
create policy members_tenant_all on public.members for all to authenticated
  using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

-- templates
create policy templates_public_read on public.templates for select to anon, authenticated using (true);
create policy templates_insert on public.templates for insert to authenticated
  with check (public.is_tenant_member(tenant_id));
create policy templates_update on public.templates for update to authenticated
  using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
create policy templates_delete on public.templates for delete to authenticated
  using (public.is_tenant_member(tenant_id));

-- certificates
create policy cert_member_insert on public.certificates for insert to authenticated
  with check (public.is_tenant_member(tenant_id));
create policy cert_member_update on public.certificates for update to authenticated
  using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
create policy cert_member_delete on public.certificates for delete to authenticated
  using (public.is_tenant_member(tenant_id));
create policy cert_read_anon on public.certificates for select to anon using (is_public);
create policy cert_read_auth on public.certificates for select to authenticated
  using (is_public or public.is_tenant_member(tenant_id));

-- scores
create policy scores_read_anon on public.scores for select to anon using (is_public);
create policy scores_read_auth on public.scores for select to authenticated
  using (is_public or exists (select 1 from public.templates t where t.id = scores.template_id and public.is_tenant_member(t.tenant_id)));
create policy scores_insert on public.scores for insert to authenticated
  with check (exists (select 1 from public.templates t where t.id = scores.template_id and public.is_tenant_member(t.tenant_id)));
create policy scores_update on public.scores for update to authenticated
  using (exists (select 1 from public.templates t where t.id = scores.template_id and public.is_tenant_member(t.tenant_id)))
  with check (exists (select 1 from public.templates t where t.id = scores.template_id and public.is_tenant_member(t.tenant_id)));
create policy scores_delete on public.scores for delete to authenticated
  using (exists (select 1 from public.templates t where t.id = scores.template_id and public.is_tenant_member(t.tenant_id)));

-- certificate_render_data
create policy crd_select on public.certificate_render_data for select to authenticated
  using (public.is_tenant_member(tenant_id));
create policy crd_insert on public.certificate_render_data for insert to authenticated
  with check (public.is_tenant_member(tenant_id));
create policy crd_update on public.certificate_render_data for update to authenticated
  using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
create policy crd_delete on public.certificate_render_data for delete to authenticated
  using (public.is_tenant_member(tenant_id));


-- ============================================================
-- 4. Storage buckets and policies
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('templates',    'templates',    true, 15728640, array['image/png','image/jpeg','image/webp','application/pdf']),
  ('certificates', 'certificates', true, 15728640, array['image/png','image/jpeg','image/webp','application/pdf']),
  ('profile',      'profile',      true,  5242880, array['image/png','image/jpeg','image/webp']),
  ('tenants',      'tenants',      true,  5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists storage_templates_dashboard on storage.objects;
drop policy if exists storage_tenants_dashboard   on storage.objects;
drop policy if exists storage_profile_auth        on storage.objects;
drop policy if exists storage_certificates_delete on storage.objects;

-- select is needed for upsert uploads and remove(); it is limited to the same users who may write
create policy storage_templates_dashboard on storage.objects for all to authenticated
  using (bucket_id = 'templates' and public.is_dashboard_user())
  with check (bucket_id = 'templates' and public.is_dashboard_user());

create policy storage_tenants_dashboard on storage.objects for all to authenticated
  using (bucket_id = 'tenants' and public.is_dashboard_user())
  with check (bucket_id = 'tenants' and public.is_dashboard_user());

create policy storage_profile_auth on storage.objects for all to authenticated
  using (bucket_id = 'profile') with check (bucket_id = 'profile');

create policy storage_certificates_delete on storage.objects for delete to authenticated
  using (bucket_id = 'certificates' and public.is_dashboard_user());

commit;

-- ============================================================
-- ROLLBACK (destroys all data in these tables; only for a throwaway database)
-- ============================================================
-- begin;
-- drop policy if exists storage_templates_dashboard on storage.objects;
-- drop policy if exists storage_tenants_dashboard   on storage.objects;
-- drop policy if exists storage_profile_auth        on storage.objects;
-- drop policy if exists storage_certificates_delete on storage.objects;
-- drop table if exists public.certificate_render_data cascade;
-- drop table if exists public.certificate_counters cascade;
-- drop table if exists public.scores cascade;
-- drop table if exists public.certificates cascade;
-- drop table if exists public.templates cascade;
-- drop table if exists public.members cascade;
-- drop table if exists public.tenant_invites cascade;
-- drop table if exists public.tenant_members cascade;
-- drop table if exists public.tenants cascade;
-- drop table if exists public.profiles cascade;
-- drop trigger if exists on_auth_user_created on auth.users;
-- drop trigger if exists on_auth_user_email_changed on auth.users;
-- drop trigger if exists on_tenant_created on public.tenants;
-- drop function if exists public.handle_new_tenant();
-- drop function if exists public.handle_new_user();
-- drop function if exists public.handle_user_email_change();
-- drop function if exists public.next_certificate_seq(text);
-- drop function if exists public.is_dashboard_user();
-- drop function if exists public.is_tenant_owner(uuid);
-- drop function if exists public.is_tenant_member(uuid, text[]);
-- drop function if exists public.set_updated_at();
-- commit;
-- (Empty the storage buckets, then delete them from the dashboard.)
