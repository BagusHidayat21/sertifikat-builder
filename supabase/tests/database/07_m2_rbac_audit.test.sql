-- M2: 2-Layer RBAC, immutable audit_logs, strict tenant/user storage isolation,
-- protected tenant columns, suspended-tenant write blocking, and list_my_certificates().
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- Test accounts
insert into auth.users (id, email, email_confirmed_at) values
  ('10000000-0000-4000-8000-000000000001', 'owner-a@test.local', now()),
  ('10000000-0000-4000-8000-000000000002', 'owner-b@test.local', now()),
  ('10000000-0000-4000-8000-000000000003', 'admin@certify.local', now()),
  ('10000000-0000-4000-8000-000000000004', 'recipient@test.local', now()),
  ('10000000-0000-4000-8000-000000000005', 'unconfirmed@test.local', null);

update public.profiles set role = 'owner' where id in (
  '10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000002'
);
update public.profiles set platform_role = 'admin_certify' where id = '10000000-0000-4000-8000-000000000003';

insert into public.tenants (id, name, slug, owner_user_id, is_suspended, billing_currency) values
  ('20000000-0000-4000-8000-00000000000a', 'Org A', 'org-a', '10000000-0000-4000-8000-000000000001', false, 'USD'),
  ('20000000-0000-4000-8000-00000000000b', 'Org B', 'org-b', '10000000-0000-4000-8000-000000000002', true, 'IDR');

insert into public.members (id, tenant_id, name, email) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'Rec', 'recipient@test.local'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a', 'Unconf', 'unconfirmed@test.local');

insert into public.certificates (id, tenant_id, member_id, certificate_no, public_id, name, issue_date) values
  ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-000000000001', 'CERT-REC-1', 'pub-rec-1', 'Rec', '2026-12-01'),
  ('40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-000000000002', 'CERT-UNC-1', 'pub-unc-1', 'Unconf', '2026-12-01');

insert into public.audit_logs (id, tenant_id, actor_user_id, actor_role, action, resource_type, resource_id) values
  ('50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', 'owner', 'tenant_invite.created', 'tenant_invite', 'inv-a'),
  ('50000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000002', 'owner', 'tenant_invite.created', 'tenant_invite', 'inv-b');

-- 1. audit_logs cannot be modified or deleted by trigger even from privileged context
select throws_ok(
  $$update public.audit_logs set action = 'tampered' where id = '50000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'audit_logs cannot be updated (immutable trigger)'
);

-- 2. audit_logs cannot be deleted
select throws_ok(
  $$delete from public.audit_logs where id = '50000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'audit_logs cannot be deleted (immutable trigger)'
);

-- As Org A owner
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

-- 3. authenticated cannot insert into audit_logs
select throws_ok(
  $$insert into public.audit_logs (action, resource_type) values ('fake', 'test')$$,
  '42501', null, 'authenticated cannot insert into audit_logs'
);

-- 4. Org A owner sees only Org A audit logs
select is(
  (select count(*)::int from public.audit_logs),
  1,
  'tenant owner sees only their own tenant audit logs'
);

-- 5. Tenant owner cannot tamper with billing_currency
select throws_ok(
  $$update public.tenants set billing_currency = 'IDR' where id = '20000000-0000-4000-8000-00000000000a'$$,
  '42501', null, 'tenant owner cannot change billing_currency'
);

-- 6. Org A owner can upload into Org A tenants folder
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('tenants', '20000000-0000-4000-8000-00000000000a/logos/logo.png')$$,
  'active tenant member can upload logo under own tenant folder'
);

-- 7. Org A owner CANNOT upload flat non-UUID path into tenants bucket
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('tenants', 'logos/evil.png')$$,
  '42501', null, 'flat non-UUID write into tenants bucket is blocked'
);

-- 8. Org A owner CANNOT upload into Org B template folder
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('templates', '20000000-0000-4000-8000-00000000000b/evil.png')$$,
  '42501', null, 'tenant member cannot upload to another tenant storage prefix'
);

-- 9. User A can upload to own profile folder
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('profile', '10000000-0000-4000-8000-000000000001/avatar.png')$$,
  'user can upload to own profile storage prefix'
);

-- 10. User A CANNOT upload flat non-UUID path into profile bucket
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('profile', 'avatar-evil.png')$$,
  '42501', null, 'flat non-UUID write into profile bucket is blocked'
);

-- 11. User A CANNOT upload to User B profile folder
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('profile', '10000000-0000-4000-8000-000000000002/evil.png')$$,
  '42501', null, 'user cannot upload to another user profile storage prefix'
);

-- As suspended Org B owner
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
set local role authenticated;

-- 12. Suspended tenant owner CANNOT self-unsuspend
select throws_ok(
  $$update public.tenants set is_suspended = false where id = '20000000-0000-4000-8000-00000000000b'$$,
  '42501', null, 'suspended tenant owner cannot self-unsuspend'
);

-- 13. Suspended tenant owner CANNOT create invites
select throws_ok(
  $$insert into public.tenant_invites (tenant_id, token, role) values ('20000000-0000-4000-8000-00000000000b', 'tok-susp', 'staff')$$,
  '42501', null, 'suspended tenant owner cannot create invites'
);

-- As platform admin
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;

-- 14. Platform admin sees all audit logs
select is(
  (select count(*)::int from public.audit_logs),
  2,
  'platform admin can read audit logs across all tenants'
);

-- As confirmed recipient
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;

-- 15. Confirmed recipient sees own certificate via list_my_certificates()
select is(
  (select array_agg(certificate_no) from public.list_my_certificates()),
  array['CERT-REC-1']::text[],
  'confirmed recipient sees their own certificate'
);

-- As unconfirmed recipient
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
set local role authenticated;

-- 16. Unconfirmed account gets zero certificates
select is(
  (select count(*)::int from public.list_my_certificates()),
  0,
  'unconfirmed account cannot claim certificates by email'
);

reset role;
select * from finish();
rollback;
