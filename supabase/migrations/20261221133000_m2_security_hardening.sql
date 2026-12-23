-- M2 Security Hardening: closes privilege-escalation and cross-tenant write gaps found
-- during live policy pen-testing of M2.
--
-- Fixes:
-- 1. Prevents authenticated tenant owners from modifying `is_suspended`, `billing_currency`,
--    or `owner_user_id` via direct PostgREST UPDATE (stops self-unsuspend & currency arbitrage).
-- 2. Enforces true immutability on `public.audit_logs` via BEFORE UPDATE OR DELETE trigger.
-- 3. Adds `private.is_active_tenant_member(...)` checking `tenants.status = 'active'` and
--    `not tenants.is_suspended`, enforced on write policies for tenant_members, tenant_invites,
--    and tenant storage objects.
-- 4. Strictly locks `storage.objects` INSERT/UPDATE on `profile` and `tenants` buckets to
--    UUID-prefixed folders owned by the caller / active tenant (zero flat-path overwrites).

-- ------------------------------------------------------------
-- 1. Protect sensitive tenant columns from client UPDATE
-- ------------------------------------------------------------
create or replace function private.guard_tenant_protected_columns() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- service_role and internal SECURITY DEFINER jobs may update these columns.
  if coalesce(current_setting('request.jwt.claim.role', true), current_user) in ('service_role', 'postgres', 'supabase_admin') then
    return new;
  end if;

  if new.is_suspended is distinct from old.is_suspended then
    raise exception 'cannot modify tenant suspension status' using errcode = '42501';
  end if;
  if new.billing_currency is distinct from old.billing_currency then
    raise exception 'cannot modify tenant billing currency' using errcode = '42501';
  end if;
  if new.owner_user_id is distinct from old.owner_user_id then
    raise exception 'cannot transfer tenant ownership directly' using errcode = '42501';
  end if;

  return new;
end
$$;
revoke all on function private.guard_tenant_protected_columns() from public;

drop trigger if exists tenants_guard_protected_columns on public.tenants;
create trigger tenants_guard_protected_columns
  before update on public.tenants
  for each row execute function private.guard_tenant_protected_columns();

-- ------------------------------------------------------------
-- 2. Enforce append-only immutability on public.audit_logs
-- ------------------------------------------------------------
create or replace function private.guard_audit_logs_immutable() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'audit_logs is append-only and cannot be modified or deleted' using errcode = '42501';
end
$$;
revoke all on function private.guard_audit_logs_immutable() from public;

drop trigger if exists audit_logs_immutable on public.audit_logs;
create trigger audit_logs_immutable
  before update or delete on public.audit_logs
  for each row execute function private.guard_audit_logs_immutable();

-- ------------------------------------------------------------
-- 3. Active (non-suspended) tenant membership helper for writes
-- ------------------------------------------------------------
create or replace function private.is_active_tenant_member(
  p_tenant uuid,
  p_roles  text[] default array['owner', 'manager', 'staff']
) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tenants t
    where t.id = p_tenant
      and t.status = 'active'
      and not coalesce(t.is_suspended, false)
      and (
        t.owner_user_id = (select auth.uid())
        or exists (
          select 1
          from public.tenant_members m
          where m.tenant_id = p_tenant
            and m.user_id = (select auth.uid())
            and m.status = 'active'
            and m.role = any (p_roles)
        )
      )
  );
$$;
revoke all on function private.is_active_tenant_member(uuid, text[]) from public;
grant execute on function private.is_active_tenant_member(uuid, text[]) to authenticated;

-- Enforce non-suspended tenant on write policies for team & invites
drop policy if exists tenant_members_insert_manager on public.tenant_members;
create policy tenant_members_insert_manager on public.tenant_members
  for insert to authenticated
  with check (
    private.is_active_tenant_member(tenant_id, array['owner', 'manager'])
    and (role <> 'owner' or private.is_tenant_owner(tenant_id))
  );

drop policy if exists tenant_members_update_manager on public.tenant_members;
create policy tenant_members_update_manager on public.tenant_members
  for update to authenticated
  using (private.is_active_tenant_member(tenant_id, array['owner', 'manager']))
  with check (
    private.is_active_tenant_member(tenant_id, array['owner', 'manager'])
    and (role <> 'owner' or private.is_tenant_owner(tenant_id))
  );

