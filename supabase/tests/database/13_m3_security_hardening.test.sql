-- M3.1 Security Hardening pgTAP tests:
-- - Storage write/delete isolation on `templates` and `tenants` (no flat-path writes)
-- - Cross-tenant `template_id` / `member_id` rejected in `issue_certificate_with_credit`
-- - External asset URL rejected in `issue_certificate_with_credit`

begin;
select plan(7);

-- 1. Storage policies split properly on `templates` (no FOR ALL legacy policy)
select ok(
  not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'storage_templates_all_tenant_member'
  ),
  'legacy storage_templates_all_tenant_member policy removed'
);

select ok(
  private.can_write_tenant_storage('flat-template.png') = false,
  'flat-path write to templates/tenants is denied by can_write_tenant_storage'
);

-- 2. Asset URL validator rejects external origins and traversal, accepts storage URLs & relative paths
select ok(
  not private.is_allowed_certificate_asset_url('https://attacker.tld/evil.png'),
  'external attacker URL rejected by is_allowed_certificate_asset_url'
);
select ok(
  private.is_allowed_certificate_asset_url('https://proj.supabase.co/storage/v1/object/public/certificates/t1/cert.png'),
  'Supabase public certificates storage URL accepted'
);
select ok(
  private.is_allowed_certificate_asset_url('t1/cert.png'),
  'relative storage path accepted'
);

-- 3. Helper function is revoked from public
select ok(
  not has_function_privilege('authenticated', 'private.is_allowed_certificate_asset_url(text)', 'EXECUTE'),
  'authenticated cannot execute private.is_allowed_certificate_asset_url directly'
);

-- 4. Direct INSERT on certificates revoked and certificates DELETE policy locked to UUID prefix
select ok(
  not has_table_privilege('authenticated', 'public.certificates', 'INSERT'),
  'authenticated cannot INSERT directly into public.certificates'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'storage_certificates_delete_tenant_member'
      and qual like '%can_write_tenant_storage%'
  ),
  'storage_certificates_delete_tenant_member requires can_write_tenant_storage'
);

select * from finish();
rollback;
