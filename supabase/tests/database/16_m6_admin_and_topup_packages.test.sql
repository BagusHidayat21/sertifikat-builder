-- M6 pgTAP tests: Dynamic top-up packages, platform admin RPCs, RBAC enforcement & audit logging.
begin;
select plan(12);

select has_table('public', 'topup_packages', 'topup_packages table exists');
select has_column('public', 'topup_orders', 'package_id', 'topup_orders has package_id');
select has_column('public', 'topup_orders', 'package_bonus_minor', 'topup_orders has package_bonus_minor');

select ok(
  (select count(*) from public.topup_packages where currency = 'IDR' and is_active) >= 4,
  'IDR topup_packages seeded with active packages'
);

select ok(
  not has_table_privilege('anon', 'public.topup_packages', 'SELECT'),
  'anon cannot read topup_packages directly'
);

select ok(
  not has_table_privilege('authenticated', 'public.topup_packages', 'INSERT'),
  'authenticated cannot INSERT topup_packages directly'
);

select ok(
  not has_table_privilege('authenticated', 'public.topup_packages', 'UPDATE'),
  'authenticated cannot UPDATE topup_packages directly'
);

select ok(
  not has_function_privilege('anon', 'public.admin_upsert_topup_package(uuid, text, text, text, bigint, bigint, bigint, integer, boolean, boolean)', 'execute'),
  'anon cannot execute admin_upsert_topup_package'
);

select ok(
  not has_function_privilege('anon', 'public.admin_platform_overview()', 'execute'),
  'anon cannot execute admin_platform_overview'
);

select ok(
  not has_function_privilege('anon', 'public.admin_update_tenant_flags(uuid, boolean, boolean, text)', 'execute'),
  'anon cannot execute admin_update_tenant_flags'
);

-- Attack test: a regular authenticated user without platform_role is rejected by admin RPCs
do $$
declare
  v_user uuid := gen_random_uuid();
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated',
    'nonadmin-m6@certivo.test', 'x', now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Regular User"}'::jsonb, now(), now(),
    '', '', '', '', '', '', '', ''
  );

  perform set_config('request.jwt.claim.sub', v_user::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
end
$$;

select throws_ok(
  $$ select public.admin_upsert_topup_package(null, 'IDR', 'Hack', null, 1000, 999999, 0, 0, false, true) $$,
  '42501',
  null,
  'non-admin authenticated user cannot upsert topup_packages'
);

select throws_ok(
  $$ select public.admin_platform_overview() $$,
  '42501',
  null,
  'non-admin authenticated user cannot call admin_platform_overview'
);

select * from finish();
rollback;
