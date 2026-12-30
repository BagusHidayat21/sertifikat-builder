-- M6: Dynamic Top-Up Packages (`public.topup_packages`) & Platform Superadmin Console (`/admin`)
-- Reference: docs/SAAS_BLUEPRINT.md (§2.1, §3, §4, §7).

-- ------------------------------------------------------------
-- 1. Dynamic Top-Up Packages (`public.topup_packages`)
-- ------------------------------------------------------------
create table if not exists public.topup_packages (
  id                  uuid primary key default gen_random_uuid(),
  currency            text not null check (currency in ('IDR', 'USD', 'EUR', 'SGD', 'GBP')),
  name                text not null check (length(btrim(name)) between 1 and 80),
  description         text null check (description is null or length(btrim(description)) <= 160),
  price_minor         bigint not null check (price_minor > 0),
  credit_amount_minor bigint not null check (credit_amount_minor > 0),
  bonus_credit_minor  bigint not null default 0 check (bonus_credit_minor >= 0),
  sort_order          integer not null default 0,
  is_featured         boolean not null default false,
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

comment on table public.topup_packages is
  'Admin-managed top-up credit packages per currency (tax-exclusive price_minor, base credit_amount_minor, optional bonus_credit_minor).';

create index if not exists topup_packages_currency_order_idx
  on public.topup_packages (currency, is_active, sort_order, price_minor);

drop trigger if exists topup_packages_set_updated_at on public.topup_packages;
create trigger topup_packages_set_updated_at
  before update on public.topup_packages
  for each row execute function private.set_updated_at();

alter table public.topup_packages enable row level security;
revoke all on public.topup_packages from anon, authenticated;
grant select on public.topup_packages to authenticated;
grant select, insert, update, delete on public.topup_packages to service_role;

drop policy if exists topup_packages_select_authenticated on public.topup_packages;
create policy topup_packages_select_authenticated on public.topup_packages
  for select to authenticated
  using (
    is_active
    or private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
  );

-- Seed default packages matching initial preset tiers when empty.
do $$
begin
  if not exists (select 1 from public.topup_packages) then
    insert into public.topup_packages (
      currency, name, description, price_minor, credit_amount_minor, bonus_credit_minor, sort_order, is_featured, is_active
    ) values
      ('IDR', 'Starter', 'Cocok untuk uji coba & kelas kecil', 50000,   50000,   0, 0, false, true),
      ('IDR', 'Growth',  'Paling populer untuk batch rutin',   100000,  100000,  0, 1, true,  true),
      ('IDR', 'Pro',     'Untuk pelatihan & sertifikasi aktif', 250000,  250000,  0, 2, false, true),
      ('IDR', 'Scale',   'Volume besar untuk institusi',       500000,  500000,  0, 3, false, true),

      ('USD', 'Starter', 'Great for small cohorts',            2000,    2000,    0, 0, false, true),
      ('USD', 'Growth',  'Most popular for regular batches',   5000,    5000,    0, 1, true,  true),
      ('USD', 'Pro',     'For active training programs',       10000,   10000,   0, 2, false, true),
      ('USD', 'Scale',   'High-volume institutional pack',     25000,   25000,   0, 3, false, true),

      ('EUR', 'Starter', 'Great for small cohorts',            2000,    2000,    0, 0, false, true),
      ('EUR', 'Growth',  'Most popular for regular batches',   5000,    5000,    0, 1, true,  true),
      ('EUR', 'Pro',     'For active training programs',       10000,   10000,   0, 2, false, true),
      ('EUR', 'Scale',   'High-volume institutional pack',     25000,   25000,   0, 3, false, true),

      ('SGD', 'Starter', 'Great for small cohorts',            2500,    2500,    0, 0, false, true),
      ('SGD', 'Growth',  'Most popular for regular batches',   6500,    6500,    0, 1, true,  true),
      ('SGD', 'Pro',     'For active training programs',       13000,   13000,   0, 2, false, true),
      ('SGD', 'Scale',   'High-volume institutional pack',     32500,   32500,   0, 3, false, true),

      ('GBP', 'Starter', 'Great for small cohorts',            2000,    2000,    0, 0, false, true),
      ('GBP', 'Growth',  'Most popular for regular batches',   5000,    5000,    0, 1, true,  true),
      ('GBP', 'Pro',     'For active training programs',       10000,   10000,   0, 2, false, true),
      ('GBP', 'Scale',   'High-volume institutional pack',     25000,   25000,   0, 3, false, true);
  end if;
end
$$;

-- ------------------------------------------------------------
-- 2. Link topup_orders to optional topup_packages
-- ------------------------------------------------------------
alter table public.topup_orders
  add column if not exists package_id uuid null references public.topup_packages (id) on delete set null,
  add column if not exists package_bonus_minor bigint not null default 0;

alter table public.topup_orders drop constraint if exists topup_orders_package_bonus_nonneg;
alter table public.topup_orders
  add constraint topup_orders_package_bonus_nonneg
  check (package_bonus_minor >= 0);

create index if not exists topup_orders_package_id_idx
  on public.topup_orders (package_id)
  where package_id is not null;

-- ------------------------------------------------------------
-- 3. Platform Read-Only RLS Policies & Protected Column Guard
-- ------------------------------------------------------------
drop policy if exists tenants_select_platform on public.tenants;
create policy tenants_select_platform on public.tenants
  for select to authenticated
  using (
    private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
  );

drop policy if exists profiles_select_platform on public.profiles;
create policy profiles_select_platform on public.profiles
  for select to authenticated
  using (
    private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
  );

create or replace function private.guard_tenant_protected_columns() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), current_user) in ('service_role', 'postgres', 'supabase_admin') then
    return new;
  end if;

  if current_setting('app.allow_admin_tenant_update', true) = '1' then
    if new.billing_currency is distinct from old.billing_currency then
      raise exception 'cannot modify tenant billing currency' using errcode = '42501';
    end if;
    if new.owner_user_id is distinct from old.owner_user_id then
      raise exception 'cannot transfer tenant ownership directly' using errcode = '42501';
    end if;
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

