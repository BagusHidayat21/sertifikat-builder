-- ============================================================
-- MIGRATION 011 (OPTIONAL): RLS performance polish suggested by the Supabase advisor
-- ============================================================
-- Behavior is identical to migration 009; only the SHAPE of some policies changes:
--   * auth.jwt() is evaluated once per statement instead of once per row (lint 0003)
--   * one permissive SELECT policy per role and table instead of two (lint 0006)
-- Not needed for correctness and irrelevant on small tables. Contains `drop policy`, so apply it
-- from the SQL Editor (tooling that asks for confirmation on destructive statements will refuse it).
-- Run AFTER 009. Idempotent.
-- ============================================================

drop policy if exists wl_self_read   on public.email_whitelist;
drop policy if exists wl_self_insert on public.email_whitelist;
drop policy if exists wl_self_update on public.email_whitelist;
create policy wl_self_read on public.email_whitelist for select to authenticated
  using (lower(email) = lower(((select auth.jwt()) ->> 'email')));
create policy wl_self_insert on public.email_whitelist for insert to authenticated
  with check (lower(email) = lower(((select auth.jwt()) ->> 'email')));
create policy wl_self_update on public.email_whitelist for update to authenticated
  using (lower(email) = lower(((select auth.jwt()) ->> 'email')))
  with check (lower(email) = lower(((select auth.jwt()) ->> 'email')));

drop policy if exists users_self_read on public.users;
create policy users_self_read on public.users for select to authenticated
  using (id = (select auth.uid()) or lower(email) = lower(((select auth.jwt()) ->> 'email')));

-- certificates: public rows for everyone, other rows for tenant members
drop policy if exists cert_public_read on public.certificates;
drop policy if exists cert_member_read on public.certificates;
drop policy if exists cert_read_anon   on public.certificates;
drop policy if exists cert_read_auth   on public.certificates;
create policy cert_read_anon on public.certificates for select to anon using (is_public);
create policy cert_read_auth on public.certificates for select to authenticated
  using (is_public or public.is_tenant_member(tenant_id));

-- templates: split the FOR ALL policy so SELECT is covered only by templates_public_read
drop policy if exists templates_member_write on public.templates;
drop policy if exists templates_insert on public.templates;
drop policy if exists templates_update on public.templates;
drop policy if exists templates_delete on public.templates;
create policy templates_insert on public.templates for insert to authenticated
  with check (public.is_tenant_member(tenant_id));
create policy templates_update on public.templates for update to authenticated
  using (public.is_tenant_member(tenant_id)) with check (public.is_tenant_member(tenant_id));
create policy templates_delete on public.templates for delete to authenticated
  using (public.is_tenant_member(tenant_id));

-- scores
drop policy if exists scores_public_read on public.scores;
drop policy if exists scores_member_all  on public.scores;
drop policy if exists scores_read_anon on public.scores;
drop policy if exists scores_read_auth on public.scores;
drop policy if exists scores_insert on public.scores;
drop policy if exists scores_update on public.scores;
drop policy if exists scores_delete on public.scores;
create policy scores_read_anon on public.scores for select to anon using (is_public);
create policy scores_read_auth on public.scores for select to authenticated
  using (is_public or exists (select 1 from public.templates t where t.id = scores.template_id and public.is_tenant_member(t.tenant_id)));
create policy scores_insert on public.scores for insert to authenticated
  with check (exists (select 1 from public.templates t where t.id = scores.template_id and public.is_tenant_member(t.tenant_id)));
create policy scores_update on public.scores for update to authenticated
  using (exists (select 1 from public.templates t where t.id = scores.template_id and public.is_tenant_member(t.tenant_id)))
  with check (exists (select 1 from public.templates t where t.id = scores.template_id and public.is_tenant_member(t.tenant_id)));
create policy scores_delete on public.scores for delete to authenticated
  using (exists (select 1 from public.templates t where t.id = scores.template_id and public.is_tenant_member(t.tenant_id)));

-- Optional: cover foreign keys flagged by the advisor
create index if not exists idx_certificates_created_by on public.certificates (created_by);
create index if not exists idx_templates_layout_updated_by on public.templates (layout_config_updated_by);
create index if not exists idx_tenant_invites_created_by on public.tenant_invites (created_by_user_id);
create index if not exists idx_tenant_invites_invited_by on public.tenant_invites (invited_by_user_id);
