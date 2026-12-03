-- ============================================================
-- ONE-TIME: move an existing Certify database to the supabase/migrations baseline, keeping data.
-- ============================================================
-- For a database built from the old migrations/ folder (full_schema.sql, i.e. 000 + 009..017).
-- After it, the database is identical to a fresh `supabase db reset` of supabase/migrations
-- (verified with a schema dump diff), and the 8 baseline versions are marked as applied with
-- `supabase migration repair`. Full procedure: docs/DATABASE.md §5.
--
-- What changes besides naming:
--   - table public.scores is dropped (unused; the script stops if it has rows)
--   - templates.score_thumbnail_path and templates.use_check_number are dropped (unused)
--   - tenant_id becomes NOT NULL on members, templates, certificates, certificate_render_data
--   - status checks on tenant_members and tenant_invites
--   - anon may read members only when they have a public certificate (was: every member)
--   - anon/authenticated lose the table privileges Supabase granted by default; each table gets
--     exactly the grants it needs (see supabase/migrations)
--   - RLS helpers and trigger functions move to schema `private` (not callable as RPC)
--
-- Run it as postgres, in ONE transaction (it is one), after a full backup. Delete this file once
-- production has adopted the baseline.
-- ============================================================

begin;

do $$
begin
  if to_regnamespace('private') is not null then
    raise exception 'schema private already exists: this database already uses the new baseline';
  end if;
  if to_regprocedure('public.is_tenant_member(uuid, text[])') is null then
    raise exception 'public.is_tenant_member not found: this is not the old Certify schema';
  end if;
  if exists (select 1 from public.scores) then
    raise exception 'public.scores has rows: export them first, this script drops the table';
  end if;
  if exists (select 1 from public.members where tenant_id is null)
     or exists (select 1 from public.templates where tenant_id is null)
     or exists (select 1 from public.certificates where tenant_id is null)
     or exists (select 1 from public.certificate_render_data where tenant_id is null) then
    raise exception 'rows without tenant_id exist: assign or delete them first';
  end if;
  if exists (select 1 from public.tenant_members where status not in ('active', 'inactive')) then
    raise exception 'tenant_members.status has values other than active/inactive';
  end if;
  if exists (select 1 from public.tenant_invites where status not in ('pending', 'active', 'revoked')) then
    raise exception 'tenant_invites.status has values other than pending/active/revoked';
  end if;
end $$;

-- ------------------------------------------------------------
-- 1. Old policies, triggers and functions
-- ------------------------------------------------------------
drop policy profiles_self_read on public.profiles;
drop policy tenants_select on public.tenants;
drop policy tenants_insert on public.tenants;
drop policy tenants_update on public.tenants;
drop policy tenants_delete on public.tenants;
drop policy tm_select on public.tenant_members;
drop policy tm_insert on public.tenant_members;
drop policy tm_update on public.tenant_members;
drop policy tm_delete on public.tenant_members;
drop policy ti_all on public.tenant_invites;
drop policy members_public_read on public.members;
drop policy members_tenant_all on public.members;
drop policy templates_public_read on public.templates;
drop policy templates_insert on public.templates;
drop policy templates_update on public.templates;
drop policy templates_delete on public.templates;
drop policy cert_read_anon on public.certificates;
drop policy cert_read_auth on public.certificates;
drop policy cert_member_insert on public.certificates;
drop policy cert_member_update on public.certificates;
drop policy cert_member_delete on public.certificates;
drop policy crd_select on public.certificate_render_data;
drop policy crd_insert on public.certificate_render_data;
drop policy crd_update on public.certificate_render_data;
drop policy crd_delete on public.certificate_render_data;
drop policy storage_templates_dashboard on storage.objects;
drop policy storage_tenants_dashboard on storage.objects;
drop policy storage_profile_auth on storage.objects;
drop policy storage_certificates_delete on storage.objects;

drop trigger on_auth_user_created on auth.users;
drop trigger on_auth_user_email_changed on auth.users;
drop trigger on_tenant_created on public.tenants;
drop trigger trg_profiles_updated_at on public.profiles;
drop trigger trg_tenants_updated_at on public.tenants;
drop trigger trg_members_updated_at on public.members;
drop trigger trg_templates_updated_at on public.templates;
drop trigger trg_certificates_updated_at on public.certificates;
drop trigger certificate_render_data_set_updated_at on public.certificate_render_data;

drop table public.scores; -- unused; its policies use the old helpers below

drop function public.handle_new_user();
drop function public.handle_user_email_change();
drop function public.handle_new_tenant();
drop function public.next_certificate_seq(text);
drop function public.is_tenant_member(uuid, text[]);
drop function public.is_tenant_owner(uuid);
drop function public.is_dashboard_user();

