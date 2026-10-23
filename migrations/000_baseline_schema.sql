-- ============================================================
-- MIGRATION 000: Baseline schema for a FRESH database
-- ============================================================
-- Reconstructed from the application code and migrations 001-008 (the original base tables were
-- created by hand in the Supabase dashboard and never exported). It represents the schema AFTER
-- migrations 001-008, so on a fresh database run:  000 -> 009 -> 010   (skip 001-008).
--
-- Do NOT run on production: the tables already exist (statements are idempotent, but verify first
-- with a `pg_dump --schema-only` diff, see docs/DATABASE.md).
--
-- Row Level Security is NOT enabled here; migration 009 enables it and creates every policy.
-- Run 000 and 009 back to back.
-- ============================================================

-- Shared trigger: keep updated_at current
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ------------------------------------------------------------
-- users: application profile row for every auth user (written by /api/users/upsert only)
-- ------------------------------------------------------------
create table if not exists public.users (
  id            uuid primary key,
  email         text not null unique,
  password      text not null default 'oauth_user_no_password', -- placeholder; credentials live in auth.users
  full_name     text,
  username      varchar(50) unique,
  gender        varchar(20) check (gender in ('male','female','other','prefer_not_to_say')),
  avatar_url    text,
  organization  varchar(100),
  phone         varchar(20),
  role          text not null default 'user',
  auth_provider text,
  provider_id   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ------------------------------------------------------------
-- email_whitelist: source of truth for global role, subscription and profile
-- ------------------------------------------------------------
create table if not exists public.email_whitelist (
  id                      uuid primary key default gen_random_uuid(),
  email                   varchar(255) not null unique,
  full_name               varchar(100) not null default '',
  username                varchar(50) unique,
  gender                  varchar(20) check (gender in ('male','female','other','prefer_not_to_say')),
  avatar_url              text,
  organization            varchar(100),
  phone                   varchar(20),
  role                    varchar(20) not null default 'user'
                          check (role in ('owner','manager','staff','user','admin','team','member','public')),
  subscription            boolean not null default false,
  auth_provider           varchar(20) default 'email' check (auth_provider in ('email','google','github')),
  provider_id             varchar(100),
  is_active               boolean not null default true,
  is_verified             boolean not null default false,
  verification_token      varchar(255),
  verification_expires_at timestamptz,
  password_hash           varchar(255),
  last_login_at           timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create index if not exists idx_email_whitelist_role on public.email_whitelist (role);
create index if not exists idx_email_whitelist_active on public.email_whitelist (is_active);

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
  foreach t in array array['users','email_whitelist','tenants','members','templates','certificates','scores'] loop
    execute format('drop trigger if exists trg_%1$s_updated_at on public.%1$s', t);
    execute format('create trigger trg_%1$s_updated_at before update on public.%1$s for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
