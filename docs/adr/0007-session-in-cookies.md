# 0007. Session di cookie (`@supabase/ssr`)

- **Status:** Diterima (menggantikan [0004](0004-session-localstorage-until-phase-3.md))
- **Tanggal:** 2026-12-03
- **Terkait:** ROADMAP fase 3 dan R5 (dashboard baru)

## Konteks

Dashboard dibangun ulang di `(site)` sebagai Server Component (R5). Selama session ada di localStorage, server tidak tahu siapa yang login. Akibatnya setiap halaman dashboard harus mengambil data di browser, tidak ada pelindung halaman di server, dan Server Actions tidak bisa dipakai.

## Keputusan

Kita menyimpan session Supabase di **cookie** dengan `@supabase/ssr`:

1. **Browser:** `src/lib/supabase/client.ts` memakai `createBrowserClient`. Nama ekspor `supabaseClient` tetap, jadi kode lama tidak berubah. PKCE, refresh token, dan pembacaan kode dari URL tetap aktif.
2. **Server:** `createSessionServerClient()` di `src/lib/supabase/server.ts` bertindak sebagai user yang login, sehingga RLS berlaku. Identitas untuk halaman dan Server Action diambil dari `src/lib/auth/session.ts`:
   - `getViewer`, `requireViewer`, `getMyOrganizations`, `requireOrganization`;
   - semuanya memakai `auth.getUser()` dan dibungkus `cache()`.
3. **Proxy:** `src/proxy.ts` me-refresh cookie session sebelum halaman dirender, karena Server Component tidak bisa menulis cookie. Proxy **bukan** lapisan otorisasi.
4. **API `/api/*` tetap hanya menerima `Authorization: Bearer`** (lewat `authFetch`). Cookie sengaja tidak diterima di sana: cookie terkirim otomatis oleh browser, sehingga route POST akan terbuka untuk serangan lintas situs (CSRF). Mutasi baru memakai Server Actions, yang sudah memeriksa origin.
5. **Transisi tanpa logout massal:** pada pemuatan pertama versi baru, `AuthContext` memindahkan token lama dari localStorage ke cookie (`setSession`), lalu menghapus semua key `sb-*` (`src/lib/supabase/legacy-session.ts`, diuji).

## Alternatif yang dipertimbangkan

- **Tetap localStorage + cache data di client (TanStack Query).** Ditolak: dashboard baru harus ditulis ulang lagi saat pindah ke cookie, dan halaman tetap bisa dibuka tanpa login sampai JavaScript berjalan.
- **API menerima cookie juga.** Ditolak karena risiko CSRF (lihat poin 4).
- **Flag env untuk kembali ke localStorage.** Ditolak: dua jalur auth sekaligus lebih berisiko daripada revert satu commit. Rollback = revert branch, lalu pengguna login ulang sekali.

## Konsekuensi

- **Positif:**
  - dashboard dilindungi di server, juga tanpa JavaScript;
  - Server Component membaca data sebagai user (RLS);
  - Server Actions bisa dipakai.
- **Negatif:**
  - setiap request yang membawa cookie session melewati `getClaims()` di proxy (satu panggilan ke Auth bila JWT memakai secret simetris);
  - halaman tamu tetap tidak membaca session, supaya bisa di-cache (fase 4).
- **Yang harus diuji manual sesudah deploy:**
  - login Google dan GitHub (callback PKCE di cookie);
  - reset kata sandi;
  - undangan.