-- ------------------------------------------------------------
-- 2. Unused objects, constraints, index names
-- ------------------------------------------------------------
drop function public.set_updated_at();

alter table public.templates drop column score_thumbnail_path, drop column use_check_number;

alter table public.members alter column tenant_id set not null;
alter table public.templates alter column tenant_id set not null;
alter table public.certificates alter column tenant_id set not null;
alter table public.certificate_render_data alter column tenant_id set not null;

alter table public.tenant_members
  add constraint tenant_members_status_check check (status in ('active', 'inactive'));
alter table public.tenant_invites
  add constraint tenant_invites_status_check check (status in ('pending', 'active', 'revoked'));

drop index public.idx_tenant_members_lookup;          -- covered by unique (tenant_id, user_id)
drop index public.idx_templates_is_layout_configured; -- boolean, never selective
drop index public.idx_certificates_check_number;      -- covered by the unique partial index
drop index public.idx_certificates_public_id;         -- covered by the unique constraint

alter index public.uq_profiles_username             rename to profiles_username_key;
alter index public.idx_profiles_email               rename to profiles_email_idx;
alter index public.idx_tenants_owner                rename to tenants_owner_user_id_idx;
alter index public.idx_tenants_slug                 rename to tenants_slug_idx;
alter index public.idx_tenant_members_user          rename to tenant_members_user_id_idx;
alter index public.idx_tenant_invites_tenant        rename to tenant_invites_tenant_id_idx;
alter index public.idx_tenant_invites_invited_by    rename to tenant_invites_invited_by_user_id_idx;
alter index public.idx_tenant_invites_created_by    rename to tenant_invites_created_by_user_id_idx;
alter index public.idx_members_tenant               rename to members_tenant_id_idx;
alter index public.idx_members_email                rename to members_email_idx;
alter index public.idx_templates_tenant             rename to templates_tenant_id_idx;
alter index public.idx_templates_layout_updated_by  rename to templates_layout_config_updated_by_idx;
alter index public.uq_certificates_check_number     rename to certificates_check_number_key;
alter index public.idx_certificates_tenant          rename to certificates_tenant_id_idx;
alter index public.idx_certificates_template        rename to certificates_template_id_idx;
alter index public.idx_certificates_member          rename to certificates_member_id_idx;
alter index public.idx_certificates_created_by      rename to certificates_created_by_idx;
alter index public.idx_certificates_created_at      rename to certificates_created_at_idx;
alter index public.idx_certificates_name            rename to certificates_name_idx;
alter index public.certificate_render_data_tenant_idx rename to certificate_render_data_tenant_id_idx;

-- ------------------------------------------------------------
-- 3. Foundation (= 20261202101818_foundation.sql)
-- ------------------------------------------------------------
create schema private;
comment on schema private is
  'Internal helpers (RLS checks, trigger functions). Not exposed through the Data API.';
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres in schema private revoke all on functions from anon, authenticated;

create function private.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;
comment on function private.set_updated_at() is 'BEFORE UPDATE trigger: sets updated_at to now().';
revoke all on function private.set_updated_at() from public;

-- ------------------------------------------------------------
-- 4. Functions and triggers (= the baseline migrations)
-- ------------------------------------------------------------
create function private.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_avatar   text := nullif(coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'), '');
  v_provider text := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
begin
  insert into public.profiles (id, email, full_name, avatar_url, auth_provider)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    left(coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''),
                  nullif(new.raw_user_meta_data ->> 'name', ''),
                  split_part(coalesce(new.email, ''), '@', 1)), 100),
    case when v_avatar ~ '^https://' and length(v_avatar) <= 2048 then v_avatar end,
    case when v_provider in ('google', 'github') then v_provider else 'email' end
  )
  on conflict (id) do nothing;
  return new;
exception when others then
  raise warning 'handle_new_user failed for %: %', new.id, sqlerrm;
  return new;
end
$$;

create function private.handle_user_email_change() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = lower(coalesce(new.email, '')) where id = new.id;
  return new;
end
$$;

revoke all on function private.handle_new_user() from public;
revoke all on function private.handle_user_email_change() from public;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

create function private.is_dashboard_user() returns boolean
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
      and p.role in ('owner', 'manager', 'staff')
  );
$$;
revoke all on function private.is_dashboard_user() from public;
grant execute on function private.is_dashboard_user() to authenticated;

create function private.is_tenant_member(
  p_tenant uuid,
  p_roles  text[] default array['owner', 'manager', 'staff']
) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
           select 1 from public.tenants t
           where t.id = p_tenant and t.owner_user_id = (select auth.uid())
         )
      or exists (
           select 1 from public.tenant_members m
           where m.tenant_id = p_tenant
             and m.user_id = (select auth.uid())
             and m.status = 'active'
             and m.role = any (p_roles)
         );
