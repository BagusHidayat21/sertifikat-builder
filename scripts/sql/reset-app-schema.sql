-- ============================================================
-- RESET skema aplikasi Certify, lalu pasang ulang dengan migrations/full_schema.sql
-- ============================================================
-- MENGHAPUS PERMANEN semua tabel Certify beserta isinya (certificates, templates, members, tenants,
-- profiles, email_whitelist, users, ...), fungsi, dan policy storage-nya. Gunakan HANYA di database
-- yang masih kosong / boleh dibuang (mis. project uji). Jangan di production yang berisi data:
-- di sana pakai migrasi bernomor (015, 016).
-- Tidak menyentuh schema auth, storage (bucket dan file), maupun extensions.
-- Urutan: jalankan file ini, lalu migrations/full_schema.sql.
-- ============================================================
begin;
drop table if exists
  public.certificate_render_data, public.certificate_counters, public.scores, public.certificates,
  public.templates, public.members, public.tenant_invites, public.tenant_members, public.tenants,
  public.email_whitelist, public.users, public.profiles
  cascade;
drop function if exists public.next_certificate_seq(text) cascade;
drop function if exists public.protect_whitelist_privileged() cascade;
drop function if exists public.update_email_whitelist_updated_at() cascade;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.handle_user_email_change() cascade;
drop function if exists public.is_dashboard_user() cascade;
drop function if exists public.is_tenant_owner(uuid) cascade;
drop function if exists public.is_tenant_member(uuid, text[]) cascade;
drop function if exists public.set_updated_at() cascade;
drop policy if exists storage_templates_dashboard on storage.objects;
drop policy if exists storage_tenants_dashboard   on storage.objects;
drop policy if exists storage_profile_auth        on storage.objects;
drop policy if exists storage_certificates_delete on storage.objects;
commit;
