-- M3: Credit Wallet, PPP Pricing Catalog, Promo Codes, Welcome Bonus (anti-abuse),
-- Atomic Certificate Issuance RPC (closes direct INSERT billing bypass),
-- Self-Serve Free-Tier Organization Creation RPC, and House-Account `billing_exempt`.
--
-- Reference: docs/SAAS_BLUEPRINT.md (§2.1.B, §3, §4, §7, §8).

-- ------------------------------------------------------------
-- 1. Platform settings & Tenant billing_exempt protection
-- ------------------------------------------------------------
create table if not exists public.platform_settings (
  key        text primary key,
  value      jsonb not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
comment on table public.platform_settings is
  'Global SaaS platform configuration (welcome bonus size, default tax rates). Managed by admin_certivo / service_role.';

alter table public.platform_settings enable row level security;
revoke all on public.platform_settings from anon, authenticated;
grant select on public.platform_settings to authenticated;
grant select, insert, update, delete on public.platform_settings to service_role;

drop policy if exists platform_settings_select_authenticated on public.platform_settings;
create policy platform_settings_select_authenticated on public.platform_settings
  for select to authenticated
  using (true);

insert into public.platform_settings (key, value)
values
  ('welcome_bonus_certificates', '10'::jsonb),
  ('default_tax_id_bps', '1100'::jsonb),
  ('max_free_orgs_per_user', '3'::jsonb)
on conflict (key) do nothing;

alter table public.tenants
  add column if not exists billing_exempt boolean not null default false;
comment on column public.tenants.billing_exempt is
  'true = internal/house organization exempt from credit deductions (unlimited issuance; audit & ledger still recorded at 0 minor). Service-role / admin_certivo only.';

-- Extend protected tenant column guard to include billing_exempt.
create or replace function private.guard_tenant_protected_columns() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), current_user) in ('service_role', 'postgres', 'supabase_admin') then
    return new;
  end if;

  if new.is_suspended is distinct from old.is_suspended then
    raise exception 'cannot modify tenant suspension status' using errcode = '42501';
  end if;
  if new.billing_currency is distinct from old.billing_currency then
    raise exception 'cannot modify tenant billing currency' using errcode = '42501';
  end if;
  if new.billing_exempt is distinct from old.billing_exempt then
    raise exception 'cannot modify tenant billing exemption' using errcode = '42501';
  end if;
  if new.owner_user_id is distinct from old.owner_user_id then
    raise exception 'cannot transfer tenant ownership directly' using errcode = '42501';
  end if;

  return new;
end
$$;
revoke all on function private.guard_tenant_protected_columns() from public;

-- Allow active tenant members (including Free Tier self-serve org owners whose profiles.role = 'user')
-- to call dashboard helper RPCs (next_certificate_seq, allocate_certificate_seq_batch, etc.).
create or replace function private.is_dashboard_user() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active
      and (
        p.role in ('owner', 'manager', 'staff')
        or exists (
          select 1
          from public.tenant_members m
          join public.tenants t on t.id = m.tenant_id
          where m.user_id = p.id
            and m.status = 'active'
            and m.role in ('owner', 'manager', 'staff')
            and t.status = 'active'
            and not coalesce(t.is_suspended, false)
        )
      )
  );
$$;
revoke all on function private.is_dashboard_user() from public;
grant execute on function private.is_dashboard_user() to authenticated;

-- ------------------------------------------------------------
-- 2. Pricing Catalog (PPP-calibrated minor units)
-- ------------------------------------------------------------
create table if not exists public.pricing_catalog (
  id               uuid primary key default gen_random_uuid(),
  action_code      text not null check (action_code in ('issue_certificate', 'renew_retention_10y', 'esign_document')),
  currency         text not null check (currency in ('IDR', 'USD', 'EUR', 'SGD', 'GBP')),
  unit_price_minor bigint not null check (unit_price_minor >= 0),
  is_active        boolean not null default true,
  effective_from   timestamptz not null default now(),
  created_at       timestamptz not null default now()
);
comment on table public.pricing_catalog is
  'Tax-exclusive unit prices in integer minor units per action and currency (IDR = whole Rupiah; USD/EUR/SGD/GBP = cents).';

