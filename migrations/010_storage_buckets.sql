-- ============================================================
-- MIGRATION 010: Storage buckets and policies
-- ============================================================
-- All four buckets are PUBLIC for reading by URL (images shown on public certificate pages), but
-- listing and writing are restricted. Files are named by the app, not by user id, so policies are
-- per bucket (like scripts/sql/fix-profile-storage-policy.sql did for "profile").
--
--   templates     template designs, thumbnails, photo layers     writes: dashboard users
--   certificates  generated PNG/WebP                             writes: server only (/api/upload-to-storage,
--                                                                 service role); dashboard users may delete
--   profile       user avatars                                   writes: any logged-in user
--   tenants       tenant logo and cover                          writes: dashboard users
-- Idempotent; safe to re-run.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('templates',    'templates',    true, 15728640, array['image/png','image/jpeg','image/webp']),
  ('certificates', 'certificates', true, 15728640, array['image/png','image/jpeg','image/webp']),
  ('profile',      'profile',      true,  5242880, array['image/png','image/jpeg','image/webp']),
  ('tenants',      'tenants',      true,  5242880, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists storage_templates_dashboard on storage.objects;
drop policy if exists storage_tenants_dashboard   on storage.objects;
drop policy if exists storage_profile_auth        on storage.objects;
drop policy if exists storage_certificates_delete on storage.objects;

-- select is needed for upsert uploads and remove(); it is limited to the same users who may write
create policy storage_templates_dashboard on storage.objects for all to authenticated
  using (bucket_id = 'templates' and public.is_dashboard_user())
  with check (bucket_id = 'templates' and public.is_dashboard_user());

create policy storage_tenants_dashboard on storage.objects for all to authenticated
  using (bucket_id = 'tenants' and public.is_dashboard_user())
  with check (bucket_id = 'tenants' and public.is_dashboard_user());

create policy storage_profile_auth on storage.objects for all to authenticated
  using (bucket_id = 'profile') with check (bucket_id = 'profile');

create policy storage_certificates_delete on storage.objects for delete to authenticated
  using (bucket_id = 'certificates' and public.is_dashboard_user());

-- ROLLBACK
-- drop policy if exists storage_templates_dashboard on storage.objects;
-- drop policy if exists storage_tenants_dashboard   on storage.objects;
-- drop policy if exists storage_profile_auth        on storage.objects;
-- drop policy if exists storage_certificates_delete on storage.objects;
