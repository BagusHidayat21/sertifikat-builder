-- Forward migration: align legacy *_certify platform roles, RLS policies, and RPC checks to *_certivo.
-- Safe and idempotent: migrates any existing *_certify rows before replacing the CHECK constraint.

-- 1. Align public.profiles.platform_role values and CHECK constraint
alter table public.profiles
  drop constraint if exists profiles_platform_role_check;

update public.profiles
   set platform_role = replace(platform_role, '_certify', '_certivo')
 where platform_role in ('admin_certify', 'team_certify', 'billing_certify', 'support_certify');

alter table public.profiles
  add constraint profiles_platform_role_check
  check (platform_role in ('admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'));

-- 2. Align RLS policies referencing legacy *_certify role names
do $$
begin
  if to_regclass('public.audit_logs') is not null then
    drop policy if exists audit_logs_select_authorized on public.audit_logs;
    create policy audit_logs_select_authorized on public.audit_logs
      for select to authenticated
      using (
        (tenant_id is not null and private.is_tenant_member(tenant_id, array['owner', 'manager']))
        or private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
      );
  end if;

  if to_regclass('public.pricing_catalog') is not null then
    drop policy if exists pricing_catalog_select_active on public.pricing_catalog;
    create policy pricing_catalog_select_active on public.pricing_catalog
      for select to anon, authenticated
      using (is_active or private.is_platform_role(array['admin_certivo', 'billing_certivo']));
  end if;

  if to_regclass('public.promo_codes') is not null then
    drop policy if exists promo_codes_select_platform on public.promo_codes;
    create policy promo_codes_select_platform on public.promo_codes
      for select to authenticated
      using (private.is_platform_role(array['admin_certivo', 'billing_certivo']));
  end if;

  if to_regclass('public.tenant_wallets') is not null then
    drop policy if exists tenant_wallets_select_member on public.tenant_wallets;
    create policy tenant_wallets_select_member on public.tenant_wallets
      for select to authenticated
      using (
        private.is_tenant_member(tenant_id)
        or private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
      );
  end if;

  if to_regclass('public.credit_ledger') is not null then
    drop policy if exists credit_ledger_select_authorized on public.credit_ledger;
    create policy credit_ledger_select_authorized on public.credit_ledger
      for select to authenticated
      using (
        private.is_tenant_member(tenant_id)
        or private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
      );
  end if;

  if to_regclass('public.topup_orders') is not null then
    drop policy if exists topup_orders_select_authorized on public.topup_orders;
    create policy topup_orders_select_authorized on public.topup_orders
      for select to authenticated
      using (
        private.is_tenant_member(tenant_id, array['owner', 'manager'])
        or private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
      );
  end if;

  if to_regclass('public.invoices') is not null then
    drop policy if exists invoices_select_authorized on public.invoices;
    create policy invoices_select_authorized on public.invoices
      for select to authenticated
      using (
        private.is_tenant_member(tenant_id, array['owner', 'manager'])
        or private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
      );
  end if;

  if to_regclass('public.retention_renewals') is not null then
    drop policy if exists retention_renewals_select_authorized on public.retention_renewals;
    create policy retention_renewals_select_authorized on public.retention_renewals
      for select to authenticated
      using (
        private.is_tenant_member(tenant_id, array['owner', 'manager', 'staff'])
        or private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
      );
  end if;
end $$;

