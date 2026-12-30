-- Tenant-scoped certificate_no uniqueness, mandatory unique check_number, and issuer_name backfill.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('c1000000-0000-4000-8000-00000000000a', 'owner-a@test.local'),
  ('c1000000-0000-4000-8000-00000000000b', 'owner-b@test.local');

insert into public.tenants (id, name, owner_user_id) values
  ('c2000000-0000-4000-8000-00000000000a', 'Universitas A', 'c1000000-0000-4000-8000-00000000000a'),
  ('c2000000-0000-4000-8000-00000000000b', 'LPK B', 'c1000000-0000-4000-8000-00000000000b');

-- 1. Two different tenants can issue the same human certificate_no.
insert into public.certificates (tenant_id, certificate_no, public_id, name, issue_date) values
  ('c2000000-0000-4000-8000-00000000000a', '001/SK/2026', 'pub-a-001', 'Peserta A', '2026-12-30'),
  ('c2000000-0000-4000-8000-00000000000b', '001/SK/2026', 'pub-b-001', 'Peserta B', '2026-12-30');

select is(
  (select count(*)::int from public.certificates where certificate_no = '001/SK/2026'),
  2,
  'two different tenants may share the same certificate_no'
);

-- 2. Duplicate certificate_no inside the same tenant is rejected.
select throws_ok(
  $$insert into public.certificates (tenant_id, certificate_no, public_id, name, issue_date)
    values ('c2000000-0000-4000-8000-00000000000a', '001/SK/2026', 'pub-a-002', 'Dup A', '2026-12-30')$$,
  '23505', null,
  'duplicate certificate_no inside the same tenant is rejected'
);

-- 3. check_number is auto-generated, non-null, and 10 chars when omitted.
select is(
  (select count(*)::int from public.certificates
   where certificate_no = '001/SK/2026' and check_number is not null and length(check_number) = 10),
  2,
  'check_number is auto-generated on insert when omitted'
);

-- 4. check_number is unique globally across tenants.
select is(
  (select count(distinct check_number)::int from public.certificates where certificate_no = '001/SK/2026'),
  2,
  'auto-generated check_number values are globally distinct across tenants'
);

select throws_ok(
  $$insert into public.certificates (tenant_id, certificate_no, check_number, public_id, name, issue_date)
    select 'c2000000-0000-4000-8000-00000000000b', '002/SK/2026', check_number, 'pub-b-002', 'Dup Check', '2026-12-30'
    from public.certificates where public_id = 'pub-a-001'$$,
  '23505', null,
  'duplicate check_number across tenants is rejected'
);

-- 5. issuer_name is auto-populated from tenants.name.
select is(
  (select array_agg(issuer_name order by public_id) from public.certificates where certificate_no = '001/SK/2026'),
  array['Universitas A', 'LPK B'],
  'issuer_name is auto-populated from tenants.name on insert'
);

select * from finish();
rollback;
