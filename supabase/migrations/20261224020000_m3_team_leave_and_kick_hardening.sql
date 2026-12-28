-- ============================================================================
-- Milestone M3 Addendum: Team Self-Leave, Role Hierarchy, & Kick Hardening
-- ============================================================================
-- 1. Allow any non-owner member (both `staff` and `manager`) to leave an
--    organization cleanly by deleting their own `tenant_members` row.
-- 2. Enforce role hierarchy on member updates and removals:
--    - `owner` may update/remove `manager` and `staff` (never `owner`).
--    - `manager` may update/remove `staff` or self-demote/self-leave
--      (cannot remove or demote another `manager` or the `owner`).
-- 3. Automatically record immutable `audit_logs` entries on member role changes,
--    self-leave (`tenant_member.left`), and removals (`tenant_member.removed`).
-- ============================================================================

drop policy if exists tenant_members_delete_manager on public.tenant_members;
drop policy if exists tenant_members_delete_self_or_manager on public.tenant_members;
create policy tenant_members_delete_self_or_manager on public.tenant_members
  for delete to authenticated
  using (
    (user_id = (select auth.uid()) and role <> 'owner')
    or (private.is_active_tenant_member(tenant_id, array['owner']) and role <> 'owner')
    or (private.is_active_tenant_member(tenant_id, array['manager']) and role = 'staff')
  );

drop policy if exists tenant_members_update_manager on public.tenant_members;
create policy tenant_members_update_manager on public.tenant_members
  for update to authenticated
  using (
    (private.is_active_tenant_member(tenant_id, array['owner']) and role <> 'owner')
    or (
      private.is_active_tenant_member(tenant_id, array['manager'])
      and (role = 'staff' or user_id = (select auth.uid()))
    )
  )
  with check (
    (
      private.is_active_tenant_member(tenant_id, array['owner'])
      and (role <> 'owner' or private.is_tenant_owner(tenant_id))
    )
    or (
      private.is_active_tenant_member(tenant_id, array['manager'])
      and role in ('manager', 'staff')
    )
  );

create or replace function private.audit_tenant_member_change() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor      uuid := (select auth.uid());
  v_actor_role text;
begin
  -- Skip system/cascade deletes where there is no authenticated caller.
  if v_actor is null then
    return coalesce(new, old);
  end if;

  if tg_op = 'DELETE' then
    if not exists (select 1 from public.tenants t where t.id = old.tenant_id) then
      return old;
    end if;

    if old.user_id = v_actor then
      v_actor_role := old.role;
    else
      select m.role into v_actor_role
      from public.tenant_members m
      where m.tenant_id = old.tenant_id and m.user_id = v_actor and m.status = 'active'
      limit 1;
      if v_actor_role is null and exists (
        select 1 from public.tenants t where t.id = old.tenant_id and t.owner_user_id = v_actor
      ) then
        v_actor_role := 'owner';
      end if;
    end if;

    insert into public.audit_logs (
      tenant_id, actor_user_id, actor_role, action, resource_type, resource_id, metadata
    ) values (
      old.tenant_id,
      v_actor,
      coalesce(v_actor_role, 'unknown'),
      case when old.user_id = v_actor then 'tenant_member.left' else 'tenant_member.removed' end,
      'tenant_member',
      old.user_id::text,
      jsonb_build_object('target_role', old.role, 'member_id', old.id)
    );
    return old;
  elsif tg_op = 'UPDATE' and old.role is distinct from new.role then
    select m.role into v_actor_role
    from public.tenant_members m
    where m.tenant_id = new.tenant_id and m.user_id = v_actor and m.status = 'active'
    limit 1;
    if v_actor_role is null and exists (
      select 1 from public.tenants t where t.id = new.tenant_id and t.owner_user_id = v_actor
    ) then
      v_actor_role := 'owner';
    end if;

    insert into public.audit_logs (
      tenant_id, actor_user_id, actor_role, action, resource_type, resource_id, metadata
    ) values (
      new.tenant_id,
      v_actor,
      coalesce(v_actor_role, 'unknown'),
      'tenant_member.role_changed',
      'tenant_member',
      new.user_id::text,
      jsonb_build_object('previous_role', old.role, 'next_role', new.role, 'member_id', new.id)
    );
    return new;
  end if;

  return coalesce(new, old);
end
$$;

revoke all on function private.audit_tenant_member_change() from public;

drop trigger if exists tenant_members_audit_change on public.tenant_members;
create trigger tenant_members_audit_change
  after update or delete on public.tenant_members
  for each row execute function private.audit_tenant_member_change();
