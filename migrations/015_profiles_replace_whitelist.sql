-- ============================================================
-- MIGRATION 015: profiles (replaces email_whitelist and users)
-- ============================================================
-- Tujuan: satu tabel profil per akun Supabase Auth, terikat ke auth.users lewat ID (bukan email).
-- Bergantung pada: 000..014 (membaca email_whitelist dan users untuk memindahkan data).
--
--   * Baris profil dibuat oleh database (trigger pada auth.users), bukan oleh aplikasi, jadi
--     registrasi tidak bisa lagi "akun jadi tapi profil gagal".
--   * role, subscription, is_active hanya bisa diubah service role: role `authenticated` hanya
--     punya SELECT pada baris miliknya sendiri. Tidak perlu trigger pelindung.
--   * Tabel lama TIDAK dihapus di sini. Hapus lewat 016 setelah aplikasi baru berjalan dan
--     data diverifikasi.
--
-- URUTAN PRODUCTION
--   1. Backup:  pg_dump "$DB_URL" -Fc -f certify_$(date +%F).dump
--   2. Jalankan file ini (satu transaksi; gagal = tidak ada yang berubah).
--   3. Segera deploy kode aplikasi yang membaca `profiles` (jendela antara 2 dan 3 sebaiknya singkat).
--   4. Verifikasi (kueri di bagian bawah), uji login + register + generate sertifikat.
--   5. Baru jalankan 016.
--
-- CATATAN: baris whitelist yang emailnya belum punya akun Auth tidak dipindahkan (tidak ada ID
-- untuk dikaitkan). Cek dengan kueri "pre-check" di bawah; setelah orangnya mendaftar, beri role
-- dengan `npm run user:role -- <email> <role>`.
-- Idempotent.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. Tabel
-- ------------------------------------------------------------
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null,
  full_name     text not null default '',
  username      varchar(50),
  gender        varchar(20) check (gender in ('male','female','other','prefer_not_to_say')),
  avatar_url    text,
  organization  varchar(100),
  phone         varchar(20),
  role          text not null default 'user' check (role in ('owner','manager','staff','user')),
  subscription  boolean not null default false,
  is_active     boolean not null default true,
  auth_provider text not null default 'email' check (auth_provider in ('email','google','github')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index if not exists uq_profiles_username on public.profiles (lower(username)) where username is not null;
create index if not exists idx_profiles_email on public.profiles (lower(email));

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- 2. Pindahkan data (email_whitelist + users -> profiles)
-- ------------------------------------------------------------
-- Role lama dipetakan seperti normalizeRole() di kode: admin->owner, team/member->manager, public->user.
-- Prioritas sama dengan kode lama: whitelist, lalu users, lalu 'user'.
insert into public.profiles (id, email, full_name, username, gender, avatar_url, organization, phone,
                             role, subscription, is_active, auth_provider, created_at)
select id, email, full_name,
       case when rn = 1 then username end,
       gender, avatar_url, organization, phone, role, subscription, is_active, auth_provider, created_at
from (
  select u.id,
         lower(u.email) as email,
         left(coalesce(nullif(w.full_name, ''), nullif(pu.full_name, ''),
                       nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(u.email, '@', 1)), 100) as full_name,
         coalesce(w.username, pu.username) as username,
         row_number() over (
           partition by lower(coalesce(w.username, pu.username))
           order by (w.username is not null) desc, u.created_at, u.id
         ) as rn,
         coalesce(w.gender, pu.gender) as gender,
         coalesce(w.avatar_url, pu.avatar_url) as avatar_url,
         coalesce(w.organization, pu.organization) as organization,
         coalesce(w.phone, pu.phone) as phone,
         case lower(coalesce(w.role, pu.role, 'user'))
           when 'owner' then 'owner'   when 'admin' then 'owner'
           when 'manager' then 'manager' when 'team' then 'manager' when 'member' then 'manager'
           when 'staff' then 'staff'
           else 'user'
         end as role,
         coalesce(w.subscription, false) as subscription,
         coalesce(w.is_active, true) as is_active,
         case when coalesce(w.auth_provider, pu.auth_provider) in ('google', 'github')
              then coalesce(w.auth_provider, pu.auth_provider) else 'email' end as auth_provider,
         coalesce(u.created_at, now()) as created_at
  from auth.users u
  left join public.email_whitelist w on lower(w.email) = lower(u.email)
  left join public.users pu on pu.id = u.id
  where u.email is not null
) src
on conflict (id) do nothing;

-- ------------------------------------------------------------
-- 3. Profil otomatis untuk akun baru
-- ------------------------------------------------------------
-- raw_user_meta_data dikirim oleh client saat signUp, jadi TIDAK PERNAH dipakai untuk role.
-- Hanya nama (dipotong) dan avatar (wajib https) yang diambil. Trigger tidak boleh menggagalkan
-- signUp: bila error, akun tetap jadi dan API membuat profilnya saat request pertama.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_avatar text := nullif(coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'), '');
  v_provider text := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
begin
  insert into public.profiles (id, email, full_name, avatar_url, auth_provider)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    left(coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), nullif(new.raw_user_meta_data ->> 'name', ''),
                  split_part(coalesce(new.email, ''), '@', 1)), 100),
    case when v_avatar ~ '^https://' and length(v_avatar) <= 2048 then v_avatar end,
    case when v_provider in ('google', 'github') then v_provider else 'email' end
  )
  on conflict (id) do nothing;
  return new;
