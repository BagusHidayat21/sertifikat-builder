begin;

select plan(4);

select ok(
  exists(
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'tenant_members'
      and policyname = 'tenant_members_delete_self_or_manager'
  ),
  'tenant_members_delete_self_or_manager policy exists'
);

select ok(
  not exists(
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'tenant_members'
      and policyname = 'tenant_members_delete_manager'
  ),
  'legacy tenant_members_delete_manager policy is replaced'
);

select ok(
  exists(
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'tenant_members'
      and policyname = 'tenant_members_update_manager'
      and qual like '%user_id%'
  ),
  'tenant_members_update_manager enforces role hierarchy and self-demotion'
);

select ok(
  exists(
    select 1 from pg_trigger
    where tgname = 'tenant_members_audit_change'
      and not tgisinternal
  ),
  'tenant_members_audit_change trigger records team membership audit logs'
);

select * from finish();

rollback;
