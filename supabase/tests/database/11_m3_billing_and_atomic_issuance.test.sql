-- M3 pgTAP tests: Credit Wallet, Atomic Issuance RPC, Direct INSERT Revocation,
-- Promo Codes, Welcome Bonus Anti-Abuse, Billing Exempt, and Self-Serve Org Creation.

begin;
select plan(12);

-- 1. Core tables exist
select has_table('public', 'pricing_catalog', 'pricing_catalog table exists');
select has_table('public', 'promo_codes', 'promo_codes table exists');
select has_table('public', 'tenant_wallets', 'tenant_wallets table exists');
select has_table('public', 'credit_ledger', 'credit_ledger table exists');
select has_table('public', 'platform_settings', 'platform_settings table exists');

-- 2. Direct INSERT privilege on certificates is revoked from authenticated
select ok(
  not has_table_privilege('authenticated', 'public.certificates', 'INSERT'),
  'authenticated role cannot INSERT directly into public.certificates (billing bypass closed)'
);

-- 3. Seeded PPP pricing catalog contains IDR 2000 & USD 50
select is(
  (select unit_price_minor from public.pricing_catalog where action_code = 'issue_certificate' and currency = 'IDR' and is_active),
  2000::bigint,
  'IDR issue_certificate price is 2000 minor units'
);
select is(
  (select unit_price_minor from public.pricing_catalog where action_code = 'issue_certificate' and currency = 'USD' and is_active),
  50::bigint,
  'USD issue_certificate price is 50 minor units'
);

-- 4. RPCs exist with expected signatures
select has_function('public', 'check_issue_quote', array['uuid', 'integer', 'text'], 'check_issue_quote RPC exists');
select has_function('public', 'issue_certificate_with_credit', array['uuid', 'jsonb', 'text', 'text'], 'issue_certificate_with_credit RPC exists');
select has_function('public', 'grant_welcome_bonus', array['uuid'], 'grant_welcome_bonus RPC exists');
select has_function('public', 'create_organization', array['text', 'text', 'text'], 'create_organization RPC exists');

select * from finish();
rollback;
