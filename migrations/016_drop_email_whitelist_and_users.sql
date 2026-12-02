-- ============================================================
-- MIGRATION 016: hapus email_whitelist dan users (sudah digantikan profiles)
-- ============================================================
-- Tujuan: membuang tabel lama setelah 015 dijalankan, aplikasi baru ter-deploy, dan data diverifikasi.
-- Bergantung pada: 015.
--
-- HAPUS DATA PERMANEN. Jalankan hanya bila:
--   1. 015 sudah berjalan dan kode yang membaca `profiles` sudah live,
--   2. login, registrasi, edit profil, dan generate sertifikat sudah diuji,
--   3. ada backup:  pg_dump "$DB_URL" -Fc -f certify_$(date +%F).dump
-- Pengaman: berhenti bila ada akun Auth yang belum punya profil.
-- Bila perintah destruktif ditolak oleh alat otomatis (mis. MCP), jalankan di SQL Editor.
-- ============================================================

begin;

do $$
begin
  if exists (select 1 from auth.users u left join public.profiles p on p.id = u.id where p.id is null) then
    raise exception 'Ada akun Auth tanpa profil. Jalankan 015 dulu / periksa data.';
  end if;
end $$;

drop trigger if exists trg_protect_whitelist_privileged on public.email_whitelist;
drop function if exists public.protect_whitelist_privileged();
drop function if exists public.update_email_whitelist_updated_at();
drop table if exists public.email_whitelist;
drop table if exists public.users;

commit;

-- ROLLBACK
-- Tidak bisa dibatalkan lewat SQL. Pulihkan dari backup (pg_restore -t email_whitelist -t users ...),
-- lalu jalankan rollback 015 dan deploy ulang kode versi sebelumnya.