create unique index if not exists pricing_catalog_active_action_currency_key
  on public.pricing_catalog (action_code, currency)
  where is_active;

alter table public.pricing_catalog enable row level security;
revoke all on public.pricing_catalog from anon, authenticated;
grant select on public.pricing_catalog to anon, authenticated;
grant select, insert, update, delete on public.pricing_catalog to service_role;

drop policy if exists pricing_catalog_select_active on public.pricing_catalog;
create policy pricing_catalog_select_active on public.pricing_catalog
  for select to anon, authenticated
  using (is_active or private.is_platform_role(array['admin_certivo', 'billing_certivo']));

insert into public.pricing_catalog (action_code, currency, unit_price_minor, is_active)
values
  ('issue_certificate',   'IDR', 2000, true),
  ('renew_retention_10y', 'IDR', 2000, true),
  ('issue_certificate',   'USD', 50,   true),
  ('renew_retention_10y', 'USD', 50,   true),
  ('issue_certificate',   'EUR', 45,   true),
  ('renew_retention_10y', 'EUR', 45,   true),
  ('issue_certificate',   'SGD', 65,   true),
  ('renew_retention_10y', 'SGD', 65,   true),
  ('issue_certificate',   'GBP', 40,   true),
  ('renew_retention_10y', 'GBP', 40,   true)
on conflict do nothing;

-- ------------------------------------------------------------
-- 3. Promo Codes
-- ------------------------------------------------------------
create table if not exists public.promo_codes (
  id              uuid primary key default gen_random_uuid(),
  code            text not null,
  applies_to      text not null check (applies_to in ('topup', 'issue', 'renewal', 'all')),
  discount_type   text not null check (discount_type in ('percent', 'fixed_minor')),
  discount_value  bigint not null check (discount_value > 0),
  currency        text null check (currency is null or currency in ('IDR', 'USD', 'EUR', 'SGD', 'GBP')),
  max_redemptions integer null check (max_redemptions is null or max_redemptions > 0),
  redeemed_count  integer not null default 0 check (redeemed_count >= 0),
  valid_from      timestamptz not null default now(),
  valid_until     timestamptz null,
  tenant_id       uuid null references public.tenants (id) on delete cascade,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  constraint promo_codes_percent_range check (discount_type <> 'percent' or discount_value <= 100),
  constraint promo_codes_fixed_currency check (discount_type <> 'fixed_minor' or currency is not null)
);
comment on table public.promo_codes is
  'Global or tenant-scoped discount codes for top-up, issuance, or retention renewal.';

create unique index if not exists promo_codes_code_upper_key
  on public.promo_codes (upper(btrim(code)));

alter table public.promo_codes enable row level security;
revoke all on public.promo_codes from anon, authenticated;
grant select on public.promo_codes to authenticated;
grant select, insert, update, delete on public.promo_codes to service_role;

drop policy if exists promo_codes_select_platform on public.promo_codes;
create policy promo_codes_select_platform on public.promo_codes
  for select to authenticated
  using (private.is_platform_role(array['admin_certivo', 'billing_certivo']));

-- ------------------------------------------------------------
-- 4. Tenant Wallets & Immutable Credit Ledger
-- ------------------------------------------------------------
create table if not exists public.tenant_wallets (
  tenant_id                   uuid primary key references public.tenants (id) on delete cascade,
  currency                    text not null check (currency in ('IDR', 'USD', 'EUR', 'SGD', 'GBP')),
  balance_minor               bigint not null default 0 check (balance_minor >= 0),
  reserved_minor              bigint not null default 0 check (reserved_minor >= 0),
  low_balance_threshold_minor bigint null check (low_balance_threshold_minor is null or low_balance_threshold_minor >= 0),
  currency_locked_at          timestamptz null,
  updated_at                  timestamptz not null default now()
);
comment on table public.tenant_wallets is
  'Monetary wallet per tenant (minor units). Mutated exclusively by SECURITY DEFINER billing RPCs.';