-- ------------------------------------------------------------
-- 4. Platform Admin RPCs (SECURITY DEFINER + audit_logs)
-- ------------------------------------------------------------

-- 4a. Upsert top-up package (admin_certivo only)
create or replace function public.admin_upsert_topup_package(
  p_id                  uuid default null,
  p_currency            text default 'IDR',
  p_name                text default '',
  p_description         text default null,
  p_price_minor         bigint default 0,
  p_credit_amount_minor bigint default 0,
  p_bonus_credit_minor  bigint default 0,
  p_sort_order          integer default 0,
  p_is_featured         boolean default false,
  p_is_active           boolean default true
) returns public.topup_packages
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role     text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_uid      uuid := (select auth.uid());
  v_currency text := upper(btrim(coalesce(p_currency, '')));
  v_name     text := btrim(coalesce(p_name, ''));
  v_desc     text := nullif(btrim(coalesce(p_description, '')), '');
  v_row      public.topup_packages%rowtype;
  v_action   text;
begin
  if v_role <> 'service_role' and not private.is_platform_role(array['admin_certivo']) then
    raise exception 'not allowed to manage top-up packages' using errcode = '42501';
  end if;
  if v_currency not in ('IDR', 'USD', 'EUR', 'SGD', 'GBP') then
    raise exception 'invalid currency' using errcode = '22023';
  end if;
  if length(v_name) < 1 or length(v_name) > 80 then
    raise exception 'invalid package name' using errcode = '22023';
  end if;
  if v_desc is not null and length(v_desc) > 160 then
    raise exception 'package description too long' using errcode = '22023';
  end if;
  if coalesce(p_price_minor, 0) <= 0 or coalesce(p_credit_amount_minor, 0) <= 0 or coalesce(p_bonus_credit_minor, 0) < 0 then
    raise exception 'invalid package amounts' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.topup_packages (
      currency, name, description, price_minor, credit_amount_minor, bonus_credit_minor,
      sort_order, is_featured, is_active
    ) values (
      v_currency, v_name, v_desc, p_price_minor, p_credit_amount_minor, coalesce(p_bonus_credit_minor, 0),
      coalesce(p_sort_order, 0), coalesce(p_is_featured, false), coalesce(p_is_active, true)
    )
    returning * into v_row;
    v_action := 'admin.package_created';
  else
    update public.topup_packages
      set currency = v_currency,
          name = v_name,
          description = v_desc,
          price_minor = p_price_minor,
          credit_amount_minor = p_credit_amount_minor,
          bonus_credit_minor = coalesce(p_bonus_credit_minor, 0),
          sort_order = coalesce(p_sort_order, 0),
          is_featured = coalesce(p_is_featured, false),
          is_active = coalesce(p_is_active, true)
    where id = p_id
    returning * into v_row;

    if not found then
      raise exception 'package not found' using errcode = 'P0001';
    end if;
    v_action := 'admin.package_updated';
  end if;

  insert into public.audit_logs (
    tenant_id, actor_user_id, actor_role, action, resource_type, resource_id, metadata
  ) values (
    null, v_uid, 'admin_certivo', v_action, 'topup_package', v_row.id::text,
    jsonb_build_object(
      'currency', v_row.currency,
      'name', v_row.name,
      'price_minor', v_row.price_minor,
      'credit_amount_minor', v_row.credit_amount_minor,
      'bonus_credit_minor', v_row.bonus_credit_minor,
      'is_featured', v_row.is_featured,
      'is_active', v_row.is_active
    )
  );

  return v_row;
