-- M5 pgTAP tests: 10-year retention columns, notifications RLS, and renewal RPC security.
begin;
select plan(8);

select has_column('public', 'certificates', 'storage_expires_at', 'certificates has storage_expires_at');
select has_column('public', 'certificates', 'retention_status', 'certificates has retention_status');
select has_table('public', 'retention_renewals', 'retention_renewals table exists');
select has_table('public', 'notifications', 'notifications table exists');

select ok(
  not has_function_privilege('anon', 'public.process_certificate_retention_sweep()', 'execute'),
  'anon cannot execute process_certificate_retention_sweep'
);
select ok(
  not has_function_privilege('authenticated', 'public.process_certificate_retention_sweep()', 'execute'),
  'authenticated cannot execute process_certificate_retention_sweep'
);
select ok(
  has_function_privilege('service_role', 'public.process_certificate_retention_sweep()', 'execute'),
  'service_role can execute process_certificate_retention_sweep'
);
select ok(
  not has_function_privilege('anon', 'public.renew_certificate_retention(uuid, uuid[], text)', 'execute'),
  'anon cannot execute renew_certificate_retention'
);

select * from finish();
rollback;
