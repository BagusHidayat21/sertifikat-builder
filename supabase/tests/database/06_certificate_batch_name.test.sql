-- certificates.batch_name: nullable optional batch/group label, length 1..120 when set,
-- indexed per tenant, readable and writable by tenant members under existing RLS.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

select has_column('public', 'certificates', 'batch_name', 'certificates has batch_name column');
select has_index('public', 'certificates', 'certificates_batch_name_idx', 'certificates has batch_name index');

insert into auth.users (id, email) values
  ('a0000000-0000-4000-8000-00000000001a', 'owner-batch@test.local');
update public.profiles set role = 'owner', full_name = 'Owner Batch'
  where id = 'a0000000-0000-4000-8000-00000000001a';
insert into public.tenants (id, name, owner_user_id) values
  ('a1000000-0000-4000-8000-000000000011', 'Batch Org', 'a0000000-0000-4000-8000-00000000001a');

-- Valid batch_name and null batch_name both succeed.
insert into public.certificates (tenant_id, certificate_no, public_id, name, issue_date, batch_name) values
  ('a1000000-0000-4000-8000-000000000011', 'BATCH-001', 'pub-batch-1', 'Peserta Satu', '2026-12-08', 'Kunjungan SMKN 1 Malang'),
  ('a1000000-0000-4000-8000-000000000011', 'BATCH-002', 'pub-batch-2', 'Peserta Dua',  '2026-12-08', null);

select is(
  (select batch_name from public.certificates where certificate_no = 'BATCH-001'),
  'Kunjungan SMKN 1 Malang',
  'stores a valid batch_name'
);

-- Whitespace-only batch_name is rejected by check constraint.
select throws_ok(
  $$insert into public.certificates (tenant_id, certificate_no, public_id, name, issue_date, batch_name)
    values ('a1000000-0000-4000-8000-000000000011', 'BATCH-BAD1', 'pub-batch-bad1', 'Bad', '2026-12-08', '   ')$$,
  '23514',
  null,
  'rejects blank batch_name'
);

-- Over-long batch_name (> 120 chars) is rejected by check constraint.
select throws_ok(
  $$insert into public.certificates (tenant_id, certificate_no, public_id, name, issue_date, batch_name)
    values ('a1000000-0000-4000-8000-000000000011', 'BATCH-BAD2', 'pub-batch-bad2', 'Bad', '2026-12-08', repeat('a', 121))$$,
  '23514',
  null,
  'rejects batch_name longer than 120 characters'
);

-- Tenant member can rename batch_name via authenticated role.
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-4000-8000-00000000001a","role":"authenticated"}', true);
set local role authenticated;
update public.certificates set batch_name = 'Workshop Gameforsmart' where certificate_no = 'BATCH-002';
select is(
  (select batch_name from public.certificates where certificate_no = 'BATCH-002'),
  'Workshop Gameforsmart',
  'tenant member can update batch_name'
);
reset role;

select * from finish();
rollback;
