-- Tests for audit Phase 3 scaling RPCs:
--   allocate_certificate_seq_batch, list_tenant_batch_counts, find_referenced_storage_paths.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values
  ('c0000000-0000-4000-8000-00000000001a', 'owner-rpc@test.local'),
  ('c0000000-0000-4000-8000-00000000001b', 'outsider-rpc@test.local');
update public.profiles set role = 'owner', full_name = 'Owner RPC'
  where id = 'c0000000-0000-4000-8000-00000000001a';
update public.profiles set role = 'user', full_name = 'Plain User RPC'
  where id = 'c0000000-0000-4000-8000-00000000001b';

insert into public.tenants (id, name, owner_user_id) values
  ('c1000000-0000-4000-8000-000000000011', 'RPC Org', 'c0000000-0000-4000-8000-00000000001a');

insert into public.templates (id, tenant_id, name, category, orientation, image_path) values
  ('c2000000-0000-4000-8000-000000000011', 'c1000000-0000-4000-8000-000000000011', 'T1', 'cat', 'landscape',
   'https://example.supabase.co/storage/v1/object/public/templates/shared/bg.png');

insert into public.certificates (tenant_id, certificate_no, public_id, name, issue_date, batch_name) values
  ('c1000000-0000-4000-8000-000000000011', 'RPC-001', 'pub-rpc-1', 'A', '2026-12-08', 'Batch Alpha'),
  ('c1000000-0000-4000-8000-000000000011', 'RPC-002', 'pub-rpc-2', 'B', '2026-12-08', 'Batch Alpha'),
  ('c1000000-0000-4000-8000-000000000011', 'RPC-003', 'pub-rpc-3', 'C', '2026-12-08', null);

-- 1. Dashboard user can allocate a contiguous batch of sequences
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-00000000001a","role":"authenticated"}', true);
set local role authenticated;
select results_eq(
  $$select first_seq, last_seq from public.allocate_certificate_seq_batch('rpc-test-scope', 5)$$,
  $$values (1, 5)$$,
  'first batch allocation reserves 1..5'
);
select results_eq(
  $$select first_seq, last_seq from public.allocate_certificate_seq_batch('rpc-test-scope', 3)$$,
  $$values (6, 8)$$,
  'second batch allocation reserves 6..8'
);
select throws_ok(
  $$select * from public.allocate_certificate_seq_batch('rpc-test-scope', 0)$$,
  '22023',
  null,
  'rejects batch count < 1'
);

-- 2. list_tenant_batch_counts returns grouped counts for member
select results_eq(
  $$select batch_name, cert_count from public.list_tenant_batch_counts('c1000000-0000-4000-8000-000000000011') order by batch_name nulls last$$,
  $$values ('Batch Alpha'::text, 2::bigint), (null::text, 1::bigint)$$,
  'returns grouped batch counts including ungrouped null'
);

-- 3. find_referenced_storage_paths matches exact path boundary and skips unused/substring paths
select results_eq(
  $$select p from public.find_referenced_storage_paths('templates', array['shared/bg.png', 'bg.png', 'unused.png', 'g.png']) as p order by p$$,
  $$values ('bg.png'::text), ('shared/bg.png'::text)$$,
  'matches referenced path boundaries without false substring match'
);

-- 4. Plain user cannot reserve numbers or inspect storage references
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-4000-8000-00000000001b","role":"authenticated"}', true);
select throws_ok(
  $$select * from public.allocate_certificate_seq_batch('rpc-test-scope', 1)$$,
  '42501',
  null,
  'plain user cannot allocate certificate sequence batch'
);
select throws_ok(
  $$select * from public.find_referenced_storage_paths('templates', array['shared/bg.png'])$$,
  '42501',
  null,
  'plain user cannot call find_referenced_storage_paths'
);
select results_eq(
  $$select count(*)::bigint from public.list_tenant_batch_counts('c1000000-0000-4000-8000-000000000011')$$,
  $$values (0::bigint)$$,
  'non-member sees zero rows from list_tenant_batch_counts (RLS)'
);
reset role;

select * from finish();
rollback;
