---
name: verify
description: Verify a change in Certify before committing or asking for review — typecheck (with route types), lint, unit tests, production build, then HTTP smoke checks and Playwright E2E for public pages. Use after editing code in this repo, when asked to "check", "verify", "test", or before a commit/MR.
---

# /verify — memastikan perubahan benar-benar jalan

Jalankan berurutan. Berhenti dan perbaiki di langkah pertama yang gagal; jangan melaporkan "selesai" bila ada langkah yang dilewati. Kalau ada yang dilewati, sebutkan langkahnya dan alasannya.

```bash
export PATH=$HOME/.nvm/versions/node/v24.22.3/bin:$PATH
```

## 1. Statis + unit (wajib, ±1 menit)

```bash
pnpm check        # next typegen + tsc, eslint, vitest
```

- `typecheck`: 0 error. Error `RouteImpl<string>` berarti `href` bukan rute yang ada (typedRoutes).
- `lint`: **0 error**. Jumlah warning tidak boleh naik dari baseline (lihat ROADMAP 5.2; per Des 2026: 80). Bandingkan dengan `git stash` bila ragu.
- `test`: semua lolos. Fungsi murni baru tanpa test = belum selesai.

## 2. Build production (wajib bila menyentuh `src/`, config, atau dependency)

```bash
pnpm build
```

Baca tabel rute di akhir output:
- `○` static, `ƒ` dynamic. Halaman yang membaca `params` / data per request seharusnya `ƒ`; halaman info tanpa data seharusnya `○`.
- Rute yang tiba-tiba berubah dari `○` ke `ƒ` biasanya berarti ada `cookies()` / `headers()` / `searchParams` baru. Pastikan memang disengaja.

## 3. Smoke HTTP (bila menyentuh halaman/route)

```bash
pnpm exec next start -p 3123 &                 # pakai port selain 3000 agar tidak bentrok dengan dev
curl -s -o /dev/null -w "%{http_code}\n" localhost:3123/<rute>
```

Yang dicek tergantung perubahan:
- halaman ada → 200; tidak ada → **404** (bukan 200);
- redirect → 307/308 dengan `Location` yang benar (`-w "%{http_code} %{redirect_url}"`);
- SSR → isi penting ada di HTML (`curl -s … | grep`), `<title>` benar, `noindex` untuk halaman berisi data orang;
- API → tanpa token 401, user tenant lain 403, user sah 2xx (docs/SECURITY.md §4).

Matikan server dengan menghentikan proses `next-server` di port itu (`ss -ltnp | grep :3123`). Mematikan proses `pnpm` induknya saja tidak cukup, dan `pkill -f "next start"` bisa ikut membunuh shell sendiri.

## 4. E2E (bila menyentuh halaman publik)

```bash
E2E_BASE_URL=http://localhost:3123 E2E_CERT_NO="<nomor yang ada>" pnpm test:e2e
```

Nomor sertifikat uji bisa diambil dengan query baca-saja (hanya kolom `certificate_no`, tanpa nama orang). Jangan mencetak data pribadi ke log/percakapan.

## 5. Database (bila menyentuh `supabase/`)

```bash
pnpm db:status || pnpm db:start   # butuh Docker
pnpm db:reset && pnpm db:test && pnpm db:lint
```

Semua pgTAP harus `ok`. Bila menyentuh akses lewat API, jalankan juga `pnpm test:rls` ke stack lokal (perintah di header `scripts/dev/test-rls.sh`). Jangan pernah menjalankan `db push`/`migration repair` ke server.

## 6. Uji manual singkat (UI)

Light/dark, mobile, ganti bahasa id/en, dan aksi utama halaman (contoh `/cek`: unduh PDF/PNG, bagikan, salin tautan).

Untuk halaman `(site)` (desain baru): ambil screenshot Playwright di 1440, 820, dan 375 px, terang dan gelap, lalu **lihat gambarnya**. Cek: tidak ada scroll horizontal, tidak ada elemen yang saling menutupi, teks tidak terpotong, dan semua warna dari token ([docs/DESIGN_SYSTEM.md](../../../docs/DESIGN_SYSTEM.md)). Simpan screenshot di folder scratchpad, jangan di repo. Spec E2E halaman itu wajib lolos axe.

## Laporan

Tulis hasil apa adanya: perintah yang dijalankan, lolos/gagal (dengan potongan output bila gagal), dan langkah yang dilewati beserta alasannya.
