-- Tenant certificate codes: auto-derived uppercase prefix, unique across tenants (even when RLS
-- hides the conflicting tenant), editable by owner with format & uniqueness constraints.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

select is(private.derive_tenant_code('PT Universal Big Data'), 'UBD', 'strips PT and takes initials');
select is(private.derive_tenant_code('SMK Negeri 1 Malang'), 'SN1M', 'keeps up to 4 initials including digits');
select is(private.derive_tenant_code('Akademi Digital'), 'AKDI', 'two words take 2+2 chars');
select is(private.derive_tenant_code('Dicoding'), 'DICO', 'single word takes first 4 chars');
select is(private.derive_tenant_code('***'), 'ORG', 'falls back to ORG when empty');

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000001a', 'ca@test.local'),
  ('b0000000-0000-4000-8000-00000000001b', 'cb@test.local');
update public.profiles set role = 'owner'
  where id in ('a0000000-0000-4000-8000-00000000001a', 'b0000000-0000-4000-8000-00000000001b');

insert into public.tenants (id, name, owner_user_id) values
  ('a1000000-0000-4000-8000-000000000010', 'PT Universal Big Data', 'a0000000-0000-4000-8000-00000000001a');
select is((select code from public.tenants where id = 'a1000000-0000-4000-8000-000000000010'),
  'UBD', 'code is derived from name on insert');

-- B cannot see A's tenant, yet must not receive the same code.
select set_config('request.jwt.claims', '{"sub":"b0000000-0000-4000-8000-00000000001b","role":"authenticated"}', true);
set local role authenticated;
insert into public.tenants (id, name, code, owner_user_id) values
  ('b1000000-0000-4000-8000-000000000010', 'Universitas Bina Dharma', 'UBD', 'b0000000-0000-4000-8000-00000000001b');
select is((select code from public.tenants where id = 'b1000000-0000-4000-8000-000000000010'),
  'UBD2', 'a taken code gets a numeric suffix even when the other tenant is invisible');
select lives_ok(
  $$update public.tenants set code = 'UBDH' where id = 'b1000000-0000-4000-8000-000000000010'$$,
  'owner can customize code to a valid unique value');
select throws_ok(
  $$update public.tenants set code = 'bad code' where id = 'b1000000-0000-4000-8000-000000000010'$$,
  '23514', null, 'update rejects invalid code format');
select throws_ok(
  $$update public.tenants set code = 'UBD' where id = 'b1000000-0000-4000-8000-000000000010'$$,
  '23505', null, 'update rejects duplicate code');
reset role;

select col_not_null('public', 'tenants', 'code', 'every tenant has a code');

select * from finish();
rollback;
