-- M5: 10-Year Retention Tracking, In-App Notifications & Atomic Renewal
-- Reference: docs/SAAS_BLUEPRINT.md (§2.1.C, §2.1.D, §3, §7).

-- ------------------------------------------------------------
-- 1. Retention tracking columns on public.certificates
-- ------------------------------------------------------------
alter table public.certificates
  add column if not exists storage_expires_at timestamptz not null default (now() + interval '10 years'),
  add column if not exists retention_status text not null default 'active',
  add column if not exists retention_notified_stage text null,
  add column if not exists last_renewed_at timestamptz null;

alter table public.certificates drop constraint if exists certificates_retention_status_check;
alter table public.certificates
  add constraint certificates_retention_status_check
  check (retention_status in ('active', 'expiring_soon', 'grace_period', 'archived'));

alter table public.certificates drop constraint if exists certificates_retention_notified_stage_check;
alter table public.certificates
  add constraint certificates_retention_notified_stage_check
  check (
    retention_notified_stage is null
    or retention_notified_stage in ('90d', '30d', '7d', 'expired')
  );

update public.certificates
  set storage_expires_at = coalesce(created_at, now()) + interval '10 years'
  where created_at is not null
    and storage_expires_at > now() + interval '9 years 360 days';

create index if not exists certificates_retention_sweep_idx
  on public.certificates (retention_status, storage_expires_at);

create index if not exists certificates_tenant_retention_idx
  on public.certificates (tenant_id, retention_status);

-- ------------------------------------------------------------
-- 2. public.retention_renewals (immutable renewal audit trail)
-- ------------------------------------------------------------
create table if not exists public.retention_renewals (
  id                  uuid primary key default gen_random_uuid(),
  certificate_id      uuid not null references public.certificates (id) on delete cascade,
  tenant_id           uuid not null references public.tenants (id) on delete restrict,
  previous_expires_at timestamptz not null,
  new_expires_at      timestamptz not null,
  years_added         integer not null default 10 check (years_added > 0),
  ledger_entry_id     uuid null references public.credit_ledger (id) on delete set null,
  renewed_by          uuid null references auth.users (id) on delete set null,
  created_at          timestamptz not null default now()
);

create index if not exists retention_renewals_tenant_idx
  on public.retention_renewals (tenant_id, created_at desc);

create index if not exists retention_renewals_cert_idx
  on public.retention_renewals (certificate_id, created_at desc);

alter table public.retention_renewals enable row level security;
revoke all on public.retention_renewals from anon, authenticated;
grant select on public.retention_renewals to authenticated;
grant select, insert, update, delete on public.retention_renewals to service_role;

drop policy if exists retention_renewals_select_authorized on public.retention_renewals;
create policy retention_renewals_select_authorized on public.retention_renewals
  for select to authenticated
  using (
    private.is_tenant_member(tenant_id, array['owner', 'manager', 'staff'])
    or private.is_platform_role(array['admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'])
  );

