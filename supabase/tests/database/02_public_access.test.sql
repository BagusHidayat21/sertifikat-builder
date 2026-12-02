-- What a logged-out visitor (anon) can and cannot read.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values ('a0000000-0000-4000-8000-00000000000a', 'a@test.local');
insert into public.tenants (id, name, owner_user_id) values
  ('a1000000-0000-4000-8000-000000000000', 'Tenant', 'a0000000-0000-4000-8000-00000000000a');
insert into public.templates (id, tenant_id, name, category, orientation) values
  ('a4000000-0000-4000-8000-000000000000', 'a1000000-0000-4000-8000-000000000000', 'Template', 'Training', 'landscape');
-- M1 has a public certificate, M2 only a private one, M3 none
insert into public.members (id, tenant_id, name, email) values
  ('a2000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000000', 'M1', 'm1@test.local'),
  ('a2000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000000', 'M2', 'm2@test.local'),
  ('a2000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000000', 'M3', 'm3@test.local');
insert into public.certificates (tenant_id, template_id, member_id, certificate_no, public_id, is_public, name, issue_date) values
  ('a1000000-0000-4000-8000-000000000000', 'a4000000-0000-4000-8000-000000000000', 'a2000000-0000-4000-8000-000000000001',
   'PUB/1', 'pub-1', true, 'M1', '2026-01-01'),
  ('a1000000-0000-4000-8000-000000000000', 'a4000000-0000-4000-8000-000000000000', 'a2000000-0000-4000-8000-000000000002',
   'PRIV/2', 'priv-2', false, 'M2', '2026-01-01');

set local role anon;

select is((select array_agg(certificate_no) from public.certificates where tenant_id = 'a1000000-0000-4000-8000-000000000000'), array['PUB/1'],
  'anon sees public certificates only');
select is((select array_agg(name order by name) from public.members
            where id::text like 'a2000000-%'), array['M1'],
  'anon sees only members who have a public certificate');
select is(
  (select m.organization is null from public.certificates c
   join public.members m on m.id = c.member_id where c.certificate_no = 'PUB/1'),
  true, 'a public certificate can be joined to its member (id, name, organization)');
select throws_ok($$select email from public.members$$, '42501', null, 'anon cannot read member email');
select is((select name from public.templates where id = 'a4000000-0000-4000-8000-000000000000'), 'Template',
  'anon can read templates');
select throws_ok($$select * from public.profiles$$, '42501', null, 'anon cannot read profiles');
select throws_ok($$select * from public.tenants$$, '42501', null, 'anon cannot read tenants');
select throws_ok($$select * from public.certificate_render_data$$, '42501', null, 'anon cannot read render data');
select throws_ok(
  $$insert into public.certificates (tenant_id, certificate_no, public_id, name, issue_date)
    values ('a1000000-0000-4000-8000-000000000000', 'X', 'x', 'X', '2026-01-01')$$,
  '42501', null, 'anon cannot insert certificates');
select throws_ok($$select public.next_certificate_seq('x')$$, '42501', null, 'anon cannot issue certificate numbers');

reset role;
select * from finish();
rollback;
