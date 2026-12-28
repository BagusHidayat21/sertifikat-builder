-- M3.1 Security Hardening: closes HIGH-1, MEDIUM-1, and MEDIUM-2 findings
-- from the M1–M3 full-stack security audit prior to M4 payment gateway work.
--
-- Fixes:
-- 1. Locks INSERT/UPDATE/DELETE on `templates` and DELETE on `tenants` storage buckets
--    to UUID-prefixed folders owned by an active tenant (`private.can_write_tenant_storage`),
--    closing cross-tenant flat-path overwrites/deletes opened by self-serve Free Tier orgs.
-- 2. Validates `template_id` and `member_id` tenant ownership inside `issue_certificate_with_credit`.
-- 3. Restricts asset URLs inserted by `issue_certificate_with_credit` to relative paths or
--    Supabase Storage public `/certificates/` URLs.

-- ------------------------------------------------------------
-- 1. Lock storage write/delete policies on `templates` and `tenants`
-- ------------------------------------------------------------
drop policy if exists storage_templates_all_tenant_member on storage.objects;
drop policy if exists storage_templates_select_tenant_member on storage.objects;
drop policy if exists storage_templates_insert_tenant_member on storage.objects;
drop policy if exists storage_templates_update_tenant_member on storage.objects;
drop policy if exists storage_templates_delete_tenant_member on storage.objects;

create policy storage_templates_select_tenant_member on storage.objects
  for select to authenticated
  using (bucket_id = 'templates' and private.can_access_tenant_storage(name));
create policy storage_templates_insert_tenant_member on storage.objects
  for insert to authenticated
  with check (bucket_id = 'templates' and private.can_write_tenant_storage(name));
create policy storage_templates_update_tenant_member on storage.objects
  for update to authenticated
  using (bucket_id = 'templates' and private.can_write_tenant_storage(name))
  with check (bucket_id = 'templates' and private.can_write_tenant_storage(name));
create policy storage_templates_delete_tenant_member on storage.objects
  for delete to authenticated
  using (bucket_id = 'templates' and private.can_write_tenant_storage(name));

drop policy if exists storage_tenants_delete_tenant_member on storage.objects;
create policy storage_tenants_delete_tenant_member on storage.objects
  for delete to authenticated
  using (bucket_id = 'tenants' and private.can_write_tenant_storage(name));

drop policy if exists storage_certificates_delete_tenant_member on storage.objects;
create policy storage_certificates_delete_tenant_member on storage.objects
  for delete to authenticated
  using (bucket_id = 'certificates' and private.can_write_tenant_storage(name));

drop policy if exists storage_profile_delete_owner on storage.objects;
create policy storage_profile_delete_owner on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile' and private.can_write_profile_storage(name));

-- ------------------------------------------------------------
-- 1b. Close direct INSERT billing bypass on public.certificates
-- ------------------------------------------------------------
drop policy if exists certificates_insert_tenant_member on public.certificates;
revoke insert on public.certificates from anon, authenticated;

-- ------------------------------------------------------------
-- 1c. Align gateway provider constraints to PayPal (replace Stripe)
-- ------------------------------------------------------------
alter table public.topup_orders drop constraint if exists topup_orders_provider_check;
alter table public.topup_orders
  add constraint topup_orders_provider_check
  check (provider in ('paypal', 'midtrans', 'manual_transfer'));

alter table public.payment_events drop constraint if exists payment_events_provider_check;
alter table public.payment_events
  add constraint payment_events_provider_check
  check (provider in ('paypal', 'midtrans', 'manual_transfer'));

-- ------------------------------------------------------------
-- 2. Asset URL validator helper for SECURITY DEFINER issuance RPC
-- ------------------------------------------------------------
create or replace function private.is_allowed_certificate_asset_url(p_url text) returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_val text := nullif(btrim(coalesce(p_url, '')), '');
begin
  if v_val is null then
    return true;
  end if;

  if v_val ~ '\.\.' or v_val like '//%' or v_val ~ '[\\]' then
    return false;
  end if;

  -- Relative storage path inside the certificates bucket.
  if v_val !~* '^[a-z][a-z0-9+.-]*:' then
    return true;
  end if;

  -- Absolute URL must point to a Supabase public certificates storage endpoint.
  if v_val ~* '^https://[^/?#]+/storage/v1/object/public/certificates/[^?#]+' then
    return true;
  end if;

  -- Allow local development Supabase HTTP URLs only for localhost / loopback.
  if v_val ~* '^http://(localhost|127\.0\.0\.1)(:[0-9]+)?/storage/v1/object/public/certificates/[^?#]+' then
    return true;
  end if;

  return false;
