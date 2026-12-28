-- M4: Atomic & idempotent top-up payment fulfillment RPCs (service_role only).
-- Reference: docs/SAAS_BLUEPRINT.md (§3, §5, §7).

-- ------------------------------------------------------------
-- 1. apply_topup_payment (idempotent fulfillment + invoice)
-- ------------------------------------------------------------
create or replace function public.apply_topup_payment(
  p_provider          text,
  p_provider_event_id text,
  p_order_no          text,
  p_payload           jsonb default '{}'::jsonb
) returns table (
  applied             boolean,
  order_id            uuid,
  invoice_no          text,
  balance_after_minor bigint,
  currency            text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_id    uuid;
  v_order       record;
  v_tenant      record;
  v_wallet      record;
  v_new_bal     bigint;
  v_invoice_no  text;
  v_existing_inv text;
begin
  if p_provider not in ('paypal', 'midtrans', 'manual_transfer') then
    raise exception 'INVALID_PROVIDER' using errcode = '22023';
  end if;
  if btrim(coalesce(p_provider_event_id, '')) = '' or btrim(coalesce(p_order_no, '')) = '' then
    raise exception 'INVALID_PAYMENT_EVENT' using errcode = '22023';
  end if;

  -- Idempotency gate: ignore duplicate webhook deliveries or repeated captures.
  insert into public.payment_events (provider, provider_event_id, payload, status)
  values (p_provider, btrim(p_provider_event_id), coalesce(p_payload, '{}'::jsonb), 'processed')
  on conflict (provider, provider_event_id) do nothing
  returning id into v_event_id;

  select * into v_order
  from public.topup_orders o
  where o.order_no = btrim(p_order_no)
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_order.provider <> p_provider then
    raise exception 'PROVIDER_MISMATCH' using errcode = '42501';
  end if;

  if v_event_id is null or v_order.status = 'paid' then
    select i.invoice_no into v_existing_inv
    from public.invoices i
    where i.topup_order_id = v_order.id
    limit 1;

    select w.balance_minor into v_new_bal
    from public.tenant_wallets w
    where w.tenant_id = v_order.tenant_id;

    return query select false, v_order.id, v_existing_inv, coalesce(v_new_bal, 0::bigint), v_order.currency;
    return;
  end if;

  insert into public.tenant_wallets (tenant_id, currency, balance_minor)
  values (v_order.tenant_id, v_order.currency, 0)
  on conflict (tenant_id) do nothing;

  select * into v_wallet
  from public.tenant_wallets w
  where w.tenant_id = v_order.tenant_id
  for update;

  v_new_bal := v_wallet.balance_minor + v_order.credit_amount_minor;

  update public.tenant_wallets
    set balance_minor = v_new_bal,
        currency_locked_at = coalesce(currency_locked_at, now())
  where tenant_id = v_order.tenant_id;

  update public.topup_orders
    set status = 'paid',
        paid_at = now()
  where id = v_order.id;

  insert into public.credit_ledger (
    tenant_id, entry_type, amount_minor, balance_after_minor, currency,
    discount_minor, promo_code_id, reference_type, reference_id,
    idempotency_key, actor_user_id, metadata
  )
  values (
    v_order.tenant_id, 'topup', v_order.credit_amount_minor, v_new_bal, v_order.currency,
    v_order.discount_minor, v_order.promo_code_id, 'topup_order', v_order.id::text,
    'topup:' || v_order.order_no, v_order.created_by,
    jsonb_build_object(
      'order_no', v_order.order_no,
      'provider', p_provider,
      'tax_minor', v_order.tax_minor,
      'total_minor', v_order.total_minor
    )
  )
  on conflict (idempotency_key) do nothing;

  select t.name, t.tax_id, t.billing_email, t.country_code
    into v_tenant
  from public.tenants t
  where t.id = v_order.tenant_id;

  v_invoice_no := 'INV-' || v_order.order_no;
  insert into public.invoices (
    tenant_id, topup_order_id, invoice_no, billing_snapshot, currency,
    subtotal_minor, discount_minor, tax_label, tax_minor, total_minor
  )
  values (
    v_order.tenant_id, v_order.id, v_invoice_no,
    jsonb_build_object(
      'tenant_name', v_tenant.name,
      'tax_id', v_tenant.tax_id,
      'billing_email', v_tenant.billing_email,
      'country_code', v_tenant.country_code,
      'provider', p_provider
    ),
    v_order.currency, v_order.subtotal_minor, v_order.discount_minor,
    v_order.tax_label, v_order.tax_minor, v_order.total_minor
  )
  on conflict (topup_order_id) do nothing;

  insert into public.audit_logs (
    tenant_id, actor_user_id, action, resource_type, resource_id, metadata
  )
  values (
    v_order.tenant_id, v_order.created_by, 'wallet.topup_paid', 'topup_order', v_order.id::text,
    jsonb_build_object(
      'order_no', v_order.order_no,
      'invoice_no', v_invoice_no,
      'provider', p_provider,
      'credit_amount_minor', v_order.credit_amount_minor,
      'total_minor', v_order.total_minor,
      'currency', v_order.currency
    )
  );

  return query select true, v_order.id, v_invoice_no, v_new_bal, v_order.currency;
end
$$;
comment on function public.apply_topup_payment(text, text, text, jsonb) is
  'RPC (service_role only): idempotently fulfills a paid top-up order, credits tenant wallet, writes immutable ledger + invoice + audit log.';
revoke all on function public.apply_topup_payment(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.apply_topup_payment(text, text, text, jsonb) to service_role;

-- ------------------------------------------------------------
-- 2. mark_topup_order_status (failed / expired / refunded)
-- ------------------------------------------------------------
create or replace function public.mark_topup_order_status(
  p_provider          text,
  p_provider_event_id text,
  p_order_no          text,
  p_status            text,
  p_payload           jsonb default '{}'::jsonb
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_id uuid;
  v_order    record;
  v_valid    boolean := false;
begin
  if p_status not in ('failed', 'expired', 'refunded') then
    raise exception 'INVALID_STATUS' using errcode = '22023';
  end if;
  if p_provider not in ('paypal', 'midtrans', 'manual_transfer') then
    raise exception 'INVALID_PROVIDER' using errcode = '22023';
  end if;

  insert into public.payment_events (provider, provider_event_id, payload, status)
  values (p_provider, btrim(p_provider_event_id), coalesce(p_payload, '{}'::jsonb), p_status)
  on conflict (provider, provider_event_id) do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return false;
  end if;

  select * into v_order
  from public.topup_orders o
  where o.order_no = btrim(p_order_no)
  for update;

  if not found or v_order.provider <> p_provider then
    return false;
  end if;

  if v_order.status = 'pending' and p_status in ('failed', 'expired') then
    v_valid := true;
  elsif v_order.status = 'paid' and p_status = 'refunded' then
    v_valid := true;
  end if;

  if not v_valid then
    return false;
  end if;

  update public.topup_orders
    set status = p_status
  where id = v_order.id;

  insert into public.audit_logs (
    tenant_id, actor_user_id, action, resource_type, resource_id, metadata
  )
  values (
    v_order.tenant_id, v_order.created_by, 'wallet.topup_' || p_status, 'topup_order', v_order.id::text,
    jsonb_build_object('order_no', v_order.order_no, 'provider', p_provider, 'previous_status', v_order.status)
  );

  return true;
end
$$;
comment on function public.mark_topup_order_status(text, text, text, text, jsonb) is
  'RPC (service_role only): idempotently transitions top-up order status (pending->failed/expired, paid->refunded).';
revoke all on function public.mark_topup_order_status(text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.mark_topup_order_status(text, text, text, text, jsonb) to service_role;
