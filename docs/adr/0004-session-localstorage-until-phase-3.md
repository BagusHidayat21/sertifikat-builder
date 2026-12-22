# 0004. Session tetap di localStorage sampai fase 3

- **Status:** Digantikan oleh [0007](0007-session-in-cookies.md)
- **Tanggal:** 2026-12-02
- **Terkait:** ROADMAP fase 3, [SECURITY.md](../SECURITY.md) (dokumen rencana lama sudah digabungkan dan dihapus)

## Konteks

Best practice Next.js + Supabase adalah session di cookie (`@supabase/ssr`), supaya Server Component, `proxy.ts`, dan Server Actions tahu siapa pengguna. Certify menyimpan session di localStorage, dan seluruh pengamanan API (fase hardening) dibangun di atas `Authorization: Bearer` + `authFetch`.

## Keputusan

Branch fondasi **tidak** memindahkan session ke cookie. Server Component hanya membaca data publik (anon + RLS). Dashboard tetap client-side, dilindungi RLS dan guard API. Migrasi ke cookie dikerjakan sebagai fase tersendiri (fase 3) dengan rencana transisi dan rollback.

## Alternatif yang dipertimbangkan

- **Migrasi sekarang** — menyentuh login (email, Google, GitHub), callback PKCE, semua `authFetch`, dan semua hook dashboard sekaligus, tanpa test E2E login. Risiko terkunci keluar (logout massal) atau celah auth terlalu tinggi untuk satu branch.

## Konsekuensi

- Belum bisa: guard dashboard di server, Server Actions, SSR data milik user.
- Pola auth server tetap `Authorization: Bearer` di API, dan aturan keamanan di CLAUDE.md tidak berubah.
- `proxy.ts` tetap bukan lapisan otorisasi.