create trigger tenant_wallets_set_updated_at
  before update on public.tenant_wallets
  for each row execute function private.set_updated_at();

alter table public.tenant_wallets enable row level security;
revoke all on public.tenant_wallets from anon, authenticated;
grant select on public.tenant_wallets to authenticated;
grant select, insert, update, delete on public.tenant_wallets to service_role;

drop policy if exists tenant_wallets_select_member on public.tenant_wallets;
create policy tenant_wallets_select_member on public.tenant_wallets
  for select to authenticated
  using (
    private.is_tenant_member(tenant_id)
    or private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
  );

create table if not exists public.credit_ledger (
  id                  uuid primary key default gen_random_uuid(),
  tenant_id           uuid not null references public.tenants (id) on delete restrict,
  entry_type          text not null check (entry_type in (
    'topup', 'welcome_bonus', 'issue_debit', 'renewal_debit',
    'esign_debit', 'refund', 'promo_bonus', 'manual_adjustment'
  )),
  amount_minor        bigint not null,
  balance_after_minor bigint not null check (balance_after_minor >= 0),
  currency            text not null check (currency in ('IDR', 'USD', 'EUR', 'SGD', 'GBP')),
  unit_price_minor    bigint null,
  discount_minor      bigint not null default 0 check (discount_minor >= 0),
  promo_code_id       uuid null references public.promo_codes (id) on delete set null,
  reference_type      text null,
  reference_id        text null,
  idempotency_key     text null unique,
  actor_user_id       uuid null references auth.users (id) on delete set null,
  metadata            jsonb not null default '{}'::jsonb,
  created_at          timestamptz not null default now()
);
comment on table public.credit_ledger is
  'Immutable append-only credit & debit ledger. No UPDATE/DELETE permitted.';

create index if not exists credit_ledger_tenant_created_idx
  on public.credit_ledger (tenant_id, created_at desc);
create index if not exists credit_ledger_reference_idx
  on public.credit_ledger (reference_type, reference_id)
  where reference_id is not null;

create or replace function private.guard_credit_ledger_immutable() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'credit_ledger is append-only and cannot be modified or deleted' using errcode = '42501';
end
$$;
revoke all on function private.guard_credit_ledger_immutable() from public;

drop trigger if exists credit_ledger_immutable on public.credit_ledger;
create trigger credit_ledger_immutable
  before update or delete on public.credit_ledger
  for each row execute function private.guard_credit_ledger_immutable();

alter table public.credit_ledger enable row level security;
revoke all on public.credit_ledger from anon, authenticated;
grant select on public.credit_ledger to authenticated;
grant select, insert on public.credit_ledger to service_role;

drop policy if exists credit_ledger_select_authorized on public.credit_ledger;
create policy credit_ledger_select_authorized on public.credit_ledger
  for select to authenticated
  using (
    private.is_tenant_member(tenant_id)
    or private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
  );

-- Auto-create wallet when a tenant is created.
create or replace function private.handle_new_tenant_wallet() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_currency text := case
    when upper(coalesce(new.billing_currency, '')) in ('IDR', 'USD', 'EUR', 'SGD', 'GBP')
      then upper(new.billing_currency)
    else 'USD'
  end;
begin
  insert into public.tenant_wallets (tenant_id, currency, balance_minor)
  values (new.id, v_currency, 0)
  on conflict (tenant_id) do nothing;
  return new;
end
$$;
revoke all on function private.handle_new_tenant_wallet() from public;

drop trigger if exists on_tenant_created_wallet on public.tenants;
create trigger on_tenant_created_wallet
  after insert on public.tenants
  for each row execute function private.handle_new_tenant_wallet();