$$;
comment on function private.is_tenant_member(uuid, text[]) is
  'True when the caller owns the tenant or is an active member with one of p_roles.';

create function private.is_tenant_owner(p_tenant uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tenants t
    where t.id = p_tenant and t.owner_user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_tenant_member(uuid, text[]) from public;
revoke all on function private.is_tenant_owner(uuid) from public;
grant execute on function private.is_tenant_member(uuid, text[]) to authenticated;
grant execute on function private.is_tenant_owner(uuid) to authenticated;

create function private.handle_new_tenant() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.tenant_members (tenant_id, user_id, role, status)
  values (new.id, new.owner_user_id, 'owner', 'active')
  on conflict (tenant_id, user_id) do nothing;
  return new;
end
$$;
revoke all on function private.handle_new_tenant() from public;

create trigger on_tenant_created
  after insert on public.tenants
  for each row execute function private.handle_new_tenant();

create function public.next_certificate_seq(p_scope text) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v integer;
begin
  if not private.is_dashboard_user() then
    raise exception 'not allowed to issue certificate numbers' using errcode = '42501';
  end if;
  if p_scope is null or length(p_scope) = 0 or length(p_scope) > 100 then
    raise exception 'invalid counter scope' using errcode = '22023';
  end if;
  insert into public.certificate_counters as c (scope, last_value) values (p_scope, 1)
  on conflict (scope) do update set last_value = c.last_value + 1, updated_at = now()
  returning c.last_value into v;
  return v;
end
$$;
comment on function public.next_certificate_seq(text) is
  'RPC: next number of a counter scope. Dashboard users only.';
revoke all on function public.next_certificate_seq(text) from public;
grant execute on function public.next_certificate_seq(text) to authenticated;

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger tenants_set_updated_at before update on public.tenants
  for each row execute function private.set_updated_at();
create trigger members_set_updated_at before update on public.members
  for each row execute function private.set_updated_at();
create trigger templates_set_updated_at before update on public.templates
  for each row execute function private.set_updated_at();
create trigger certificates_set_updated_at before update on public.certificates
  for each row execute function private.set_updated_at();
create trigger certificate_render_data_set_updated_at before update on public.certificate_render_data
  for each row execute function private.set_updated_at();

-- ------------------------------------------------------------
-- 5. Grants: start from nothing, then exactly what the baseline grants
-- ------------------------------------------------------------
revoke all on
  public.profiles, public.tenants, public.tenant_members, public.tenant_invites, public.members,
  public.templates, public.certificates, public.certificate_counters, public.certificate_render_data
  from anon, authenticated;

grant select on public.profiles to authenticated;
grant select, insert, update, delete
  on public.tenants, public.tenant_members, public.tenant_invites, public.members,
     public.templates, public.certificates, public.certificate_render_data
  to authenticated;
grant select on public.certificates, public.templates to anon;
grant select (id, name, organization) on public.members to anon;

-- ------------------------------------------------------------
-- 6. Policies (= the baseline migrations)
-- ------------------------------------------------------------
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy tenants_select_member on public.tenants
  for select to authenticated
  using (owner_user_id = (select auth.uid()) or private.is_tenant_member(id));
create policy tenants_insert_dashboard_user on public.tenants
  for insert to authenticated
  with check (owner_user_id = (select auth.uid()) and private.is_dashboard_user());
create policy tenants_update_owner on public.tenants
  for update to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));
create policy tenants_delete_owner on public.tenants
  for delete to authenticated
  using (owner_user_id = (select auth.uid()));

create policy tenant_members_select_member on public.tenant_members
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_tenant_member(tenant_id));
create policy tenant_members_insert_manager on public.tenant_members
  for insert to authenticated
  with check (private.is_tenant_member(tenant_id, array['owner', 'manager'])
              and (role <> 'owner' or private.is_tenant_owner(tenant_id)));
create policy tenant_members_update_manager on public.tenant_members
  for update to authenticated
  using (private.is_tenant_member(tenant_id, array['owner', 'manager']))
  with check (private.is_tenant_member(tenant_id, array['owner', 'manager'])
              and (role <> 'owner' or private.is_tenant_owner(tenant_id)));
create policy tenant_members_delete_manager on public.tenant_members
  for delete to authenticated
  using (private.is_tenant_member(tenant_id, array['owner', 'manager']));

create policy tenant_invites_all_manager on public.tenant_invites
  for all to authenticated
  using (private.is_tenant_member(tenant_id, array['owner', 'manager']))
  with check (private.is_tenant_member(tenant_id, array['owner', 'manager']));

create policy members_all_tenant_member on public.members
  for all to authenticated
  using (private.is_tenant_member(tenant_id))
  with check (private.is_tenant_member(tenant_id));