drop policy if exists tenant_members_delete_manager on public.tenant_members;
create policy tenant_members_delete_manager on public.tenant_members
  for delete to authenticated
  using (private.is_active_tenant_member(tenant_id, array['owner', 'manager']));

drop policy if exists tenant_invites_all_manager on public.tenant_invites;
create policy tenant_invites_select_manager on public.tenant_invites
  for select to authenticated
  using (private.is_tenant_member(tenant_id, array['owner', 'manager']));

create policy tenant_invites_insert_manager on public.tenant_invites
  for insert to authenticated
  with check (private.is_active_tenant_member(tenant_id, array['owner', 'manager']));

create policy tenant_invites_update_manager on public.tenant_invites
  for update to authenticated
  using (private.is_active_tenant_member(tenant_id, array['owner', 'manager']))
  with check (private.is_active_tenant_member(tenant_id, array['owner', 'manager']));

create policy tenant_invites_delete_manager on public.tenant_invites
  for delete to authenticated
  using (private.is_active_tenant_member(tenant_id, array['owner', 'manager']));

-- ------------------------------------------------------------
-- 4. Lock down storage.objects writes (block cross-tenant/cross-user flat-path overwrites)
-- ------------------------------------------------------------
create or replace function private.can_write_profile_storage(p_name text) returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_owner uuid := private.try_uuid((storage.foldername(p_name))[1]);
begin
  return v_owner is not null and v_owner = (select auth.uid());
end
$$;

create or replace function private.can_write_tenant_storage(p_name text) returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := private.try_uuid((storage.foldername(p_name))[1]);
begin
  return v_tenant is not null and private.is_active_tenant_member(v_tenant);
end
$$;

create or replace function private.can_access_tenant_storage(p_name text) returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tenant uuid := private.try_uuid((storage.foldername(p_name))[1]);
begin
  if v_tenant is not null then
    return private.is_active_tenant_member(v_tenant);
  end if;
  return private.is_dashboard_user();
end
$$;

revoke all on function private.can_write_profile_storage(text) from public;
revoke all on function private.can_write_tenant_storage(text) from public;
grant execute on function private.can_write_profile_storage(text) to authenticated;
grant execute on function private.can_write_tenant_storage(text) to authenticated;

-- profile: SELECT/DELETE keep legacy access for own old flat avatars; INSERT/UPDATE require {auth.uid()}/...
drop policy if exists storage_profile_all_owner on storage.objects;
create policy storage_profile_select_owner on storage.objects
  for select to authenticated
  using (bucket_id = 'profile' and private.can_access_profile_storage(name));
create policy storage_profile_insert_owner on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile' and private.can_write_profile_storage(name));
create policy storage_profile_update_owner on storage.objects
  for update to authenticated
  using (bucket_id = 'profile' and private.can_write_profile_storage(name))
  with check (bucket_id = 'profile' and private.can_write_profile_storage(name));
create policy storage_profile_delete_owner on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile' and private.can_access_profile_storage(name));

-- tenants: SELECT/DELETE keep legacy compatibility; INSERT/UPDATE require {tenant_id}/... + active tenant
drop policy if exists storage_tenants_all_tenant_member on storage.objects;
create policy storage_tenants_select_tenant_member on storage.objects
  for select to authenticated
  using (bucket_id = 'tenants' and private.can_access_tenant_storage(name));
create policy storage_tenants_insert_tenant_member on storage.objects
  for insert to authenticated
  with check (bucket_id = 'tenants' and private.can_write_tenant_storage(name));
create policy storage_tenants_update_tenant_member on storage.objects
  for update to authenticated
  using (bucket_id = 'tenants' and private.can_write_tenant_storage(name))
  with check (bucket_id = 'tenants' and private.can_write_tenant_storage(name));
create policy storage_tenants_delete_tenant_member on storage.objects
  for delete to authenticated
  using (bucket_id = 'tenants' and private.can_access_tenant_storage(name));
