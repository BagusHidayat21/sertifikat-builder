-- Tenant isolation: logged-in users only reach their own tenants' data, and the global role
-- cannot be raised from the client.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- ------------------------------------------------------------
-- Setup (as postgres)
--   A: owner of tenant TA        B: owner of tenant TB
--   C: plain user, no tenant     D: manager in TA      E: no tenant yet
-- ------------------------------------------------------------
insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000000a', 'a@test.local'),
  ('b0000000-0000-4000-8000-00000000000b', 'b@test.local'),
  ('c0000000-0000-4000-8000-00000000000c', 'c@test.local'),
  ('d0000000-0000-4000-8000-00000000000d', 'd@test.local'),
  ('e0000000-0000-4000-8000-00000000000e', 'e@test.local');
update public.profiles set role = 'owner'
  where id in ('a0000000-0000-4000-8000-00000000000a', 'b0000000-0000-4000-8000-00000000000b');
update public.profiles set role = 'manager' where id = 'd0000000-0000-4000-8000-00000000000d';

insert into public.tenants (id, name, owner_user_id) values
  ('a1000000-0000-4000-8000-000000000000', 'Tenant A', 'a0000000-0000-4000-8000-00000000000a'),
  ('b1000000-0000-4000-8000-000000000000', 'Tenant B', 'b0000000-0000-4000-8000-00000000000b');
insert into public.tenant_members (tenant_id, user_id, role) values
  ('a1000000-0000-4000-8000-000000000000', 'd0000000-0000-4000-8000-00000000000d', 'manager');

insert into public.members (id, tenant_id, name, email) values
  ('a2000000-0000-4000-8000-000000000000', 'a1000000-0000-4000-8000-000000000000', 'Member A', 'ma@test.local'),
  ('b2000000-0000-4000-8000-000000000000', 'b1000000-0000-4000-8000-000000000000', 'Member B', 'mb@test.local');
insert into public.certificates (id, tenant_id, member_id, certificate_no, public_id, is_public, name, issue_date) values
  ('b3000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000000', 'b2000000-0000-4000-8000-000000000000',
   'B/PUBLIC', 'b-public', true, 'Member B', '2026-01-01'),
  ('b3000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000000', 'b2000000-0000-4000-8000-000000000000',
   'B/PRIVATE', 'b-private', false, 'Member B', '2026-01-01');
insert into public.certificate_render_data (certificate_id, tenant_id, data) values
  ('b3000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000000', '{"secret": true}');

-- ------------------------------------------------------------
-- As A (owner of TA)
-- ------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*) from public.profiles), 1::bigint, 'A sees only their own profile');
select throws_ok(
  $$update public.profiles set role = 'owner', subscription = true where id = (select auth.uid())$$,
  '42501', null, 'A cannot change their own role or subscription');
select is((select array_agg(name) from public.tenants), array['Tenant A'], 'A sees only tenant A');
select is((select count(*) from public.tenant_members), 2::bigint, 'A sees only the members of tenant A (A + D)');
select is((select array_agg(name) from public.members), array['Member A'], 'A sees only members of tenant A');
select lives_ok(
  $$insert into public.members (tenant_id, name) values ('a1000000-0000-4000-8000-000000000000', 'New A')$$,
  'A can add a member to tenant A');
select throws_ok(
  $$insert into public.members (tenant_id, name) values ('b1000000-0000-4000-8000-000000000000', 'Intruder')$$,
  '42501', null, 'A cannot add a member to tenant B');
-- Rows of other tenants are invisible, so the update silently matches nothing (checked at the end)
update public.members set name = 'hacked' where tenant_id = 'b1000000-0000-4000-8000-000000000000';
select is((select array_agg(certificate_no) from public.certificates
            where tenant_id = 'b1000000-0000-4000-8000-000000000000'), array['B/PUBLIC'],
  'A sees public certificates of other tenants, never their private ones');
select is((select count(*) from public.certificate_render_data), 0::bigint, 'A cannot read render data of tenant B');
select is(public.next_certificate_seq('pgtap-scope'), 1, 'next_certificate_seq starts at 1');
select is(public.next_certificate_seq('pgtap-scope'), 2, 'next_certificate_seq increments');
select throws_ok($$select * from public.certificate_counters$$, '42501', null, 'counters are not readable directly');

insert into public.tenants (id, name, owner_user_id)
  values ('a1000000-0000-4000-8000-0000000000ff', 'Tenant A2', 'a0000000-0000-4000-8000-00000000000a');
select is(
  (select role from public.tenant_members where tenant_id = 'a1000000-0000-4000-8000-0000000000ff'),
  'owner', 'creating a tenant makes the creator its owner member');
select throws_ok(
  $$insert into public.tenants (name, owner_user_id) values ('Fake B', 'b0000000-0000-4000-8000-00000000000b')$$,
  '42501', null, 'A cannot create a tenant owned by someone else');

-- ------------------------------------------------------------
-- As C (global role "user")
-- ------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$insert into public.tenants (name, owner_user_id) values ('Mine', 'c0000000-0000-4000-8000-00000000000c')$$,
  '42501', null, 'a plain user cannot create a tenant');
select throws_ok($$select public.next_certificate_seq('pgtap-scope')$$, '42501', null,
  'a plain user cannot issue certificate numbers');
select is((select count(*) from public.members), 0::bigint, 'a user without a tenant sees no members');

-- ------------------------------------------------------------
-- As D (manager in TA)
-- ------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$insert into public.tenant_members (tenant_id, user_id, role)
    values ('a1000000-0000-4000-8000-000000000000', 'e0000000-0000-4000-8000-00000000000e', 'owner')$$,
  '42501', null, 'a manager cannot grant the owner role');
select lives_ok(
  $$insert into public.tenant_members (tenant_id, user_id, role)
    values ('a1000000-0000-4000-8000-000000000000', 'e0000000-0000-4000-8000-00000000000e', 'staff')$$,
  'a manager can add staff');

reset role;
select is((select name from public.members where id = 'b2000000-0000-4000-8000-000000000000'), 'Member B',
  'the update by A did not touch members of tenant B');

select * from finish();
rollback;