end
$$;
revoke all on function private.is_allowed_certificate_asset_url(text) from public;

-- ------------------------------------------------------------
-- 3. Hardened atomic certificate issuance RPC
-- ------------------------------------------------------------
create or replace function public.issue_certificate_with_credit(
  p_tenant_id       uuid,
  p_cert            jsonb,
  p_idempotency_key text,
  p_promo_code      text default null
) returns public.certificates
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid           uuid := (select auth.uid());
  v_tenant        record;
  v_wallet        record;
  v_price         record;
  v_existing_cert public.certificates%rowtype;
  v_existing_ref  text;
  v_cert          public.certificates%rowtype;
  v_ledger_id     uuid;
  v_new_balance   bigint;
  v_charge        bigint := 0;
  v_unit_price    bigint := 0;
  v_discount      bigint := 0;
  v_promo_id      uuid := null;
  v_idem          text := btrim(coalesce(p_idempotency_key, ''));
  v_template_id   uuid := private.try_uuid(p_cert->>'template_id');
  v_member_id     uuid := private.try_uuid(p_cert->>'member_id');
  v_img_url       text := nullif(btrim(coalesce(p_cert->>'certificate_image_url', '')), '');
  v_thumb_url     text := nullif(btrim(coalesce(p_cert->>'certificate_thumbnail_url', '')), '');
  v_score_url     text := nullif(btrim(coalesce(p_cert->>'score_image_url', '')), '');
  v_score_thumb   text := nullif(btrim(coalesce(p_cert->>'score_thumbnail_url', '')), '');
  v_pdf_url       text := nullif(btrim(coalesce(p_cert->>'pdf_url', '')), '');