-- 3. Align RPC functions that still checked legacy *_certify role names
create or replace function public.admin_adjust_wallet(
  p_tenant_id    uuid,
  p_amount_minor bigint,
  p_reason       text,
  p_idempotency_key text default null
) returns table (
  ledger_id           uuid,
  balance_after_minor bigint,
  currency            text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role    text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_uid     uuid := (select auth.uid());
  v_wallet  record;
  v_new_bal bigint;
  v_id      uuid;
begin
  if v_role <> 'service_role' and not private.is_platform_role(array['admin_certivo', 'billing_certivo']) then
    raise exception 'not allowed to adjust tenant wallet' using errcode = '42501';
  end if;
  if p_amount_minor is null or p_amount_minor = 0 then
    raise exception 'adjustment amount must be non-zero' using errcode = '22023';
  end if;
  if p_reason is null or length(btrim(p_reason)) < 3 then
    raise exception 'adjustment reason is required' using errcode = '22023';
  end if;

  select * into v_wallet
  from public.tenant_wallets w
  where w.tenant_id = p_tenant_id
  for update;

  if not found then
    raise exception 'tenant wallet not found' using errcode = '22023';
  end if;

  v_new_bal := v_wallet.balance_minor + p_amount_minor;
  if v_new_bal < 0 then
    raise exception 'INSUFFICIENT_CREDITS' using errcode = 'P0001';
  end if;

  update public.tenant_wallets
    set balance_minor = v_new_bal,
        currency_locked_at = coalesce(currency_locked_at, now())
  where tenant_id = p_tenant_id;

  insert into public.credit_ledger (
    tenant_id, entry_type, amount_minor, balance_after_minor, currency,
    reference_type, reference_id, idempotency_key, actor_user_id, metadata
  )
  values (
    p_tenant_id, 'manual_adjustment', p_amount_minor, v_new_bal, v_wallet.currency,
    'admin_adjustment', coalesce(v_uid::text, 'service_role'), nullif(btrim(coalesce(p_idempotency_key, '')), ''),
    v_uid, jsonb_build_object('reason', btrim(p_reason))
  )
  returning id into v_id;

  insert into public.audit_logs (
    tenant_id, actor_user_id, action, resource_type, resource_id, metadata
  )
  values (
    p_tenant_id, v_uid, 'wallet.manual_adjusted', 'tenant_wallet', p_tenant_id::text,
    jsonb_build_object('amount_minor', p_amount_minor, 'balance_after_minor', v_new_bal, 'reason', btrim(p_reason))
  );

  return query select v_id, v_new_bal, v_wallet.currency;
end
$$;
revoke all on function public.admin_adjust_wallet(uuid, bigint, text, text) from public;
grant execute on function public.admin_adjust_wallet(uuid, bigint, text, text) to authenticated, service_role;

create or replace function public.create_organization(
  p_name     text,
  p_type     text,
  p_currency text default 'IDR'
) returns table (
  id   uuid,
  slug text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := (select auth.uid());
  v_name       text := btrim(coalesce(p_name, ''));
  v_type       text := btrim(coalesce(p_type, ''));
  v_currency   text := upper(btrim(coalesce(p_currency, 'IDR')));
  v_country    text;
  v_profile    record;
  v_confirmed  timestamptz;
  v_owned      integer;
  v_max_orgs   integer := 3;
  v_tenant     record;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if length(v_name) < 2 or length(v_name) > 100 then
    raise exception 'INVALID_NAME' using errcode = '22023';
  end if;
  if v_currency not in ('IDR', 'USD', 'EUR', 'SGD', 'GBP') then
    v_currency := 'USD';
  end if;

  select p.id, p.role, p.platform_role, p.is_active, p.welcome_bonus_claimed_at
    into v_profile
  from public.profiles p
  where p.id = v_uid
  for update;

  if not found or not v_profile.is_active then
    raise exception 'account is inactive' using errcode = '42501';
  end if;

  select u.email_confirmed_at into v_confirmed
  from auth.users u
  where u.id = v_uid;

  if v_confirmed is null and v_profile.role <> 'owner' then
    raise exception 'EMAIL_NOT_CONFIRMED' using errcode = 'P0001';
  end if;

  -- Enforce Free Tier cap (default 3 owned orgs) for regular users; global owners & admin_certivo are uncapped.
  if v_profile.role <> 'owner' and coalesce(v_profile.platform_role, '') <> 'admin_certivo' then
    select coalesce((ps.value)::integer, 3) into v_max_orgs
    from public.platform_settings ps
    where ps.key = 'max_free_orgs_per_user';

    select count(*)::integer into v_owned
    from public.tenants t
    where t.owner_user_id = v_uid;

    if v_owned >= v_max_orgs then
      raise exception 'ORG_LIMIT_REACHED' using errcode = 'P0001';
    end if;
  end if;

  v_country := case v_currency
    when 'IDR' then 'ID'
    when 'SGD' then 'SG'
    when 'GBP' then 'GB'
    else null
  end;

  insert into public.tenants (name, tenant_type, owner_user_id, billing_currency, country_code)
  values (v_name, v_type, v_uid, v_currency, v_country)
  returning tenants.id, tenants.slug into v_tenant;

  -- Auto-grant one-time welcome bonus (10 certificates) on the user's first organization when email is confirmed.
  if v_confirmed is not null and v_profile.welcome_bonus_claimed_at is null then
    perform public.grant_welcome_bonus(v_tenant.id);
  end if;

  return query select v_tenant.id, v_tenant.slug;
end
$$;
comment on function public.create_organization(text, text, text) is
  'RPC: creates a Free Tier organization for a confirmed user (capped at max_free_orgs_per_user) with wallet & optional 1x welcome bonus.';
revoke all on function public.create_organization(text, text, text) from public;
grant execute on function public.create_organization(text, text, text) to authenticated;