create policy templates_insert_tenant_member on public.templates
  for insert to authenticated
  with check (private.is_tenant_member(tenant_id));
create policy templates_update_tenant_member on public.templates
  for update to authenticated
  using (private.is_tenant_member(tenant_id))
  with check (private.is_tenant_member(tenant_id));
create policy templates_delete_tenant_member on public.templates
  for delete to authenticated
  using (private.is_tenant_member(tenant_id));

create policy certificates_select_public_or_member on public.certificates
  for select to authenticated
  using (is_public or private.is_tenant_member(tenant_id));
create policy certificates_insert_tenant_member on public.certificates
  for insert to authenticated
  with check (private.is_tenant_member(tenant_id));
create policy certificates_update_tenant_member on public.certificates
  for update to authenticated
  using (private.is_tenant_member(tenant_id))
  with check (private.is_tenant_member(tenant_id));
create policy certificates_delete_tenant_member on public.certificates
  for delete to authenticated
  using (private.is_tenant_member(tenant_id));

create policy certificate_render_data_all_tenant_member on public.certificate_render_data
  for all to authenticated
  using (private.is_tenant_member(tenant_id))
  with check (private.is_tenant_member(tenant_id));

create policy storage_templates_all_dashboard_user on storage.objects
  for all to authenticated
  using (bucket_id = 'templates' and private.is_dashboard_user())
  with check (bucket_id = 'templates' and private.is_dashboard_user());
create policy storage_tenants_all_dashboard_user on storage.objects
  for all to authenticated
  using (bucket_id = 'tenants' and private.is_dashboard_user())
  with check (bucket_id = 'tenants' and private.is_dashboard_user());
create policy storage_profile_all_authenticated on storage.objects
  for all to authenticated
  using (bucket_id = 'profile')
  with check (bucket_id = 'profile');
create policy storage_certificates_delete_dashboard_user on storage.objects
  for delete to authenticated
  using (bucket_id = 'certificates' and private.is_dashboard_user());

create policy certificates_select_public on public.certificates
  for select to anon
  using (is_public);
create policy templates_select_all on public.templates
  for select to anon, authenticated
  using (true);
create policy members_select_with_public_certificate on public.members
  for select to anon
  using (exists (
    select 1 from public.certificates c
    where c.member_id = members.id and c.is_public
  ));

-- ------------------------------------------------------------
-- 7. Documentation comments (= the baseline migrations)
-- ------------------------------------------------------------
comment on table public.profiles is
  'One row per auth.users account. Created by private.handle_new_user(); written by the server only.';
comment on column public.profiles.role is
  'Global dashboard role. Not a tenant permission: tenant access comes from tenant_members.';
comment on column public.profiles.subscription is 'Paid or demo subscription active.';
comment on column public.profiles.is_active is 'false = account disabled; the API answers 403.';
comment on column public.profiles.email is 'Lower-cased copy of auth.users.email, kept in sync by a trigger.';
comment on table public.tenants is 'Organization that owns templates, members and certificates.';
comment on column public.tenants.owner_user_id is 'Creator; always also an owner row in tenant_members.';
comment on table public.tenant_members is 'Who may work in a tenant, and with which tenant role.';
comment on table public.tenant_invites is
  'Reusable invite links. Accepted through /api/tenants/invites/accept (service role); never grants owner.';
comment on table public.members is 'Certificate recipients of a tenant. Personal data: tenant members only.';
comment on table public.templates is 'Certificate designs. status becomes ready once the layout is saved.';
comment on column public.templates.is_dual_template is
  'Two sides: certificate (image_path) and score sheet (preview_image_path).';
comment on column public.templates.layout_config is
  'Layers (text/photo/QR), fonts, canvas size, numbering and pdfBackground. Shape: src/types/template-layout.ts.';
comment on table public.certificates is
  'Issued certificates. Rows with is_public = true are readable by anyone (verification pages).';
comment on column public.certificates.certificate_no is
  'Human number, may contain "/" (route /cek/[...certificate_no]). Issued via next_certificate_seq().';
comment on column public.certificates.check_number is 'Optional short number for /cek/<check_number>; unique when set.';
comment on column public.certificates.xid is 'Short id for /c/<xid> links.';
comment on column public.certificates.public_id is 'Public id for /c/redirect/<public_id> links.';
comment on column public.certificates.pdf_url is 'Vector PDF in the certificates bucket, when the template has pdfBackground.';
comment on table public.certificate_counters is
  'Numbering counters. No policy on purpose: only next_certificate_seq() touches this table.';
comment on table public.certificate_render_data is
  'Inputs a certificate was rendered from. Shape: src/features/certificates/render-data.ts.';

commit;