begin
  if v_uid is null or not private.is_active_tenant_member(p_tenant_id) then
    raise exception 'not allowed to issue certificates for this tenant' using errcode = '42501';
  end if;
  if v_idem = '' or length(v_idem) > 160 then
    raise exception 'invalid idempotency key' using errcode = '22023';
  end if;

  -- Enforce tenant ownership on foreign keys (SECURITY DEFINER bypasses RLS).
  if v_template_id is not null and not exists (
    select 1 from public.templates t where t.id = v_template_id and t.tenant_id = p_tenant_id
  ) then
    raise exception 'template does not belong to tenant' using errcode = '42501';
  end if;

  if v_member_id is not null and not exists (
    select 1 from public.members m where m.id = v_member_id and m.tenant_id = p_tenant_id
  ) then
    raise exception 'member does not belong to tenant' using errcode = '42501';
  end if;

  -- Restrict asset URLs to relative paths or Supabase public certificates storage endpoints.
  if not private.is_allowed_certificate_asset_url(v_img_url)
     or not private.is_allowed_certificate_asset_url(v_thumb_url)
     or not private.is_allowed_certificate_asset_url(v_score_url)
     or not private.is_allowed_certificate_asset_url(v_score_thumb)
     or not private.is_allowed_certificate_asset_url(v_pdf_url) then
    raise exception 'invalid certificate asset url' using errcode = '22023';
  end if;

  -- Idempotency replay check: if already issued with this key, return the exact certificate without re-debiting.
  select cl.reference_id
    into v_existing_ref
  from public.credit_ledger cl
  where cl.idempotency_key = v_idem
    and cl.tenant_id = p_tenant_id
    and cl.entry_type = 'issue_debit'
  limit 1;

  if v_existing_ref is not null then
    select * into v_existing_cert
    from public.certificates c
    where c.id = private.try_uuid(v_existing_ref)
      and c.tenant_id = p_tenant_id;
    if found then
      return v_existing_cert;
    end if;
  end if;

  select t.id, t.billing_currency, t.billing_exempt
    into v_tenant
  from public.tenants t
  where t.id = p_tenant_id
    and t.status = 'active'
    and not coalesce(t.is_suspended, false);

  if not found then
    raise exception 'tenant is inactive or suspended' using errcode = '42501';
  end if;

  -- Ensure wallet exists and lock row FOR UPDATE to prevent concurrent double-spend.
  insert into public.tenant_wallets (tenant_id, currency, balance_minor)
  values (
    p_tenant_id,
    case when upper(coalesce(v_tenant.billing_currency, '')) in ('IDR', 'USD', 'EUR', 'SGD', 'GBP')
      then upper(v_tenant.billing_currency) else 'USD' end,
    0
  )
  on conflict (tenant_id) do nothing;

  select * into v_wallet
  from public.tenant_wallets w
  where w.tenant_id = p_tenant_id
  for update;

  if not v_tenant.billing_exempt then
    select * into v_price
    from private.resolve_issue_price(p_tenant_id, v_wallet.currency, p_promo_code, true);

    if p_promo_code is not null and btrim(p_promo_code) <> '' and not v_price.promo_valid then
      raise exception 'PROMO_INVALID:%', coalesce(v_price.promo_error, 'invalid') using errcode = 'P0001';
    end if;

    v_unit_price := v_price.unit_price_minor;
    v_discount := v_price.discount_minor;
    v_charge := v_price.final_price_minor;
    v_promo_id := v_price.promo_code_id;

    if v_wallet.balance_minor < v_charge then
      raise exception 'INSUFFICIENT_CREDITS' using errcode = 'P0001';
    end if;
  end if;

  v_new_balance := v_wallet.balance_minor - v_charge;

  update public.tenant_wallets
    set balance_minor = v_new_balance,
        currency_locked_at = coalesce(currency_locked_at, now())
  where tenant_id = p_tenant_id;

  if v_promo_id is not null then
    update public.promo_codes
      set redeemed_count = redeemed_count + 1
    where id = v_promo_id;
  end if;

  insert into public.certificates (
    tenant_id,
    template_id,
    member_id,
    certificate_no,
    check_number,
    xid,
    public_id,
    is_public,
    name,
    description,
    issue_date,
    expired_date,
    category,
    batch_name,
    certificate_image_url,
    certificate_thumbnail_url,
    score_image_url,
    score_thumbnail_url,
    pdf_url,
    text_layers,
    created_by,
    issue_price_minor,
    issue_currency
  )
  values (
    p_tenant_id,
    v_template_id,
    v_member_id,
    btrim(coalesce(p_cert->>'certificate_no', '')),
    nullif(btrim(coalesce(p_cert->>'check_number', '')), ''),
    nullif(btrim(coalesce(p_cert->>'xid', '')), ''),
    btrim(coalesce(p_cert->>'public_id', '')),
    coalesce((p_cert->>'is_public')::boolean, true),
    btrim(coalesce(p_cert->>'name', '')),
    nullif(btrim(coalesce(p_cert->>'description', '')), ''),
    (p_cert->>'issue_date')::date,
    nullif(btrim(coalesce(p_cert->>'expired_date', '')), '')::date,
    nullif(btrim(coalesce(p_cert->>'category', '')), ''),
    nullif(btrim(coalesce(p_cert->>'batch_name', '')), ''),
    v_img_url,
    v_thumb_url,
    v_score_url,
    v_score_thumb,
    v_pdf_url,
    coalesce(p_cert->'text_layers', '[]'::jsonb),
    v_uid,
    v_charge,
    v_wallet.currency
  )
  returning * into v_cert;

  insert into public.credit_ledger (
    tenant_id,
    entry_type,
    amount_minor,
    balance_after_minor,
    currency,
    unit_price_minor,
    discount_minor,
    promo_code_id,
    reference_type,
    reference_id,
    idempotency_key,
    actor_user_id,
    metadata
  )
  values (
    p_tenant_id,
    'issue_debit',
    -v_charge,
    v_new_balance,
    v_wallet.currency,
    v_unit_price,
    v_discount,
    v_promo_id,
    'certificate',
    v_cert.id::text,
    v_idem,
    v_uid,
    jsonb_build_object(
      'certificate_no', v_cert.certificate_no,
      'recipient_name', v_cert.name,
      'billing_exempt', v_tenant.billing_exempt
    )
  )
  returning id into v_ledger_id;

  update public.certificates
    set ledger_entry_id = v_ledger_id
  where id = v_cert.id
  returning * into v_cert;

  insert into public.audit_logs (
    tenant_id, actor_user_id, action, resource_type, resource_id, metadata
  )
  values (
    p_tenant_id,
    v_uid,
    'certificate.issued',
    'certificate',
    v_cert.id::text,
    jsonb_build_object(
      'certificate_no', v_cert.certificate_no,
      'charge_minor', v_charge,
      'currency', v_wallet.currency,
      'billing_exempt', v_tenant.billing_exempt
    )
  );

  return v_cert;
end
$$;
comment on function public.issue_certificate_with_credit(uuid, jsonb, text, text) is
  'RPC: atomically locks tenant wallet, verifies FK tenant ownership and asset URL origin, deducts credit, inserts certificate, writes immutable ledger + audit log.';
revoke all on function public.issue_certificate_with_credit(uuid, jsonb, text, text) from public;
grant execute on function public.issue_certificate_with_credit(uuid, jsonb, text, text) to authenticated;
