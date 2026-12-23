-- Template slugs: unique per tenant, URL-safe, auto-assigned from name on insert.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000002a', 'ta@test.local'),
  ('b0000000-0000-4000-8000-00000000002b', 'tb@test.local');
update public.profiles set role = 'owner'
  where id in ('a0000000-0000-4000-8000-00000000002a', 'b0000000-0000-4000-8000-00000000002b');

insert into public.tenants (id, name, owner_user_id) values
  ('a2000000-0000-4000-8000-000000000000', 'Tenant A', 'a0000000-0000-4000-8000-00000000002a'),
  ('b2000000-0000-4000-8000-000000000000', 'Tenant B', 'b0000000-0000-4000-8000-00000000002b');

insert into public.templates (id, tenant_id, name, category, orientation) values
  ('a2000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000000', 'Sertifikat PKL', 'PKL', 'landscape'),
  ('a2000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000000', 'Sertifikat PKL', 'PKL', 'landscape'),
  ('b2000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000000', 'Sertifikat PKL', 'PKL', 'landscape');

select is(
  (select slug from public.templates where id = 'a2000000-0000-4000-8000-000000000001'),
  'sertifikat-pkl', 'first template gets plain slug');
select is(
  (select slug from public.templates where id = 'a2000000-0000-4000-8000-000000000002'),
  'sertifikat-pkl-2', 'duplicate name in same tenant gets numeric suffix');
select is(
  (select slug from public.templates where id = 'b2000000-0000-4000-8000-000000000001'),
  'sertifikat-pkl', 'same slug is allowed in a different tenant');
select throws_ok(
  $$update public.templates set slug = 'Bad Slug!' where id = 'a2000000-0000-4000-8000-000000000002'$$,
  '23514', null, 'update rejects invalid template slug');
select throws_ok(
  $$update public.templates set slug = 'sertifikat-pkl' where id = 'a2000000-0000-4000-8000-000000000002'$$,
  '23505', null, 'update rejects duplicate slug in same tenant');
select col_not_null('public', 'templates', 'slug', 'every template has a slug');

select * from finish();
rollback;