exception when others then
  raise warning 'handle_new_user failed for %: %', new.id, sqlerrm;
  return new;
end $$;

create or replace function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = lower(coalesce(new.email, '')) where id = new.id;
  return new;
end $$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_user_email_change() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- ------------------------------------------------------------
-- 4. Hak akses dan RLS
-- ------------------------------------------------------------
alter table public.profiles enable row level security;

-- Tulis hanya lewat server (service role). Login biasa hanya boleh MEMBACA barisnya sendiri;
-- tidak ada grant INSERT/UPDATE/DELETE, jadi role/subscription/is_active tidak bisa diubah dari browser.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;

drop policy if exists profiles_self_read on public.profiles;
create policy profiles_self_read on public.profiles for select to authenticated
  using (id = (select auth.uid()));

-- ------------------------------------------------------------
-- 5. Fungsi bantu: peran dashboard dibaca dari profiles berdasarkan ID, bukan email
-- ------------------------------------------------------------
create or replace function public.is_dashboard_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active
      and p.role in ('owner','manager','staff')
  );
$$;
revoke all on function public.is_dashboard_user() from public, anon, authenticated;
grant execute on function public.is_dashboard_user() to authenticated;

commit;

-- ============================================================
-- PRE-CHECK (jalankan SEBELUM migrasi): baris whitelist yang tidak punya akun Auth
-- ============================================================
-- select w.email, w.role, w.subscription
--   from public.email_whitelist w
--   left join auth.users u on lower(u.email) = lower(w.email)
--  where u.id is null and (w.role not in ('user','public') or w.subscription);

-- ============================================================
-- VERIFIKASI (jalankan SETELAH migrasi)
-- ============================================================
-- select (select count(*) from auth.users) as akun, (select count(*) from public.profiles) as profil;  -- harus sama
-- select role, subscription, count(*) from public.profiles group by 1, 2 order by 3 desc;
-- -- Role harus sama dengan sebelumnya:
-- select u.email, w.role as role_lama, p.role as role_baru
--   from auth.users u join public.profiles p on p.id = u.id
--   left join public.email_whitelist w on lower(w.email) = lower(u.email)
--  where p.role <> coalesce(case lower(w.role) when 'admin' then 'owner' when 'team' then 'manager'
--                           when 'member' then 'manager' when 'public' then 'user' else lower(w.role) end, p.role);

-- ============================================================
-- ROLLBACK (tabel lama masih utuh, jadi cukup kembalikan fungsi dan hapus yang baru)
-- ============================================================
-- begin;
-- drop trigger if exists on_auth_user_created on auth.users;
-- drop trigger if exists on_auth_user_email_changed on auth.users;
-- drop function if exists public.handle_new_user();
-- drop function if exists public.handle_user_email_change();
-- create or replace function public.is_dashboard_user() returns boolean
-- language sql stable security definer set search_path = public as $$
--   select exists (
--     select 1 from email_whitelist w
--     where lower(w.email) = lower((select auth.jwt() ->> 'email'))
--       and w.is_active
--       and lower(w.role) in ('owner','manager','staff','admin','team','member')
--   );
-- $$;
-- drop table if exists public.profiles;
-- commit;
-- (lalu deploy ulang kode versi sebelumnya)
