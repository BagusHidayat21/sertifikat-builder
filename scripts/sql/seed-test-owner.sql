-- ============================================================
-- Seed an owner account + tenant in a TEST Supabase project (SQL Editor)
-- ============================================================
-- Creates: an email-confirmed auth user, its users/email_whitelist rows (role owner, subscription on),
-- one tenant and the owner membership. Run it AFTER migrations 000, 009, 010.
-- Replace the four values in the "settings" CTE below. NEVER commit a real password.
-- ============================================================
do $$
declare
  uid  uuid := gen_random_uuid();
  tid  uuid := gen_random_uuid();
  mail text := 'CHANGE_ME@example.com';
  pass text := 'CHANGE_ME_STRONG_PASSWORD';
  full_name text := 'Nama Lengkap';
  tenant_name text := 'Nama Tenant';
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', mail,
    extensions.crypt(pass, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', full_name, 'email_verified', true), now(), now(),
    '', '', '', '', '', '', '', ''
  );

  insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid::text, uid,
          jsonb_build_object('sub', uid::text, 'email', mail, 'email_verified', true, 'phone_verified', false),
          'email', now(), now(), now());

  insert into public.users (id, email, full_name, role, auth_provider)
  values (uid, mail, full_name, 'owner', 'email');

  insert into public.email_whitelist (email, full_name, role, subscription, auth_provider, is_active, is_verified)
  values (mail, full_name, 'owner', true, 'email', true, true);

  insert into public.tenants (id, name, slug, owner_user_id, status, tenant_type)
  values (tid, tenant_name, trim(both '-' from regexp_replace(lower(tenant_name), '[^a-z0-9]+', '-', 'g')), uid, 'active', 'company');

  insert into public.tenant_members (tenant_id, user_id, role, status) values (tid, uid, 'owner', 'active');
end $$;