-- ------------------------------------------------------------
-- 5. Top-up Orders, Invoices & Payment Events (M4-ready schema)
-- ------------------------------------------------------------
create table if not exists public.topup_orders (
  id                  uuid primary key default gen_random_uuid(),
  tenant_id           uuid not null references public.tenants (id) on delete restrict,
  order_no            text not null unique,
  currency            text not null check (currency in ('IDR', 'USD', 'EUR', 'SGD', 'GBP')),
  subtotal_minor      bigint not null check (subtotal_minor > 0),
  discount_minor      bigint not null default 0 check (discount_minor >= 0),
  tax_rate_bps        integer not null default 0 check (tax_rate_bps >= 0),
  tax_label           text null,
  tax_jurisdiction    text null,
  tax_minor           bigint not null default 0 check (tax_minor >= 0),
  total_minor         bigint not null check (total_minor >= 0),
  credit_amount_minor bigint not null check (credit_amount_minor > 0),
  promo_code_id       uuid null references public.promo_codes (id) on delete set null,
  provider            text not null check (provider in ('paypal', 'midtrans', 'manual_transfer')),
  provider_session_id text null,
  status              text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'expired', 'refunded')),
  paid_at             timestamptz null,
  created_by          uuid null references auth.users (id) on delete set null,
  created_at          timestamptz not null default now()
);

create index if not exists topup_orders_tenant_created_idx
  on public.topup_orders (tenant_id, created_at desc);

alter table public.topup_orders enable row level security;
revoke all on public.topup_orders from anon, authenticated;
grant select on public.topup_orders to authenticated;
grant select, insert, update, delete on public.topup_orders to service_role;

drop policy if exists topup_orders_select_authorized on public.topup_orders;
create policy topup_orders_select_authorized on public.topup_orders
  for select to authenticated
  using (
    private.is_tenant_member(tenant_id, array['owner', 'manager'])
    or private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
  );

create table if not exists public.invoices (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants (id) on delete restrict,
  topup_order_id   uuid not null unique references public.topup_orders (id) on delete restrict,
  invoice_no       text not null unique,
  billing_snapshot jsonb not null default '{}'::jsonb,
  currency         text not null check (currency in ('IDR', 'USD', 'EUR', 'SGD', 'GBP')),
  subtotal_minor   bigint not null,
  discount_minor   bigint not null default 0,
  tax_label        text null,
  tax_minor        bigint not null default 0,
  total_minor      bigint not null,
  pdf_storage_path text null,
  issued_at        timestamptz not null default now()
);

create index if not exists invoices_tenant_issued_idx
  on public.invoices (tenant_id, issued_at desc);

alter table public.invoices enable row level security;
revoke all on public.invoices from anon, authenticated;
grant select on public.invoices to authenticated;
grant select, insert, update, delete on public.invoices to service_role;

drop policy if exists invoices_select_authorized on public.invoices;
create policy invoices_select_authorized on public.invoices
  for select to authenticated
  using (
    private.is_tenant_member(tenant_id, array['owner', 'manager'])
    or private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
  );

create table if not exists public.payment_events (
  id                uuid primary key default gen_random_uuid(),
  provider          text not null check (provider in ('paypal', 'midtrans', 'manual_transfer')),
  provider_event_id text not null,
  payload           jsonb not null default '{}'::jsonb,
  processed_at      timestamptz not null default now(),
  status            text not null default 'processed',
  unique (provider, provider_event_id)
);

alter table public.payment_events enable row level security;
revoke all on public.payment_events from anon, authenticated;
grant select, insert, update, delete on public.payment_events to service_role;

-- ------------------------------------------------------------
-- 6. Certificates billing metadata + CLOSE DIRECT INSERT BYPASS
-- ------------------------------------------------------------
alter table public.certificates
  add column if not exists issue_price_minor bigint null,
  add column if not exists issue_currency text null,
  add column if not exists ledger_entry_id uuid null references public.credit_ledger (id) on delete set null;

-- Revoke direct INSERT on public.certificates from authenticated users:
-- all certificate issuance MUST flow through public.issue_certificate_with_credit(...).
drop policy if exists certificates_insert_tenant_member on public.certificates;
revoke insert on public.certificates from authenticated;