-- ------------------------------------------------------------
-- 3. public.notifications (per-user in-app notifications)
-- ------------------------------------------------------------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid null references public.tenants (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text not null,
  action_url text null,
  read_at    timestamptz null,
  metadata   jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create index if not exists notifications_user_unread_idx
  on public.notifications (user_id)
  where read_at is null;

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select, update (read_at) on public.notifications to authenticated;
grant select, insert, update, delete on public.notifications to service_role;

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ------------------------------------------------------------
-- 4. RPC: public.renew_certificate_retention (atomic & idempotent)
-- ------------------------------------------------------------
create or replace function public.renew_certificate_retention(
  p_tenant_id       uuid,
  p_certificate_ids uuid[],
  p_idempotency_key text default null
) returns table (
  renewed_count       integer,
  total_cost_minor    bigint,
  balance_after_minor bigint,
  currency            text,
  ledger_entry_id     uuid
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid           uuid := (select auth.uid());
  v_ids           uuid[];
  v_count         integer;
  v_found         integer;
  v_tenant        record;
  v_wallet        record;
  v_unit_price    bigint := 0;
  v_total_cost    bigint := 0;
  v_new_balance   bigint := 0;
  v_ledger_id     uuid;
  v_idem          text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_existing      record;
  v_cert          record;
  v_prev_expires  timestamptz;
  v_new_expires   timestamptz;
begin
  if v_uid is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;

  if not private.is_tenant_member(p_tenant_id, array['owner', 'manager', 'staff']) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select array_agg(distinct x) into v_ids
  from unnest(coalesce(p_certificate_ids, '{}'::uuid[])) as t(x)
  where x is not null;

  v_count := coalesce(array_length(v_ids, 1), 0);
  if v_count = 0 or v_count > 500 then
    raise exception 'INVALID_CERTIFICATE_COUNT' using errcode = '22023';
  end if;

  select id, status, is_suspended, billing_currency, billing_exempt
    into v_tenant
  from public.tenants
  where id = p_tenant_id;

  if not found or v_tenant.status <> 'active' or v_tenant.is_suspended then
    raise exception 'TENANT_INACTIVE' using errcode = '42501';
  end if;

  -- Idempotency replay check
  if v_idem is not null then
    select cl.id, abs(cl.amount_minor) as cost_minor, cl.balance_after_minor, cl.currency,
           coalesce((cl.metadata->>'renewed_count')::integer, v_count) as rcount
      into v_existing
    from public.credit_ledger cl
    where cl.idempotency_key = v_idem
      and cl.tenant_id = p_tenant_id;

    if found then
      return query select v_existing.rcount, v_existing.cost_minor, v_existing.balance_after_minor, v_existing.currency, v_existing.id;
      return;
    end if;
  end if;

  -- Verify EVERY requested certificate belongs to p_tenant_id (anti-IDOR)
  select count(*) into v_found
  from public.certificates c
  where c.tenant_id = p_tenant_id
    and c.id = any(v_ids);

  if v_found <> v_count then
    raise exception 'CERTIFICATE_NOT_FOUND_OR_FORBIDDEN' using errcode = '42501';
  end if;

  insert into public.tenant_wallets (tenant_id, currency, balance_minor)
  values (p_tenant_id, coalesce(v_tenant.billing_currency, 'USD'), 0)
  on conflict (tenant_id) do nothing;

  select * into v_wallet
  from public.tenant_wallets w
  where w.tenant_id = p_tenant_id
  for update;

  if not v_tenant.billing_exempt then
    select pc.unit_price_minor into v_unit_price
    from public.pricing_catalog pc
    where pc.action_code = 'renew_retention_10y'
      and pc.currency = v_wallet.currency
      and pc.is_active = true
      and pc.effective_from <= now()
    order by pc.effective_from desc
    limit 1;

    v_unit_price := coalesce(v_unit_price, 0);
    v_total_cost := v_unit_price * v_count;

    if v_wallet.balance_minor < v_total_cost then
      raise exception 'INSUFFICIENT_CREDITS' using errcode = 'P0002';
    end if;
  end if;

  v_new_balance := v_wallet.balance_minor - v_total_cost;

  if v_total_cost > 0 then
    update public.tenant_wallets
      set balance_minor = v_new_balance,
          currency_locked_at = coalesce(currency_locked_at, now())
    where tenant_id = p_tenant_id;
  end if;

  insert into public.credit_ledger (
    tenant_id, entry_type, amount_minor, balance_after_minor, currency,
    unit_price_minor, discount_minor, reference_type, reference_id,
    idempotency_key, actor_user_id, metadata
  )
  values (
    p_tenant_id, 'renewal_debit', -v_total_cost, v_new_balance, v_wallet.currency,
    v_unit_price, 0, 'retention_renewal', null,
    coalesce(v_idem, 'renewal:' || gen_random_uuid()::text),
    v_uid,
    jsonb_build_object(
      'renewed_count', v_count,
      'years_added', 10,
      'billing_exempt', v_tenant.billing_exempt
    )
  )
  returning id into v_ledger_id;

  for v_cert in
    select c.id, c.storage_expires_at
    from public.certificates c
    where c.tenant_id = p_tenant_id
      and c.id = any(v_ids)
    for update
  loop
    v_prev_expires := v_cert.storage_expires_at;
    v_new_expires := greatest(v_cert.storage_expires_at, now()) + interval '10 years';

    update public.certificates
      set storage_expires_at = v_new_expires,
          retention_status = 'active',
          retention_notified_stage = null,
          last_renewed_at = now()
    where id = v_cert.id;

    insert into public.retention_renewals (
      certificate_id, tenant_id, previous_expires_at, new_expires_at,
      years_added, ledger_entry_id, renewed_by
    )
    values (
      v_cert.id, p_tenant_id, v_prev_expires, v_new_expires,
      10, v_ledger_id, v_uid
    );
  end loop;

  insert into public.audit_logs (
    tenant_id, actor_user_id, action, resource_type, resource_id, metadata
  )
  values (
    p_tenant_id, v_uid, 'certificate.retention_renewed', 'credit_ledger', v_ledger_id::text,
    jsonb_build_object(
      'renewed_count', v_count,
      'total_cost_minor', v_total_cost,
      'currency', v_wallet.currency,
      'years_added', 10
    )
  );

  return query select v_count, v_total_cost, v_new_balance, v_wallet.currency, v_ledger_id;
end;
$$;

revoke all on function public.renew_certificate_retention(uuid, uuid[], text) from public, anon;
grant execute on function public.renew_certificate_retention(uuid, uuid[], text) to authenticated, service_role;

-- ------------------------------------------------------------
-- 5. RPC: public.process_certificate_retention_sweep (service_role only)
-- ------------------------------------------------------------
create or replace function public.process_certificate_retention_sweep()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expiring_updated integer := 0;
  v_grace_updated    integer := 0;
  v_archived_updated integer := 0;
  v_notif_created    integer := 0;
  v_rec              record;
  v_owner            record;
begin
  -- 1. Move active -> expiring_soon (<= 90 days remaining)
  with upd as (
    update public.certificates
      set retention_status = 'expiring_soon'
    where retention_status = 'active'
      and storage_expires_at <= now() + interval '90 days'
      and storage_expires_at > now()
    returning id
  )
  select count(*) into v_expiring_updated from upd;

  -- 2. Move active/expiring_soon -> grace_period (expired <= 30 days ago)
  with upd as (
    update public.certificates
      set retention_status = 'grace_period'
    where retention_status in ('active', 'expiring_soon')
      and storage_expires_at <= now()
      and storage_expires_at > now() - interval '30 days'
    returning id
  )
  select count(*) into v_grace_updated from upd;

  -- 3. Move active/expiring_soon/grace_period -> archived (expired > 30 days ago)
  with upd as (
    update public.certificates
      set retention_status = 'archived'
    where retention_status in ('active', 'expiring_soon', 'grace_period')
      and storage_expires_at <= now() - interval '30 days'
    returning id
  )
  select count(*) into v_archived_updated from upd;

  -- 4. Aggregated notifications per tenant & stage (90d, 30d, 7d, expired)
  for v_rec in
    with staged as (
      select
        c.id,
        c.tenant_id,
        t.slug as tenant_slug,
        case
          when c.storage_expires_at <= now() then 'expired'
          when c.storage_expires_at <= now() + interval '7 days' then '7d'
          when c.storage_expires_at <= now() + interval '30 days' then '30d'
          when c.storage_expires_at <= now() + interval '90 days' then '90d'
          else null
        end as next_stage,
        c.retention_notified_stage
      from public.certificates c
      join public.tenants t on t.id = c.tenant_id
      where c.storage_expires_at <= now() + interval '90 days'
    ),
    due as (
      select id, tenant_id, tenant_slug, next_stage
      from staged
      where next_stage is not null
        and (
          retention_notified_stage is null
          or (next_stage = 'expired' and retention_notified_stage <> 'expired')
          or (next_stage = '7d' and retention_notified_stage in ('90d', '30d'))
          or (next_stage = '30d' and retention_notified_stage = '90d')
        )
    )
    select tenant_id, tenant_slug, next_stage, count(*)::integer as cert_count, array_agg(id) as cert_ids
    from due
    group by tenant_id, tenant_slug, next_stage
  loop
    update public.certificates
      set retention_notified_stage = v_rec.next_stage
    where id = any(v_rec.cert_ids);

    for v_owner in
      select distinct tm.user_id
      from public.tenant_members tm
      where tm.tenant_id = v_rec.tenant_id
        and tm.role = 'owner'
        and tm.status = 'active'
    loop
      insert into public.notifications (
        tenant_id, user_id, type, title, body, action_url, metadata
      )
      values (
        v_rec.tenant_id,
        v_owner.user_id,
        'retention_' || v_rec.next_stage,
        case v_rec.next_stage
          when 'expired' then 'Certificate storage expired'
          else 'Certificate storage expiring soon'
        end,
        format(
          '%s certificate(s) reached the %s storage retention notice. Renew for 10 years to keep files active.',
          v_rec.cert_count,
          v_rec.next_stage
        ),
        '/org/' || v_rec.tenant_slug || '/certificates?retention=' ||
          case when v_rec.next_stage = 'expired' then 'grace_period' else 'expiring_soon' end,
        jsonb_build_object('stage', v_rec.next_stage, 'count', v_rec.cert_count)
      );
      v_notif_created := v_notif_created + 1;
    end loop;
  end loop;

  return jsonb_build_object(
    'expiring_soon_updated', v_expiring_updated,
    'grace_period_updated', v_grace_updated,
    'archived_updated', v_archived_updated,
    'notifications_created', v_notif_created
  );
end;
$$;

revoke all on function public.process_certificate_retention_sweep() from public, anon, authenticated;
grant execute on function public.process_certificate_retention_sweep() to service_role;
