-- ============================================================
-- MIGRATION 009: Security hardening (RLS)
-- ============================================================
-- FRESH database: run 000_baseline_schema.sql, then this file in one go.
-- EXISTING (production) database: run MANUALLY, ONE BLOCK AT A TIME, testing the app after each block.
--
-- BEFORE running on production
--   1. Backup:  pg_dump "$DB_URL" -Fc -f certify_$(date +%F).dump
--   2. Run scripts/sql/audit-rls.sql and read the output (old policy names, tenant_id types).
--   3. CHECKPOINT: if audit query 4 shows certificates/members/templates rows with tenant_id IS NULL,
--      assign them a tenant first, otherwise nobody can edit them from the app anymore.
--   4. Deploy the application code of the security/hardening branch BEFORE blocks 2-6: the server
--      (service role) now writes users / email_whitelist / tenant_members.
--
-- Service role requests (our API routes) bypass RLS, so they keep working.
-- Test every policy as: anon, user of tenant A, user of tenant B (docs/DATABASE.md section 6).
--
-- Access model (see docs/SECURITY.md):
--   * the security boundary is TENANT MEMBERSHIP, not the global role (owner is obtainable for free)
--   * public (anon) can read: public certificates, template rows, and members(id, name, organization)
--   * everything else is limited to members of the owning tenant
-- ============================================================

-- ------------------------------------------------------------
-- BLOCK 1: helper functions
-- ------------------------------------------------------------
create or replace function public.is_tenant_member(
  p_tenant uuid,
  p_roles text[] default array['owner','manager','staff']
) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
           select 1 from tenants t
           where t.id = p_tenant and t.owner_user_id = (select auth.uid())
         )
      or exists (
           select 1 from tenant_members m
           where m.tenant_id = p_tenant
             and m.user_id = (select auth.uid())
             and m.status = 'active'
             and lower(m.role) = any (p_roles)
         );
$$;

create or replace function public.is_tenant_owner(p_tenant uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from tenants t where t.id = p_tenant and t.owner_user_id = (select auth.uid()));
$$;

-- Global dashboard role (owner/manager/staff). Used only for storage writes and tenant creation;
-- it is NOT an authorization boundary for tenant data.
create or replace function public.is_dashboard_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from email_whitelist w
    where lower(w.email) = lower((select auth.jwt() ->> 'email'))
      and w.is_active
      and lower(w.role) in ('owner','manager','staff','admin','team','member')
  );
$$;

-- Only logged-in users need these helpers (no anon policy calls them). They return facts about the
-- caller only, so exposing them as RPC is harmless, but keep the surface minimal anyway.
revoke all on function public.is_tenant_member(uuid, text[]) from public, anon, authenticated;
revoke all on function public.is_tenant_owner(uuid) from public, anon, authenticated;
revoke all on function public.is_dashboard_user() from public, anon, authenticated;
grant execute on function public.is_tenant_member(uuid, text[]) to authenticated;
grant execute on function public.is_tenant_owner(uuid) to authenticated;
grant execute on function public.is_dashboard_user() to authenticated;

create index if not exists idx_tenant_members_lookup on public.tenant_members (tenant_id, user_id, status);
create index if not exists idx_certificates_tenant on public.certificates (tenant_id);
create index if not exists idx_members_tenant on public.members (tenant_id);
create index if not exists idx_templates_tenant on public.templates (tenant_id);

-- ------------------------------------------------------------
-- BLOCK 2: email_whitelist - privileged columns are service-role only
-- ------------------------------------------------------------
-- SECURITY INVOKER on purpose. As SECURITY DEFINER, current_user would always be the function owner
-- (postgres) and the bypass below would let EVERY caller through (a bug found and fixed while testing).
create or replace function public.protect_whitelist_privileged() returns trigger
language plpgsql set search_path = public as $$
begin
  -- service_role (our API routes) and database admins may change anything
  if coalesce(auth.role(), '') = 'service_role' or current_user in ('postgres', 'supabase_admin') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.role := 'user';
    new.subscription := false;
    return new;
  end if;
  if new.role is distinct from old.role
     or new.subscription is distinct from old.subscription
     or new.is_active is distinct from old.is_active
     or new.email is distinct from old.email then
    raise exception 'privileged columns are read-only';
  end if;
  return new;
end $$;

drop trigger if exists trg_protect_whitelist_privileged on public.email_whitelist;
create trigger trg_protect_whitelist_privileged
  before insert or update on public.email_whitelist
  for each row execute function public.protect_whitelist_privileged();
revoke all on function public.protect_whitelist_privileged() from public, anon, authenticated;

alter table public.email_whitelist enable row level security;

drop policy if exists wl_self_read   on public.email_whitelist;
drop policy if exists wl_self_insert on public.email_whitelist;
drop policy if exists wl_self_update on public.email_whitelist;
-- On production also drop any older permissive policies shown by the audit, e.g.:
-- drop policy if exists "<name from audit>" on public.email_whitelist;

create policy wl_self_read on public.email_whitelist for select to authenticated
  using (lower(email) = lower((select auth.jwt() ->> 'email')));
