-- ============================================================
-- MIGRATION 017: owner becomes a tenant member automatically
-- ============================================================
-- Tujuan: tenant yang baru dibuat langsung punya baris `tenant_members` (role owner) untuk pembuatnya.
-- Tanpa baris itu UI menganggap pembuat tenant tidak punya peran di tenant (tombol Generate nonaktif,
-- daftar anggota kosong), karena getCurrentUserTenantRole() hanya membaca tenant_members.
-- Bergantung pada: 000, 009. Idempotent.
-- ============================================================

begin;

create or replace function public.handle_new_tenant() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.tenant_members (tenant_id, user_id, role, status)
  values (new.id, new.owner_user_id, 'owner', 'active')
  on conflict (tenant_id, user_id) do nothing;
  return new;
end $$;

revoke all on function public.handle_new_tenant() from public, anon, authenticated;

drop trigger if exists on_tenant_created on public.tenants;
create trigger on_tenant_created after insert on public.tenants
  for each row execute function public.handle_new_tenant();

-- Tenant yang sudah ada tanpa baris anggota pemiliknya
insert into public.tenant_members (tenant_id, user_id, role, status)
select t.id, t.owner_user_id, 'owner', 'active'
from public.tenants t
where not exists (
  select 1 from public.tenant_members m where m.tenant_id = t.id and m.user_id = t.owner_user_id
)
on conflict (tenant_id, user_id) do nothing;

commit;

-- ROLLBACK
-- drop trigger if exists on_tenant_created on public.tenants;
-- drop function if exists public.handle_new_tenant();
