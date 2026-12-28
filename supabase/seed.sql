-- Local development data. Loaded by `pnpm db:reset` (supabase db reset) on the LOCAL stack only;
-- `db push` never sends it to a hosted database.
--
-- Login: owner@certify.local / certify-local-dev   (local only, never use this anywhere else)
-- Public certificate for /cek and E2E:  DEV/0001/2026   (E2E_CERT_NO="DEV/0001/2026")

do $$
declare
  v_user     uuid := '00000000-0000-4000-8000-000000000001';
  v_tenant   uuid := '00000000-0000-4000-8000-000000000101';
  v_template uuid := '00000000-0000-4000-8000-000000000201';
  v_member   uuid := '00000000-0000-4000-8000-000000000301';
  v_email    text := 'owner@certify.local';
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated', v_email,
    extensions.crypt('certify-local-dev', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Local Owner","email_verified":true}'::jsonb, now(), now(),
    '', '', '', '', '', '', '', ''
  );

  insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_user::text, v_user,
          jsonb_build_object('sub', v_user::text, 'email', v_email, 'email_verified', true),
          'email', now(), now(), now());

  -- The profile row comes from the auth.users trigger; promoting it is a server-side privilege.
  update public.profiles
    set role = 'owner',
        subscription = true,
        platform_role = 'admin_certify'
  where id = v_user;

  -- The owner membership row comes from the tenants trigger.
  insert into public.tenants (id, name, slug, owner_user_id, tenant_type)
  values (v_tenant, 'Certify Local', 'certify-local', v_user, 'company');

  insert into public.templates (id, tenant_id, name, category, orientation, status, is_layout_configured)
  values (v_template, v_tenant, 'Sample Template', 'Training', 'landscape', 'ready', true);

  insert into public.members (id, tenant_id, name, organization, email)
  values (v_member, v_tenant, 'Budi Contoh', 'Certify Local', 'budi@certify.local');

  insert into public.certificates
    (tenant_id, template_id, member_id, certificate_no, xid, public_id, is_public, name, issue_date, category, created_by)
  values
    (v_tenant, v_template, v_member, 'DEV/0001/2026', 'd0local0000000000001', 'dev-public-0001', true,
     'Budi Contoh', '2026-01-15', 'Training', v_user),
    (v_tenant, v_template, v_member, 'DEV/0002/2026', 'd0local0000000000002', 'dev-private-0002', false,
     'Budi Contoh', '2026-01-15', 'Training', v_user);
end
$$;
