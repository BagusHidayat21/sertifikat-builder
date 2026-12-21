-- M2: 2-Layer RBAC, immutable audit_logs, tenant-aware storage isolation, and list_my_certificates().
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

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

insert into public.tenants (id, name, slug, owner_user_id) values
  ('20000000-0000-4000-8000-00000000000a', 'Org A', 'org-a', '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-00000000000b', 'Org B', 'org-b', '10000000-0000-4000-8000-000000000002');

insert into public.members (id, tenant_id, name, email) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', 'Rec', 'recipient@test.local'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a', 'Unconf', 'unconfirmed@test.local');

insert into public.certificates (id, tenant_id, member_id, certificate_no, public_id, name, issue_date) values
  ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-000000000001', 'CERT-REC-1', 'pub-rec-1', 'Rec', '2026-12-01'),
  ('40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-00000000000a', '30000000-0000-4000-8000-000000000002', 'CERT-UNC-1', 'pub-unc-1', 'Unconf', '2026-12-01');

insert into public.audit_logs (tenant_id, actor_user_id, actor_role, action, resource_type, resource_id) values
  ('20000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', 'owner', 'invite.emailed', 'tenant_invite', 'inv-a'),
  ('20000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000002', 'owner', 'invite.emailed', 'tenant_invite', 'inv-b');

-- 1. authenticated cannot write to audit_logs (immutable)
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$insert into public.audit_logs (action, resource_type) values ('fake', 'test')$$,
  '42501', null, 'authenticated cannot insert into audit_logs'
);

-- 2. Org A owner sees only Org A audit logs
select is(
  (select count(*)::int from public.audit_logs),
  1,
  'tenant owner sees only their own tenant audit logs'
);

-- 3. Org A owner can upload into Org A template folder
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('templates', '20000000-0000-4000-8000-00000000000a/tpl.png')$$,
  'tenant member can upload to own tenant storage prefix'
);

-- 4. Org A owner CANNOT upload into Org B template folder
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('templates', '20000000-0000-4000-8000-00000000000b/evil.png')$$,
  '42501', null, 'tenant member cannot upload to another tenant storage prefix'
);

-- 5. User A can upload to own profile folder
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('profile', '10000000-0000-4000-8000-000000000001/avatar.png')$$,
  'user can upload to own profile storage prefix'
);

-- 6. User A CANNOT upload to User B profile folder
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('profile', '10000000-0000-4000-8000-000000000002/evil.png')$$,
  '42501', null, 'user cannot upload to another user profile storage prefix'
);

-- 7. Platform admin sees all audit logs
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select count(*)::int from public.audit_logs),
  2,
  'platform admin can read audit logs across all tenants'
);

-- 8. Confirmed recipient sees own certificate via list_my_certificates()
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000004","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select array_agg(certificate_no) from public.list_my_certificates()),
  array['CERT-REC-1']::text[],
  'confirmed recipient sees their own certificate'
);

-- 9. Unconfirmed account gets zero certificates from list_my_certificates()
reset role;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000005","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select count(*)::int from public.list_my_certificates()),
  0,
  'unconfirmed account cannot claim certificates by email'
);

-- 10. Plain recipient cannot read audit_logs
select is(
  (select count(*)::int from public.audit_logs),
  0,
  'plain recipient cannot read audit_logs'
);

reset role;
select * from finish();
rollback;