-- ------------------------------------------------------------
-- 7. Internal Pricing & Promo Resolution Helper
-- ------------------------------------------------------------
create or replace function private.resolve_issue_price(
  p_tenant_id  uuid,
  p_currency   text,
  p_promo_code text,
  p_lock_promo boolean default false
) returns table (
  unit_price_minor     bigint,
  discount_minor       bigint,
  final_price_minor    bigint,
  promo_code_id        uuid,
  promo_valid          boolean,
  promo_error          text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_unit      bigint;
  v_discount  bigint := 0;
  v_promo     record;
  v_code      text := upper(btrim(coalesce(p_promo_code, '')));
begin
  select pc.unit_price_minor
    into v_unit
  from public.pricing_catalog pc
  where pc.action_code = 'issue_certificate'
    and pc.currency = p_currency
    and pc.is_active
  limit 1;

  if v_unit is null then
    raise exception 'PRICING_NOT_CONFIGURED' using errcode = 'P0001';
  end if;

  if v_code = '' then
    return query select v_unit, 0::bigint, v_unit, null::uuid, false, null::text;
    return;
  end if;

  if p_lock_promo then
    select * into v_promo
    from public.promo_codes pr
    where upper(btrim(pr.code)) = v_code
    for update;
  else
    select * into v_promo
    from public.promo_codes pr
    where upper(btrim(pr.code)) = v_code;
  end if;

  if not found or not v_promo.is_active then
    return query select v_unit, 0::bigint, v_unit, null::uuid, false, 'invalid'::text;
    return;
  end if;
  if v_promo.applies_to not in ('issue', 'all') then
    return query select v_unit, 0::bigint, v_unit, null::uuid, false, 'not_applicable'::text;
    return;
  end if;
  if v_promo.tenant_id is not null and v_promo.tenant_id <> p_tenant_id then
    return query select v_unit, 0::bigint, v_unit, null::uuid, false, 'invalid'::text;
    return;
  end if;
  if v_promo.valid_from is not null and now() < v_promo.valid_from then
    return query select v_unit, 0::bigint, v_unit, null::uuid, false, 'expired'::text;
    return;
  end if;
  if v_promo.valid_until is not null and now() > v_promo.valid_until then
    return query select v_unit, 0::bigint, v_unit, null::uuid, false, 'expired'::text;
    return;
  end if;
  if v_promo.max_redemptions is not null and v_promo.redeemed_count >= v_promo.max_redemptions then
    return query select v_unit, 0::bigint, v_unit, null::uuid, false, 'exhausted'::text;
    return;
  end if;
  if v_promo.discount_type = 'fixed_minor' and v_promo.currency <> p_currency then
    return query select v_unit, 0::bigint, v_unit, null::uuid, false, 'currency_mismatch'::text;
    return;
  end if;

  if v_promo.discount_type = 'percent' then
    v_discount := floor((v_unit * v_promo.discount_value) / 100.0)::bigint;
  else
    v_discount := least(v_unit, v_promo.discount_value);
  end if;

  return query select v_unit, v_discount, greatest(0::bigint, v_unit - v_discount), v_promo.id, true, null::text;
end
$$;
revoke all on function private.resolve_issue_price(uuid, text, text, boolean) from public;

-- ------------------------------------------------------------
-- 8. Public Atomic Billing & Issuance RPCs
-- ------------------------------------------------------------

-- 8a. Pre-flight read-only quote for Issue Wizard & beforeIssue
create or replace function public.check_issue_quote(
  p_tenant_id  uuid,
  p_count      integer,
  p_promo_code text default null
) returns table (
  currency               text,
  billing_exempt         boolean,
  unit_price_minor       bigint,
  discount_per_unit      bigint,
  final_unit_price_minor bigint,
  total_cost_minor       bigint,
  balance_minor          bigint,
  sufficient             boolean,
  shortfall_minor        bigint,
  promo_valid            boolean,
  promo_error            text,
  can_claim_welcome      boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tenant   record;
  v_wallet   record;
  v_price    record;
  v_count    integer := greatest(1, coalesce(p_count, 1));
  v_total    bigint;
  v_eligible boolean := false;
begin
  if not private.is_active_tenant_member(p_tenant_id) then
    raise exception 'not allowed to check quote for this tenant' using errcode = '42501';
  end if;

  select t.id, t.billing_currency, t.billing_exempt, t.owner_user_id
    into v_tenant
  from public.tenants t
  where t.id = p_tenant_id;

  select w.currency, w.balance_minor
    into v_wallet
  from public.tenant_wallets w
  where w.tenant_id = p_tenant_id;

  if v_wallet.currency is null then
    v_wallet := row(coalesce(nullif(upper(v_tenant.billing_currency), ''), 'USD'), 0::bigint);
  end if;

  select exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.id = (select auth.uid())
      and p.welcome_bonus_claimed_at is null
      and u.email_confirmed_at is not null
      and not v_tenant.billing_exempt
      and private.is_tenant_owner(p_tenant_id)
  ) into v_eligible;

  if v_tenant.billing_exempt then
    return query select
      v_wallet.currency,
      true,
      0::bigint,
      0::bigint,
      0::bigint,
      0::bigint,
      v_wallet.balance_minor,
      true,
      0::bigint,
      false,
      null::text,
      false;
    return;
  end if;

  select * into v_price
  from private.resolve_issue_price(p_tenant_id, v_wallet.currency, p_promo_code, false);

  v_total := v_price.final_price_minor * v_count;

  return query select
    v_wallet.currency,
    false,
    v_price.unit_price_minor,
    v_price.discount_minor,
    v_price.final_price_minor,
    v_total,
    v_wallet.balance_minor,
    (v_wallet.balance_minor >= v_total),
    greatest(0::bigint, v_total - v_wallet.balance_minor),
    v_price.promo_valid,
    v_price.promo_error,
    v_eligible;
end
$$;
comment on function public.check_issue_quote(uuid, integer, text) is
  'RPC: pre-flight quote showing unit price, promo discount, total cost, balance, and welcome-bonus eligibility.';
revoke all on function public.check_issue_quote(uuid, integer, text) from public;
grant execute on function public.check_issue_quote(uuid, integer, text) to authenticated;

-- 8b. Atomic Certificate Issuance with Credit Deduction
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
begin
  if v_uid is null or not private.is_active_tenant_member(p_tenant_id) then
    raise exception 'not allowed to issue certificates for this tenant' using errcode = '42501';
  end if;
  if v_idem = '' or length(v_idem) > 160 then
    raise exception 'invalid idempotency key' using errcode = '22023';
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
    private.try_uuid(p_cert->>'template_id'),
    private.try_uuid(p_cert->>'member_id'),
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
    nullif(btrim(coalesce(p_cert->>'certificate_image_url', '')), ''),
    nullif(btrim(coalesce(p_cert->>'certificate_thumbnail_url', '')), ''),
    nullif(btrim(coalesce(p_cert->>'score_image_url', '')), ''),
    nullif(btrim(coalesce(p_cert->>'score_thumbnail_url', '')), ''),
    nullif(btrim(coalesce(p_cert->>'pdf_url', '')), ''),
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
  'RPC: atomically locks tenant wallet, deducts issue credit (or 0 if billing_exempt), inserts certificate, writes immutable ledger + audit log.';
revoke all on function public.issue_certificate_with_credit(uuid, jsonb, text, text) from public;
grant execute on function public.issue_certificate_with_credit(uuid, jsonb, text, text) to authenticated;

-- 8c. Welcome Bonus RPC (1x per account, confirmed email required)
create or replace function public.grant_welcome_bonus(
  p_tenant_id uuid
) returns table (
  credited_minor      bigint,
  balance_after_minor bigint,
  currency            text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := (select auth.uid());
  v_profile    record;
  v_confirmed  timestamptz;
  v_tenant     record;
  v_wallet     record;
  v_cert_qty   integer := 10;
  v_unit_price bigint;
  v_bonus      bigint;
  v_new_bal    bigint;
begin
  if v_uid is null or not private.is_tenant_owner(p_tenant_id) then
    raise exception 'only the organization owner may claim the welcome bonus' using errcode = '42501';
  end if;

  -- Lock profile row so two concurrent calls cannot double-claim across organizations.
  select p.id, p.welcome_bonus_claimed_at
    into v_profile
  from public.profiles p
  where p.id = v_uid
  for update;

  if not found then
    raise exception 'profile not found' using errcode = '42501';
  end if;
  if v_profile.welcome_bonus_claimed_at is not null then
    raise exception 'WELCOME_BONUS_ALREADY_CLAIMED' using errcode = 'P0001';
  end if;

  select u.email_confirmed_at into v_confirmed
  from auth.users u
  where u.id = v_uid;

  if v_confirmed is null then
    raise exception 'EMAIL_NOT_CONFIRMED' using errcode = 'P0001';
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
  if v_tenant.billing_exempt then
    raise exception 'TENANT_BILLING_EXEMPT' using errcode = 'P0001';
  end if;

  select coalesce((ps.value)::integer, 10)
    into v_cert_qty
  from public.platform_settings ps
  where ps.key = 'welcome_bonus_certificates';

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

  select pc.unit_price_minor into v_unit_price
  from public.pricing_catalog pc
  where pc.action_code = 'issue_certificate'
    and pc.currency = v_wallet.currency
    and pc.is_active
  limit 1;

  v_bonus := coalesce(v_unit_price, 0) * greatest(1, v_cert_qty);
  v_new_bal := v_wallet.balance_minor + v_bonus;

  update public.tenant_wallets
    set balance_minor = v_new_bal,
        currency_locked_at = coalesce(currency_locked_at, now())
  where tenant_id = p_tenant_id;

  update public.profiles
    set welcome_bonus_claimed_at = now()
  where id = v_uid;

  insert into public.credit_ledger (
    tenant_id, entry_type, amount_minor, balance_after_minor, currency,
    unit_price_minor, reference_type, reference_id, idempotency_key, actor_user_id, metadata
  )
  values (
    p_tenant_id, 'welcome_bonus', v_bonus, v_new_bal, v_wallet.currency,
    v_unit_price, 'profile', v_uid::text, 'welcome_bonus:' || v_uid::text, v_uid,
    jsonb_build_object('certificates_granted', v_cert_qty)
  );

  insert into public.audit_logs (
    tenant_id, actor_user_id, actor_role, action, resource_type, resource_id, metadata
  )
  values (
    p_tenant_id, v_uid, 'owner', 'wallet.welcome_bonus_claimed', 'tenant_wallet', p_tenant_id::text,
    jsonb_build_object('credited_minor', v_bonus, 'currency', v_wallet.currency, 'certificates', v_cert_qty)
  );

  return query select v_bonus, v_new_bal, v_wallet.currency;
end
$$;
comment on function public.grant_welcome_bonus(uuid) is
  'RPC: grants one-time onboarding credit (10 certificates) to an organization owned by a confirmed user.';
revoke all on function public.grant_welcome_bonus(uuid) from public;
grant execute on function public.grant_welcome_bonus(uuid) to authenticated;

-- 8d. Auto-Refund RPC (service_role only, idempotent)
create or replace function public.refund_ledger_entry(
  p_original_ledger_id uuid,
  p_reason             text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_orig      record;
  v_wallet    record;
  v_refund    bigint;
  v_new_bal   bigint;
  v_idem      text := 'refund:' || p_original_ledger_id::text;
  v_existing  uuid;
  v_new_id    uuid;
begin
  select id into v_existing from public.credit_ledger where idempotency_key = v_idem;
  if found then
    return v_existing;
  end if;

  select * into v_orig from public.credit_ledger where id = p_original_ledger_id;
  if not found or v_orig.amount_minor >= 0 then
    raise exception 'original debit ledger entry not found' using errcode = '22023';
  end if;

  v_refund := abs(v_orig.amount_minor);

  select * into v_wallet
  from public.tenant_wallets w
  where w.tenant_id = v_orig.tenant_id
  for update;

  v_new_bal := v_wallet.balance_minor + v_refund;
  update public.tenant_wallets set balance_minor = v_new_bal where tenant_id = v_orig.tenant_id;

  insert into public.credit_ledger (
    tenant_id, entry_type, amount_minor, balance_after_minor, currency,
    reference_type, reference_id, idempotency_key, metadata
  )
  values (
    v_orig.tenant_id, 'refund', v_refund, v_new_bal, v_orig.currency,
    'credit_ledger', p_original_ledger_id::text, v_idem,
    jsonb_build_object('reason', coalesce(nullif(btrim(p_reason), ''), 'system_refund'))
  )
  returning id into v_new_id;

  insert into public.audit_logs (
    tenant_id, action, resource_type, resource_id, metadata
  )
  values (
    v_orig.tenant_id, 'wallet.refunded', 'credit_ledger', v_new_id::text,
    jsonb_build_object('original_ledger_id', p_original_ledger_id, 'refund_minor', v_refund, 'reason', p_reason)
  );

  return v_new_id;
end
$$;
revoke all on function public.refund_ledger_entry(uuid, text) from public;
grant execute on function public.refund_ledger_entry(uuid, text) to service_role;

-- 8e. Admin manual wallet adjustment RPC (service_role or admin_certivo / billing_certivo)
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

-- 8f. Self-Serve Free Tier Organization Creation RPC (email confirmed + max 3 orgs per user)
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

-- ------------------------------------------------------------
-- 9. Backfill Existing Tenants: IDR currency, house billing_exempt, wallets & welcome bonus
-- ------------------------------------------------------------
-- Backfill existing Indonesian organizations to IDR before locking wallets.
update public.tenants
  set billing_currency = 'IDR',
      country_code = coalesce(country_code, 'ID')
where slug in ('pt-universal-big-data', 'osis-smkn-1-boyolangu')
  and billing_currency = 'USD';

-- Mark internal house organization (PT Universal Big Data) as billing_exempt (unlimited).
update public.tenants
  set billing_exempt = true
where slug = 'pt-universal-big-data';

-- Create wallets for every existing tenant.
insert into public.tenant_wallets (tenant_id, currency, balance_minor)
select
  t.id,
  case when upper(coalesce(t.billing_currency, '')) in ('IDR', 'USD', 'EUR', 'SGD', 'GBP')
    then upper(t.billing_currency) else 'USD' end,
  0
from public.tenants t
on conflict (tenant_id) do update
  set currency = excluded.currency
where public.tenant_wallets.currency_locked_at is null;

-- Grant initial 10-certificate welcome bonus (Rp20.000) to non-exempt existing tenant(s) with 0 ledger entries.
do $$
declare
  r          record;
  v_unit     bigint;
  v_bonus    bigint;
begin
  for r in
    select t.id, t.owner_user_id, w.currency
    from public.tenants t
    join public.tenant_wallets w on w.tenant_id = t.id
    where not t.billing_exempt
      and not exists (select 1 from public.credit_ledger cl where cl.tenant_id = t.id)
  loop
    select pc.unit_price_minor into v_unit
    from public.pricing_catalog pc
    where pc.action_code = 'issue_certificate'
      and pc.currency = r.currency
      and pc.is_active
    limit 1;

    v_bonus := coalesce(v_unit, 0) * 10;
    if v_bonus > 0 then
      update public.tenant_wallets
        set balance_minor = balance_minor + v_bonus,
            currency_locked_at = coalesce(currency_locked_at, now())
      where tenant_id = r.id;

      insert into public.credit_ledger (
        tenant_id, entry_type, amount_minor, balance_after_minor, currency,
        unit_price_minor, reference_type, reference_id, idempotency_key, actor_user_id, metadata
      )
      values (
        r.id, 'welcome_bonus', v_bonus, v_bonus, r.currency,
        v_unit, 'tenant_backfill', r.id::text, 'welcome_bonus_backfill:' || r.id::text, r.owner_user_id,
        jsonb_build_object('certificates_granted', 10, 'source', 'm3_migration')
      )
      on conflict (idempotency_key) do nothing;
    end if;
  end loop;
end
$$;