end
$$;
comment on function public.admin_upsert_topup_package(uuid, text, text, text, bigint, bigint, bigint, integer, boolean, boolean) is
  'RPC (admin_certivo / service_role): creates or updates a dynamic top-up package and writes an audit log.';
revoke all on function public.admin_upsert_topup_package(uuid, text, text, text, bigint, bigint, bigint, integer, boolean, boolean) from public;
grant execute on function public.admin_upsert_topup_package(uuid, text, text, text, bigint, bigint, bigint, integer, boolean, boolean) to authenticated, service_role;

-- 4b. Reorder top-up packages within a currency (admin_certivo only)
create or replace function public.admin_reorder_topup_packages(
  p_currency    text,
  p_package_ids uuid[]
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role     text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_uid      uuid := (select auth.uid());
  v_currency text := upper(btrim(coalesce(p_currency, '')));
  v_updated  integer := 0;
begin
  if v_role <> 'service_role' and not private.is_platform_role(array['admin_certivo']) then
    raise exception 'not allowed to reorder top-up packages' using errcode = '42501';
  end if;
  if v_currency not in ('IDR', 'USD', 'EUR', 'SGD', 'GBP') then
    raise exception 'invalid currency' using errcode = '22023';
  end if;
  if p_package_ids is null or array_length(p_package_ids, 1) is null then
    return 0;
  end if;

  with ordered as (
    select u.pkg_id, (u.ord - 1)::integer as new_order
    from unnest(p_package_ids) with ordinality as u(pkg_id, ord)
  )
  update public.topup_packages p
    set sort_order = ordered.new_order
  from ordered
  where p.id = ordered.pkg_id
    and p.currency = v_currency;

  get diagnostics v_updated = row_count;

  insert into public.audit_logs (
    tenant_id, actor_user_id, actor_role, action, resource_type, resource_id, metadata
  ) values (
    null, v_uid, 'admin_certivo', 'admin.packages_reordered', 'topup_package', v_currency,
    jsonb_build_object('currency', v_currency, 'package_ids', p_package_ids, 'updated_count', v_updated)
  );

  return v_updated;
end
$$;
comment on function public.admin_reorder_topup_packages(text, uuid[]) is
  'RPC (admin_certivo / service_role): updates sort_order for top-up packages in a currency.';
revoke all on function public.admin_reorder_topup_packages(text, uuid[]) from public;
grant execute on function public.admin_reorder_topup_packages(text, uuid[]) to authenticated, service_role;

-- 4c. Toggle top-up package active status (admin_certivo only)
create or replace function public.admin_toggle_topup_package(
  p_id        uuid,
  p_is_active boolean
) returns public.topup_packages
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_uid  uuid := (select auth.uid());
  v_row  public.topup_packages%rowtype;
begin
  if v_role <> 'service_role' and not private.is_platform_role(array['admin_certivo']) then
    raise exception 'not allowed to toggle top-up package' using errcode = '42501';
  end if;

  update public.topup_packages
    set is_active = coalesce(p_is_active, false)
  where id = p_id
  returning * into v_row;

  if not found then
    raise exception 'package not found' using errcode = 'P0001';
  end if;

  insert into public.audit_logs (
    tenant_id, actor_user_id, actor_role, action, resource_type, resource_id, metadata
  ) values (
    null, v_uid, 'admin_certivo', 'admin.package_toggled', 'topup_package', v_row.id::text,
    jsonb_build_object('currency', v_row.currency, 'name', v_row.name, 'is_active', v_row.is_active)
  );

  return v_row;
end
$$;
revoke all on function public.admin_toggle_topup_package(uuid, boolean) from public;
grant execute on function public.admin_toggle_topup_package(uuid, boolean) to authenticated, service_role;

-- 4d. Update Pricing Catalog entry (admin_certivo only)
create or replace function public.admin_upsert_pricing(
  p_action_code      text,
  p_currency         text,
  p_unit_price_minor bigint
) returns public.pricing_catalog
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role     text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_uid      uuid := (select auth.uid());
  v_action   text := btrim(coalesce(p_action_code, ''));
  v_currency text := upper(btrim(coalesce(p_currency, '')));
  v_prev     bigint;
  v_row      public.pricing_catalog%rowtype;
begin
  if v_role <> 'service_role' and not private.is_platform_role(array['admin_certivo']) then
    raise exception 'not allowed to manage pricing catalog' using errcode = '42501';
  end if;
  if v_action not in ('issue_certificate', 'renew_retention_10y', 'esign_document') then
    raise exception 'invalid action_code' using errcode = '22023';
  end if;
  if v_currency not in ('IDR', 'USD', 'EUR', 'SGD', 'GBP') then
    raise exception 'invalid currency' using errcode = '22023';
  end if;
  if p_unit_price_minor is null or p_unit_price_minor < 0 then
    raise exception 'unit_price_minor must be non-negative' using errcode = '22023';
  end if;

  select pc.unit_price_minor
    into v_prev
  from public.pricing_catalog pc
  where pc.action_code = v_action
    and pc.currency = v_currency
    and pc.is_active
  limit 1;

  update public.pricing_catalog
    set is_active = false
  where action_code = v_action
    and currency = v_currency
    and is_active;

  insert into public.pricing_catalog (action_code, currency, unit_price_minor, is_active, effective_from)
  values (v_action, v_currency, p_unit_price_minor, true, now())
  returning * into v_row;

  insert into public.audit_logs (
    tenant_id, actor_user_id, actor_role, action, resource_type, resource_id, metadata
  ) values (
    null, v_uid, 'admin_certivo', 'admin.pricing_updated', 'pricing_catalog', v_row.id::text,
    jsonb_build_object(
      'action_code', v_action,
      'currency', v_currency,
      'previous_unit_price_minor', v_prev,
      'unit_price_minor', p_unit_price_minor
    )
  );

  return v_row;
end
$$;
comment on function public.admin_upsert_pricing(text, text, bigint) is
  'RPC (admin_certivo / service_role): versions active pricing_catalog rate per action and currency.';
revoke all on function public.admin_upsert_pricing(text, text, bigint) from public;
grant execute on function public.admin_upsert_pricing(text, text, bigint) to authenticated, service_role;

-- 4e. Update Platform Setting (admin_certivo only)
create or replace function public.admin_update_platform_setting(
  p_key   text,
  p_value jsonb
) returns public.platform_settings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_uid  uuid := (select auth.uid());
  v_key  text := btrim(coalesce(p_key, ''));
  v_num  integer;
  v_prev jsonb;
  v_row  public.platform_settings%rowtype;
begin
  if v_role <> 'service_role' and not private.is_platform_role(array['admin_certivo']) then
    raise exception 'not allowed to update platform settings' using errcode = '42501';
  end if;
  if v_key not in ('welcome_bonus_certificates', 'default_tax_id_bps', 'max_free_orgs_per_user') then
    raise exception 'unsupported platform setting key' using errcode = '22023';
  end if;

  begin
    v_num := (p_value #>> '{}')::integer;
  exception when others then
    raise exception 'setting value must be an integer' using errcode = '22023';
  end;

  if v_key = 'welcome_bonus_certificates' and (v_num < 0 or v_num > 1000) then
    raise exception 'welcome_bonus_certificates out of range (0..1000)' using errcode = '22023';
  end if;
  if v_key = 'default_tax_id_bps' and (v_num < 0 or v_num > 5000) then
    raise exception 'default_tax_id_bps out of range (0..5000)' using errcode = '22023';
  end if;
  if v_key = 'max_free_orgs_per_user' and (v_num < 1 or v_num > 50) then
    raise exception 'max_free_orgs_per_user out of range (1..50)' using errcode = '22023';
  end if;

  select ps.value into v_prev from public.platform_settings ps where ps.key = v_key;

  insert into public.platform_settings (key, value, updated_by, updated_at)
  values (v_key, to_jsonb(v_num), v_uid, now())
  on conflict (key) do update
    set value = excluded.value,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at
  returning * into v_row;

  insert into public.audit_logs (
    tenant_id, actor_user_id, actor_role, action, resource_type, resource_id, metadata
  ) values (
    null, v_uid, 'admin_certivo', 'admin.setting_updated', 'platform_setting', v_key,
    jsonb_build_object('previous', v_prev, 'value', v_row.value)
  );

  return v_row;
end
$$;
revoke all on function public.admin_update_platform_setting(text, jsonb) from public;
grant execute on function public.admin_update_platform_setting(text, jsonb) to authenticated, service_role;

-- 4f. Upsert Promo Code (admin_certivo or billing_certivo)
create or replace function public.admin_upsert_promo_code(
  p_id              uuid default null,
  p_code            text default '',
  p_applies_to      text default 'topup',
  p_discount_type   text default 'percent',
  p_discount_value  bigint default 0,
  p_currency        text default null,
  p_max_redemptions integer default null,
  p_valid_from      timestamptz default now(),
  p_valid_until     timestamptz default null,
  p_tenant_id       uuid default null,
  p_is_active       boolean default true
) returns public.promo_codes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role       text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_uid        uuid := (select auth.uid());
  v_actor_role text;
  v_code       text := upper(btrim(coalesce(p_code, '')));
  v_currency   text := nullif(upper(btrim(coalesce(p_currency, ''))), '');
  v_row        public.promo_codes%rowtype;
  v_action     text;
begin
  if v_role <> 'service_role' and not private.is_platform_role(array['admin_certivo', 'billing_certivo']) then
    raise exception 'not allowed to manage promo codes' using errcode = '42501';
  end if;
  if length(v_code) < 2 or length(v_code) > 64 or v_code !~ '^[A-Z0-9_-]+$' then
    raise exception 'invalid promo code format' using errcode = '22023';
  end if;
  if p_applies_to not in ('topup', 'issue', 'renewal', 'all') then
    raise exception 'invalid applies_to scope' using errcode = '22023';
  end if;
  if p_discount_type not in ('percent', 'fixed_minor', 'bonus_percent', 'bonus_fixed_minor') then
    raise exception 'invalid discount_type' using errcode = '22023';
  end if;
  if coalesce(p_discount_value, 0) <= 0 then
    raise exception 'discount_value must be positive' using errcode = '22023';
  end if;
  if p_discount_type = 'percent' and p_discount_value > 100 then
    raise exception 'percent discount cannot exceed 100' using errcode = '22023';
  end if;
  if p_discount_type = 'bonus_percent' and p_discount_value > 500 then
    raise exception 'bonus_percent cannot exceed 500' using errcode = '22023';
  end if;
  if p_discount_type in ('fixed_minor', 'bonus_fixed_minor') and v_currency is null then
    raise exception 'currency is required for fixed_minor/bonus_fixed_minor' using errcode = '22023';
  end if;
  if v_currency is not null and v_currency not in ('IDR', 'USD', 'EUR', 'SGD', 'GBP') then
    raise exception 'invalid currency' using errcode = '22023';
  end if;
  if p_max_redemptions is not null and p_max_redemptions <= 0 then
    raise exception 'max_redemptions must be positive' using errcode = '22023';
  end if;
  if p_valid_until is not null and p_valid_from is not null and p_valid_until <= p_valid_from then
    raise exception 'valid_until must be after valid_from' using errcode = '22023';
  end if;

  select p.platform_role into v_actor_role from public.profiles p where p.id = v_uid;

  if p_id is null then
    insert into public.promo_codes (
      code, applies_to, discount_type, discount_value, currency,
      max_redemptions, valid_from, valid_until, tenant_id, is_active
    ) values (
      v_code, p_applies_to, p_discount_type, p_discount_value, v_currency,
      p_max_redemptions, coalesce(p_valid_from, now()), p_valid_until, p_tenant_id, coalesce(p_is_active, true)
    )
    returning * into v_row;
    v_action := 'admin.promo_created';
  else
    update public.promo_codes
      set code = v_code,
          applies_to = p_applies_to,
          discount_type = p_discount_type,
          discount_value = p_discount_value,
          currency = v_currency,
          max_redemptions = p_max_redemptions,
          valid_from = coalesce(p_valid_from, valid_from),
          valid_until = p_valid_until,
          tenant_id = p_tenant_id,
          is_active = coalesce(p_is_active, true)
    where id = p_id
    returning * into v_row;

    if not found then
      raise exception 'promo code not found' using errcode = 'P0001';
    end if;
    v_action := 'admin.promo_updated';
  end if;

  insert into public.audit_logs (
    tenant_id, actor_user_id, actor_role, action, resource_type, resource_id, metadata
  ) values (
    v_row.tenant_id, v_uid, coalesce(v_actor_role, 'service_role'), v_action, 'promo_code', v_row.id::text,
    jsonb_build_object(
      'code', v_row.code,
      'applies_to', v_row.applies_to,
      'discount_type', v_row.discount_type,
      'discount_value', v_row.discount_value,
      'currency', v_row.currency,
      'is_active', v_row.is_active
    )
  );

  return v_row;
end
$$;
comment on function public.admin_upsert_promo_code(uuid, text, text, text, bigint, text, integer, timestamptz, timestamptz, uuid, boolean) is
  'RPC (admin_certivo / billing_certivo / service_role): creates or updates a promo code and writes an audit log.';
revoke all on function public.admin_upsert_promo_code(uuid, text, text, text, bigint, text, integer, timestamptz, timestamptz, uuid, boolean) from public;
grant execute on function public.admin_upsert_promo_code(uuid, text, text, text, bigint, text, integer, timestamptz, timestamptz, uuid, boolean) to authenticated, service_role;

-- 4g. Toggle Promo Code active status (admin_certivo or billing_certivo)
create or replace function public.admin_toggle_promo_code(
  p_id        uuid,
  p_is_active boolean
) returns public.promo_codes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role       text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_uid        uuid := (select auth.uid());
  v_actor_role text;
  v_row        public.promo_codes%rowtype;
begin
  if v_role <> 'service_role' and not private.is_platform_role(array['admin_certivo', 'billing_certivo']) then
    raise exception 'not allowed to toggle promo code' using errcode = '42501';
  end if;

  select p.platform_role into v_actor_role from public.profiles p where p.id = v_uid;

  update public.promo_codes
    set is_active = coalesce(p_is_active, false)
  where id = p_id
  returning * into v_row;

  if not found then
    raise exception 'promo code not found' using errcode = 'P0001';
  end if;

  insert into public.audit_logs (
    tenant_id, actor_user_id, actor_role, action, resource_type, resource_id, metadata
  ) values (
    v_row.tenant_id, v_uid, coalesce(v_actor_role, 'service_role'), 'admin.promo_toggled', 'promo_code', v_row.id::text,
    jsonb_build_object('code', v_row.code, 'is_active', v_row.is_active)
  );

  return v_row;
end
$$;
revoke all on function public.admin_toggle_promo_code(uuid, boolean) from public;
grant execute on function public.admin_toggle_promo_code(uuid, boolean) to authenticated, service_role;

-- 4h. Update Tenant Flags: is_suspended (admin_certivo / billing_certivo) & billing_exempt (admin_certivo only)
create or replace function public.admin_update_tenant_flags(
  p_tenant_id      uuid,
  p_is_suspended   boolean default null,
  p_billing_exempt boolean default null,
  p_reason         text default ''
) returns public.tenants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role       text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_uid        uuid := (select auth.uid());
  v_actor_role text;
  v_reason     text := btrim(coalesce(p_reason, ''));
  v_existing   public.tenants%rowtype;
  v_updated    public.tenants%rowtype;
begin
  if v_role <> 'service_role' and not private.is_platform_role(array['admin_certivo', 'billing_certivo']) then
    raise exception 'not allowed to update tenant flags' using errcode = '42501';
  end if;
  if length(v_reason) < 3 then
    raise exception 'reason is required' using errcode = '22023';
  end if;

  select p.platform_role into v_actor_role from public.profiles p where p.id = v_uid;

  select * into v_existing
  from public.tenants t
  where t.id = p_tenant_id
  for update;

  if not found then
    raise exception 'tenant not found' using errcode = 'P0001';
  end if;

  if p_billing_exempt is not null
     and p_billing_exempt is distinct from v_existing.billing_exempt
     and v_role <> 'service_role'
     and coalesce(v_actor_role, '') <> 'admin_certivo' then
    raise exception 'only admin_certivo may modify billing_exempt' using errcode = '42501';
  end if;

  perform set_config('app.allow_admin_tenant_update', '1', true);

  update public.tenants
    set is_suspended = coalesce(p_is_suspended, is_suspended),
        billing_exempt = coalesce(p_billing_exempt, billing_exempt)
  where id = p_tenant_id
  returning * into v_updated;

  insert into public.audit_logs (
    tenant_id, actor_user_id, actor_role, action, resource_type, resource_id, metadata
  ) values (
    p_tenant_id, v_uid, coalesce(v_actor_role, 'service_role'), 'admin.tenant_flags_updated', 'tenant', p_tenant_id::text,
    jsonb_build_object(
      'reason', v_reason,
      'previous_is_suspended', v_existing.is_suspended,
      'is_suspended', v_updated.is_suspended,
      'previous_billing_exempt', v_existing.billing_exempt,
      'billing_exempt', v_updated.billing_exempt
    )
  );

  return v_updated;
end
$$;
comment on function public.admin_update_tenant_flags(uuid, boolean, boolean, text) is
  'RPC (admin_certivo / billing_certivo / service_role): updates tenant suspension (and billing_exempt for admin_certivo) with mandatory audit reason.';
revoke all on function public.admin_update_tenant_flags(uuid, boolean, boolean, text) from public;
grant execute on function public.admin_update_tenant_flags(uuid, boolean, boolean, text) to authenticated, service_role;

-- 4i. Platform Overview Aggregations (all 4 platform roles)
create or replace function public.admin_platform_overview() returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role       text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_tenants    jsonb;
  v_certs      jsonb;
  v_revenue    jsonb;
  v_credits    jsonb;
begin
  if v_role <> 'service_role'
     and not private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo']) then
    raise exception 'not allowed to view platform overview' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'total', count(*),
    'active', count(*) filter (where status = 'active' and not coalesce(is_suspended, false)),
    'suspended', count(*) filter (where coalesce(is_suspended, false)),
    'billing_exempt', count(*) filter (where coalesce(billing_exempt, false))
  )
  into v_tenants
  from public.tenants;

  select jsonb_build_object(
    'total', count(*),
    'issued_30d', count(*) filter (where created_at >= now() - interval '30 days'),
    'expiring_soon', count(*) filter (where retention_status = 'expiring_soon'),
    'grace_period', count(*) filter (where retention_status = 'grace_period')
  )
  into v_certs
  from public.certificates;

  select coalesce(jsonb_agg(row_to_json(r) order by r.currency), '[]'::jsonb)
  into v_revenue
  from (
    select
      o.currency,
      count(*) filter (where o.status = 'paid')::bigint as paid_orders,
      coalesce(sum(o.subtotal_minor) filter (where o.status = 'paid'), 0)::bigint as subtotal_minor,
      coalesce(sum(o.tax_minor) filter (where o.status = 'paid'), 0)::bigint as tax_minor,
      coalesce(sum(o.total_minor) filter (where o.status = 'paid'), 0)::bigint as total_minor,
      coalesce(sum(o.credit_amount_minor) filter (where o.status = 'paid'), 0)::bigint as credit_granted_minor,
      coalesce(sum(o.total_minor) filter (where o.status = 'paid' and o.paid_at >= now() - interval '30 days'), 0)::bigint as paid_30d_total_minor
    from public.topup_orders o
    group by o.currency
  ) r;

  select coalesce(jsonb_agg(row_to_json(c) order by c.currency), '[]'::jsonb)
  into v_credits
  from (
    with wallet_totals as (
      select currency, coalesce(sum(balance_minor), 0)::bigint as total_balance_minor
      from public.tenant_wallets
      group by currency
    ),
    ledger_totals as (
      select
        currency,
        coalesce(sum(amount_minor) filter (where entry_type = 'topup'), 0)::bigint as topup_minor,
        coalesce(sum(amount_minor) filter (where entry_type = 'welcome_bonus'), 0)::bigint as welcome_bonus_minor,
        coalesce(sum(abs(amount_minor)) filter (where entry_type = 'issue_debit'), 0)::bigint as issued_debit_minor,
        coalesce(sum(abs(amount_minor)) filter (where entry_type = 'renewal_debit'), 0)::bigint as renewal_debit_minor,
        coalesce(sum(amount_minor) filter (where entry_type = 'refund'), 0)::bigint as refunded_minor,
        coalesce(sum(amount_minor) filter (where entry_type = 'manual_adjustment'), 0)::bigint as manual_adjustment_minor
      from public.credit_ledger
      group by currency
    )
    select
      coalesce(w.currency, l.currency) as currency,
      coalesce(w.total_balance_minor, 0)::bigint as total_balance_minor,
      coalesce(l.topup_minor, 0)::bigint as topup_minor,
      coalesce(l.welcome_bonus_minor, 0)::bigint as welcome_bonus_minor,
      coalesce(l.issued_debit_minor, 0)::bigint as issued_debit_minor,
      coalesce(l.renewal_debit_minor, 0)::bigint as renewal_debit_minor,
      coalesce(l.refunded_minor, 0)::bigint as refunded_minor,
      coalesce(l.manual_adjustment_minor, 0)::bigint as manual_adjustment_minor
    from wallet_totals w
    full outer join ledger_totals l on l.currency = w.currency
  ) c;

  return jsonb_build_object(
    'tenants', coalesce(v_tenants, '{}'::jsonb),
    'certificates', coalesce(v_certs, '{}'::jsonb),
    'revenue_by_currency', coalesce(v_revenue, '[]'::jsonb),
    'credits_by_currency', coalesce(v_credits, '[]'::jsonb)
  );
end
$$;
comment on function public.admin_platform_overview() is
  'RPC (platform roles / service_role): returns aggregated tenant, certificate, revenue, and credit consumption metrics.';
revoke all on function public.admin_platform_overview() from public;
grant execute on function public.admin_platform_overview() to authenticated, service_role;

-- 4j. Paginated Tenant List with Wallet & Usage Metrics (all 4 platform roles)
create or replace function public.admin_list_tenants(
  p_search    text default '',
  p_currency  text default 'all',
  p_status    text default 'all',
  p_page      integer default 1,
  p_page_size integer default 25
) returns table (
  total_count            bigint,
  id                     uuid,
  name                   text,
  slug                   text,
  status                 text,
  is_suspended           boolean,
  billing_exempt         boolean,
  billing_currency       text,
  billing_email          text,
  owner_email            text,
  owner_name             text,
  balance_minor          bigint,
  certificate_count      bigint,
  paid_topup_count       bigint,
  paid_topup_total_minor bigint,
  created_at             timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role      text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  v_search    text := btrim(coalesce(p_search, ''));
  v_currency  text := upper(btrim(coalesce(p_currency, 'ALL')));
  v_status    text := lower(btrim(coalesce(p_status, 'all')));
  v_page      integer := greatest(1, coalesce(p_page, 1));
  v_page_size integer := least(100, greatest(1, coalesce(p_page_size, 25)));
  v_offset    integer := (v_page - 1) * v_page_size;
begin
  if v_role <> 'service_role'
     and not private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo']) then
    raise exception 'not allowed to list tenants' using errcode = '42501';
  end if;

  return query
  with filtered as (
    select
      t.id,
      t.name,
      t.slug,
      t.status,
      coalesce(t.is_suspended, false) as is_suspended,
      coalesce(t.billing_exempt, false) as billing_exempt,
      coalesce(w.currency, t.billing_currency, 'USD') as billing_currency,
      t.billing_email,
      p.email as owner_email,
      p.full_name as owner_name,
      coalesce(w.balance_minor, 0)::bigint as balance_minor,
      t.created_at
    from public.tenants t
    left join public.tenant_wallets w on w.tenant_id = t.id
    left join public.profiles p on p.id = t.owner_user_id
    where (
      v_search = ''
      or t.name ilike ('%' || v_search || '%')
      or coalesce(t.slug, '') ilike ('%' || v_search || '%')
      or coalesce(p.email, '') ilike ('%' || v_search || '%')
      or coalesce(t.billing_email, '') ilike ('%' || v_search || '%')
    )
    and (v_currency = 'ALL' or coalesce(w.currency, t.billing_currency, 'USD') = v_currency)
    and (
      v_status = 'all'
      or (v_status = 'active' and t.status = 'active' and not coalesce(t.is_suspended, false))
      or (v_status = 'suspended' and coalesce(t.is_suspended, false))
      or (v_status = 'exempt' and coalesce(t.billing_exempt, false))
    )
  ),
  counted as (
    select f.*, count(*) over () as total_count
    from filtered f
    order by f.created_at desc
    limit v_page_size offset v_offset
  )
  select
    c.total_count,
    c.id,
    c.name,
    c.slug,
    c.status,
    c.is_suspended,
    c.billing_exempt,
    c.billing_currency,
    c.billing_email,
    c.owner_email,
    c.owner_name,
    c.balance_minor,
    coalesce((select count(*) from public.certificates cert where cert.tenant_id = c.id), 0)::bigint as certificate_count,
    coalesce((select count(*) from public.topup_orders o where o.tenant_id = c.id and o.status = 'paid'), 0)::bigint as paid_topup_count,
    coalesce((select sum(o.total_minor) from public.topup_orders o where o.tenant_id = c.id and o.status = 'paid'), 0)::bigint as paid_topup_total_minor,
    c.created_at
  from counted c
  order by c.created_at desc;
end
$$;
comment on function public.admin_list_tenants(text, text, text, integer, integer) is
  'RPC (platform roles / service_role): paginated tenant directory with wallet balance, certificate count, and paid top-up totals.';
revoke all on function public.admin_list_tenants(text, text, text, integer, integer) from public;
grant execute on function public.admin_list_tenants(text, text, text, integer, integer) to authenticated, service_role;
