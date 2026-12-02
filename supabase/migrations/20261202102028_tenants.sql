-- tenants (organizations), their members and invite links.
--
-- Tenant membership is THE authorization boundary for tenant data: every tenant-owned table checks
-- private.is_tenant_member(tenant_id) in its policies.

create table public.tenants (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  slug          text,
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  status        text not null default 'active' check (status in ('active', 'archived')),
  tenant_type   text,
  description   text,
  logo_url      text,
  cover_url     text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table public.tenants is 'Organization that owns templates, members and certificates.';
comment on column public.tenants.owner_user_id is 'Creator; always also an owner row in tenant_members.';

create index tenants_owner_user_id_idx on public.tenants (owner_user_id);
create index tenants_slug_idx on public.tenants (slug);

create trigger tenants_set_updated_at
  before update on public.tenants
  for each row execute function private.set_updated_at();

create table public.tenant_members (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null default 'staff' check (role in ('owner', 'manager', 'staff')),
  status     text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);
comment on table public.tenant_members is 'Who may work in a tenant, and with which tenant role.';

create index tenant_members_user_id_idx on public.tenant_members (user_id);

create table public.tenant_invites (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null references public.tenants (id) on delete cascade,
  token              text not null unique,
  role               text not null default 'staff' check (role in ('manager', 'staff')),
  status             text not null default 'pending' check (status in ('pending', 'active', 'revoked')),
  invited_by_user_id uuid references auth.users (id) on delete set null,
  created_by_user_id uuid references auth.users (id) on delete set null,
  expires_at         timestamptz,
  created_at         timestamptz not null default now()
);
comment on table public.tenant_invites is
  'Reusable invite links. Accepted through /api/tenants/invites/accept (service role); never grants owner.';

create index tenant_invites_tenant_id_idx on public.tenant_invites (tenant_id);
create index tenant_invites_invited_by_user_id_idx on public.tenant_invites (invited_by_user_id);
create index tenant_invites_created_by_user_id_idx on public.tenant_invites (created_by_user_id);

-- ------------------------------------------------------------
-- Helpers used by policies (SECURITY DEFINER so they can read tenant_members without recursing
-- into its own policies). They only answer questions about the caller.
-- ------------------------------------------------------------
create function private.is_tenant_member(
  p_tenant uuid,
  p_roles  text[] default array['owner', 'manager', 'staff']
) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1 from public.tenants t
           where t.id = p_tenant and t.owner_user_id = (select auth.uid())
         )
      or exists (
           select 1 from public.tenant_members m
           where m.tenant_id = p_tenant
             and m.user_id = (select auth.uid())
             and m.status = 'active'
             and m.role = any (p_roles)
         );
$$;
comment on function private.is_tenant_member(uuid, text[]) is
  'True when the caller owns the tenant or is an active member with one of p_roles.';

create function private.is_tenant_owner(p_tenant uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tenants t
    where t.id = p_tenant and t.owner_user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_tenant_member(uuid, text[]) from public;
revoke all on function private.is_tenant_owner(uuid) from public;
grant execute on function private.is_tenant_member(uuid, text[]) to authenticated;
grant execute on function private.is_tenant_owner(uuid) to authenticated;

-- The creator of a tenant becomes its owner member (the UI reads the tenant role from tenant_members).
create function private.handle_new_tenant() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.tenant_members (tenant_id, user_id, role, status)
  values (new.id, new.owner_user_id, 'owner', 'active')
  on conflict (tenant_id, user_id) do nothing;
  return new;
end
$$;
revoke all on function private.handle_new_tenant() from public;

create trigger on_tenant_created
  after insert on public.tenants
  for each row execute function private.handle_new_tenant();

-- ------------------------------------------------------------
-- Access (logged-in users only; nothing here is public)
-- ------------------------------------------------------------
alter table public.tenants enable row level security;
alter table public.tenant_members enable row level security;
alter table public.tenant_invites enable row level security;

revoke all on public.tenants, public.tenant_members, public.tenant_invites from anon, authenticated;
grant select, insert, update, delete
  on public.tenants, public.tenant_members, public.tenant_invites
  to authenticated, service_role;

-- tenants: creating one needs a dashboard role; only the owner changes or deletes it
create policy tenants_select_member on public.tenants
  for select to authenticated
  using (owner_user_id = (select auth.uid()) or private.is_tenant_member(id));
create policy tenants_insert_dashboard_user on public.tenants
  for insert to authenticated
  with check (owner_user_id = (select auth.uid()) and private.is_dashboard_user());
create policy tenants_update_owner on public.tenants
  for update to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));
create policy tenants_delete_owner on public.tenants
  for delete to authenticated
  using (owner_user_id = (select auth.uid()));

-- tenant_members: owners and managers manage members; only an owner may grant the owner role
create policy tenant_members_select_member on public.tenant_members
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_tenant_member(tenant_id));
create policy tenant_members_insert_manager on public.tenant_members
  for insert to authenticated
  with check (private.is_tenant_member(tenant_id, array['owner', 'manager'])
              and (role <> 'owner' or private.is_tenant_owner(tenant_id)));
create policy tenant_members_update_manager on public.tenant_members
  for update to authenticated
  using (private.is_tenant_member(tenant_id, array['owner', 'manager']))
  with check (private.is_tenant_member(tenant_id, array['owner', 'manager'])
              and (role <> 'owner' or private.is_tenant_owner(tenant_id)));
create policy tenant_members_delete_manager on public.tenant_members
  for delete to authenticated
  using (private.is_tenant_member(tenant_id, array['owner', 'manager']));

-- tenant_invites: owners and managers only
create policy tenant_invites_all_manager on public.tenant_invites
  for all to authenticated
  using (private.is_tenant_member(tenant_id, array['owner', 'manager']))
  with check (private.is_tenant_member(tenant_id, array['owner', 'manager']));