create policy wl_self_insert on public.email_whitelist for insert to authenticated
  with check (lower(email) = lower((select auth.jwt() ->> 'email')));
create policy wl_self_update on public.email_whitelist for update to authenticated
  using (lower(email) = lower((select auth.jwt() ->> 'email')))
  with check (lower(email) = lower((select auth.jwt() ->> 'email')));

-- NOTE: the tenant members tab is served by /api/tenants/[tenantId]/members (service role), so it keeps
-- working. features/tenants/queries.ts getTenantMembers() would only see the caller's own profile
-- after this block, but it is currently unused (dead code).

-- ------------------------------------------------------------
-- BLOCK 3: certificates (and scores) - writes only by tenant members
-- ------------------------------------------------------------
alter table public.certificates enable row level security;

drop policy if exists "Public users can read public certificates"      on public.certificates;
drop policy if exists "Authenticated users can read all certificates"  on public.certificates;
drop policy if exists "Authenticated users can insert certificates"    on public.certificates;
drop policy if exists "Authenticated users can update certificates"    on public.certificates;
drop policy if exists "Authenticated users can delete certificates"    on public.certificates;
drop policy if exists cert_public_read   on public.certificates;
drop policy if exists cert_member_read   on public.certificates;
drop policy if exists cert_member_insert on public.certificates;
drop policy if exists cert_member_update on public.certificates;
drop policy if exists cert_member_delete on public.certificates;

create policy cert_public_read on public.certificates for select to anon, authenticated
  using (is_public);
create policy cert_member_read on public.certificates for select to authenticated
  using (public.is_tenant_member(tenant_id));
create policy cert_member_insert on public.certificates for insert to authenticated
  with check (public.is_tenant_member(tenant_id));
create policy cert_member_update on public.certificates for update to authenticated
  using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
create policy cert_member_delete on public.certificates for delete to authenticated
  using (public.is_tenant_member(tenant_id));

-- scores has no tenant_id: authorize through its template.
alter table public.scores enable row level security;
drop policy if exists "Authenticated users can read all scores"   on public.scores;
drop policy if exists "Authenticated users can insert scores"     on public.scores;
drop policy if exists "Authenticated users can update scores"     on public.scores;
drop policy if exists "Authenticated users can delete scores"     on public.scores;
drop policy if exists "Public users can read public scores"       on public.scores;
drop policy if exists scores_public_read on public.scores;
drop policy if exists scores_member_all  on public.scores;
create policy scores_public_read on public.scores for select to anon, authenticated using (is_public);
create policy scores_member_all on public.scores for all to authenticated
  using (exists (select 1 from public.templates t where t.id = scores.template_id and public.is_tenant_member(t.tenant_id)))
  with check (exists (select 1 from public.templates t where t.id = scores.template_id and public.is_tenant_member(t.tenant_id)));

-- ------------------------------------------------------------
-- BLOCK 4: members - personal data is no longer public
-- ------------------------------------------------------------
alter table public.members enable row level security;

drop policy if exists "Public users can read members" on public.members;
drop policy if exists members_public_read on public.members;
drop policy if exists members_tenant_all  on public.members;

-- Logged-out visitors may read only the columns shown on public certificate pages.
revoke select on public.members from anon;
grant  select (id, name, organization) on public.members to anon;
create policy members_public_read on public.members for select to anon using (true);

-- Logged-in users see member rows of their own tenants only (full columns).
create policy members_tenant_all on public.members for all to authenticated
  using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

-- Known trade-off: a logged-in visitor who is NOT a member of the certificate's tenant gets
-- members = null on public pages, so the code falls back to certificate.name and the
-- organization line is hidden. If that is not acceptable, expose a view instead (untested here;
-- verify PostgREST can embed it from certificates.member_id before switching CERT_SELECT_PUBLIC):
--   create view public.members_public as select id, name, organization from public.members;
--   grant select on public.members_public to anon, authenticated;
--   -- then use `members:members_public(id, name, organization)` in CERT_SELECT_PUBLIC.

-- ------------------------------------------------------------
-- BLOCK 5: tenants, tenant_members, tenant_invites, templates
-- ------------------------------------------------------------
alter table public.tenants        enable row level security;
alter table public.tenant_members enable row level security;
alter table public.tenant_invites enable row level security;
alter table public.templates      enable row level security;

-- On production first drop every older policy on these tables (names from audit query 1).

-- tenants: members read; any dashboard user may create their own; only the owner edits/deletes
drop policy if exists tenants_select on public.tenants;
drop policy if exists tenants_insert on public.tenants;
drop policy if exists tenants_update on public.tenants;
drop policy if exists tenants_delete on public.tenants;
create policy tenants_select on public.tenants for select to authenticated
  using (owner_user_id = (select auth.uid()) or public.is_tenant_member(id));
create policy tenants_insert on public.tenants for insert to authenticated
  with check (owner_user_id = (select auth.uid()) and public.is_dashboard_user());
