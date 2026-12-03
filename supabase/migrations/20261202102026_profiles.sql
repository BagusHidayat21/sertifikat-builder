-- profiles: one row per Supabase Auth account, holding the global role and profile data.
--
-- Security model:
-- - The row is created by a trigger on auth.users (never by the client).
-- - Logged-in users may only READ their own row. role, subscription and is_active are changed by
--   the server (service role) only; this is enforced by grants (no INSERT/UPDATE/DELETE for
--   authenticated), not by a trigger.
-- - The global role is NOT an authorization boundary for tenant data (anyone can become `owner`
--   through the demo subscription). Tenant data is guarded by tenant membership (see tenants).

create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null,
  full_name     text not null default '',
  username      varchar(50),
  gender        varchar(20) check (gender in ('male', 'female', 'other', 'prefer_not_to_say')),
  avatar_url    text,
  organization  varchar(100),
  phone         varchar(20),
  role          text not null default 'user' check (role in ('owner', 'manager', 'staff', 'user')),
  subscription  boolean not null default false,
  is_active     boolean not null default true,
  auth_provider text not null default 'email' check (auth_provider in ('email', 'google', 'github')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.profiles is
  'One row per auth.users account. Created by private.handle_new_user(); written by the server only.';
comment on column public.profiles.role is
  'Global dashboard role. Not a tenant permission: tenant access comes from tenant_members.';
comment on column public.profiles.subscription is 'Paid or demo subscription active.';
comment on column public.profiles.is_active is 'false = account disabled; the API answers 403.';
comment on column public.profiles.email is 'Lower-cased copy of auth.users.email, kept in sync by a trigger.';

create unique index profiles_username_key on public.profiles (lower(username)) where username is not null;
create index profiles_email_idx on public.profiles (lower(email));

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- ------------------------------------------------------------
-- Profile row for every new account
-- ------------------------------------------------------------
-- raw_user_meta_data comes from the client at signUp, so it is NEVER used for the role: only the
-- name (truncated) and an https avatar are taken. The trigger must not make signUp fail; on error the
-- account still exists and the API creates the profile on first use.
create function private.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_avatar   text := nullif(coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'), '');
  v_provider text := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
begin
  insert into public.profiles (id, email, full_name, avatar_url, auth_provider)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    left(coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''),
                  nullif(new.raw_user_meta_data ->> 'name', ''),
                  split_part(coalesce(new.email, ''), '@', 1)), 100),
    case when v_avatar ~ '^https://' and length(v_avatar) <= 2048 then v_avatar end,
    case when v_provider in ('google', 'github') then v_provider else 'email' end
  )
  on conflict (id) do nothing;
  return new;
exception when others then
  raise warning 'handle_new_user failed for %: %', new.id, sqlerrm;
  return new;
end
$$;

create function private.handle_user_email_change() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = lower(coalesce(new.email, '')) where id = new.id;
  return new;
end
$$;

revoke all on function private.handle_new_user() from public;
revoke all on function private.handle_user_email_change() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- ------------------------------------------------------------
-- Helper: is the caller a dashboard user (owner/manager/staff, active)?
-- Used for storage writes and tenant creation only. NOT a boundary for tenant data.
-- ------------------------------------------------------------
create function private.is_dashboard_user() returns boolean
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
      and p.role in ('owner', 'manager', 'staff')
  );
$$;
revoke all on function private.is_dashboard_user() from public;
grant execute on function private.is_dashboard_user() to authenticated;

-- ------------------------------------------------------------
-- Access
-- ------------------------------------------------------------
alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));