create policy tenants_update on public.tenants for update to authenticated
  using (owner_user_id = (select auth.uid())) with check (owner_user_id = (select auth.uid()));
create policy tenants_delete on public.tenants for delete to authenticated
  using (owner_user_id = (select auth.uid()));

-- tenant_members: members see each other; owner/manager manage; only the tenant owner may grant "owner".
-- Joining through an invite is done by /api/tenants/invites/accept with the service role.
drop policy if exists tm_select on public.tenant_members;
drop policy if exists tm_insert on public.tenant_members;
drop policy if exists tm_update on public.tenant_members;
drop policy if exists tm_delete on public.tenant_members;
create policy tm_select on public.tenant_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_tenant_member(tenant_id));
create policy tm_insert on public.tenant_members for insert to authenticated
  with check (public.is_tenant_member(tenant_id, array['owner','manager'])
              and (role <> 'owner' or public.is_tenant_owner(tenant_id)));
create policy tm_update on public.tenant_members for update to authenticated
  using (public.is_tenant_member(tenant_id, array['owner','manager']))
  with check (public.is_tenant_member(tenant_id, array['owner','manager'])
              and (role <> 'owner' or public.is_tenant_owner(tenant_id)));
create policy tm_delete on public.tenant_members for delete to authenticated
  using (public.is_tenant_member(tenant_id, array['owner','manager']));

-- tenant_invites: owner/manager only (token lookup happens server-side)
drop policy if exists ti_all on public.tenant_invites;
create policy ti_all on public.tenant_invites for all to authenticated
  using (public.is_tenant_member(tenant_id, array['owner','manager']))
  with check (public.is_tenant_member(tenant_id, array['owner','manager']));

-- templates: readable by everyone (public certificate pages render them); written by tenant members
drop policy if exists "Public users can read templates" on public.templates;
drop policy if exists templates_public_read on public.templates;
drop policy if exists templates_member_write on public.templates;
create policy templates_public_read on public.templates for select to anon, authenticated using (true);
create policy templates_member_write on public.templates for all to authenticated
  using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));

-- ------------------------------------------------------------
-- BLOCK 6: users table (server writes only)
-- ------------------------------------------------------------
alter table public.users enable row level security;
drop policy if exists users_self_read on public.users;
create policy users_self_read on public.users for select to authenticated
  using (id = (select auth.uid()) or lower(email) = lower((select auth.jwt() ->> 'email')));

-- ============================================================
-- ROLLBACK (comment out before running; run per block as needed)
-- ============================================================
-- drop trigger  if exists trg_protect_whitelist_privileged on public.email_whitelist;
-- drop function if exists public.protect_whitelist_privileged();
-- drop policy if exists wl_self_read on public.email_whitelist;
-- drop policy if exists wl_self_insert on public.email_whitelist;
-- drop policy if exists wl_self_update on public.email_whitelist;
--
-- drop policy if exists cert_public_read   on public.certificates;
-- drop policy if exists cert_member_read   on public.certificates;
-- drop policy if exists cert_member_insert on public.certificates;
-- drop policy if exists cert_member_update on public.certificates;
-- drop policy if exists cert_member_delete on public.certificates;
-- create policy "Public users can read public certificates"     on public.certificates for select to anon, authenticated using (is_public = true);
-- create policy "Authenticated users can read all certificates" on public.certificates for select to authenticated using (true);
-- create policy "Authenticated users can insert certificates"   on public.certificates for insert to authenticated with check (true);
-- create policy "Authenticated users can update certificates"   on public.certificates for update to authenticated using (true) with check (true);
-- create policy "Authenticated users can delete certificates"   on public.certificates for delete to authenticated using (true);
--
-- drop policy if exists scores_public_read on public.scores;
-- drop policy if exists scores_member_all  on public.scores;
-- (re-create the policies from migrations/003_create_scores_table.sql)
--
-- drop policy if exists members_public_read on public.members;
-- drop policy if exists members_tenant_all  on public.members;
-- grant select on public.members to anon, authenticated;
-- create policy "Public users can read members" on public.members for select to anon, authenticated using (true);
--
-- drop policy if exists tenants_select on public.tenants;  drop policy if exists tenants_insert on public.tenants;
-- drop policy if exists tenants_update on public.tenants;  drop policy if exists tenants_delete on public.tenants;
-- drop policy if exists tm_select on public.tenant_members; drop policy if exists tm_insert on public.tenant_members;
-- drop policy if exists tm_update on public.tenant_members; drop policy if exists tm_delete on public.tenant_members;
-- drop policy if exists ti_all on public.tenant_invites;
-- drop policy if exists templates_public_read on public.templates; drop policy if exists templates_member_write on public.templates;
-- create policy "Public users can read templates" on public.templates for select to anon, authenticated using (true);
-- (then restore the policies you had before from the audit output, or disable RLS on the tables)
--
-- drop policy if exists users_self_read on public.users;
-- drop function if exists public.is_dashboard_user();
-- drop function if exists public.is_tenant_owner(uuid);
-- drop function if exists public.is_tenant_member(uuid, text[]);
