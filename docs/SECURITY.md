# Kebijakan Keamanan Pengembangan

Aturan permanen untuk menulis kode yang aman di Certify. Dokumen ini adalah sumber tunggal untuk klasifikasi endpoint API dan kebijakan keamanan aplikasi.

Disusun dari:

- [Next.js — Data Security](https://nextjs.org/docs/app/guides/data-security)
- [OWASP Next.js Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Nextjs_Security_Cheat_Sheet.html)
- Praktik RLS Supabase (wrapping `auth.uid()`, policy per role, service role hanya di server)

---

## 1. Model ancaman singkat

| Aset                                                        | Ancaman utama                                                     |
| ----------------------------------------------------------- | ----------------------------------------------------------------- |
| `SUPABASE_SERVICE_ROLE_KEY`                                 | Bocor = seluruh database & storage bisa diakses tanpa RLS         |
| Data peserta (`members`: email, telepon, alamat, tgl lahir) | Dibaca publik / tenant lain                                       |
| Sertifikat & template tenant                                | Diubah atau dihapus oleh tenant lain                              |
| SMTP                                                        | Dipakai sebagai relay spam / phishing atas nama domain kita       |
| Server (aaPanel, jaringan `192.168.x`)                      | SSRF lewat fetch server-side, penulisan file lewat path traversal |

Penting: **registrasi terbuka**, sehingga "sudah login" **bukan** bukti berhak atas data organisasi. Bukti berhak adalah **keanggotaan aktif di tenant pemilik data** (diperiksa di route handler/Server Action dan RLS). Endpoint lama `api/subscription/demo` sudah dihapus.

---

## 2. Klasifikasi setiap endpoint

Setiap `src/app/api/**/route.ts` wajib masuk salah satu kelas berikut. Kelasnya ditulis sebagai komentar di atas handler. Saat ini ada **19 route aktif**:

| Route                                    | Method          | Kelas             | Guard                                                                          |
| ---------------------------------------- | --------------- | ----------------- | ------------------------------------------------------------------------------ |
| `auth/register`                          | `POST`          | **PUBLIC**        | `// PUBLIC:` — validasi zod, tidak menerima role dari client                   |
| `template-image`                         | `GET`           | **PUBLIC**        | `* PUBLIC:` — proxy bucket `templates`, allowlist ekstensi, rate limit IP      |
| `webhooks/midtrans`                      | `POST`          | **WEBHOOK**       | `PUBLIC:` — verifikasi SHA-512 signature (`verifyMidtransSignature`)           |
| `webhooks/paypal`                        | `POST`          | **WEBHOOK**       | `PUBLIC:` — verifikasi PayPal Webhook Signature API                            |
| `profile`                                | `GET`, `PATCH`  | **AUTHENTICATED** | `requireUser` + allowlist host `avatar_url`                                    |
| `notifications`                          | `GET`, `PATCH`  | **AUTHENTICATED** | `requireUser` + rate limit + filter ketat `user_id`                            |
| `tenants/invites/accept`                 | `POST`          | **AUTHENTICATED** | `requireUser` (token divalidasi server; role tidak pernah dinaikkan ke `owner`) |
| `billing/invoices/[invoiceNo]/pdf`       | `GET`           | **TENANT**        | `requireUser` + `checkTenantAccess`                                            |
| `billing/topup`                          | `POST`          | **TENANT**        | `requireUser` + `checkTenantAccess(ctx, tenantId, ["owner"])` + rate limit     |
| `billing/topup/quote`                    | `POST`          | **TENANT**        | `requireUser` + `checkTenantAccess(ctx, tenantId, ["owner"])` + rate limit     |
| `billing/midtrans/verify`                | `POST`          | **TENANT**        | `requireUser` + `checkTenantAccess(ctx, tenant_id, ["owner"])` + rate limit    |
| `billing/midtrans/cancel`                | `POST`          | **TENANT**        | `requireUser` + `checkTenantAccess(ctx, tenant_id, ["owner"])` + rate limit    |
| `billing/paypal/capture`                 | `POST`          | **TENANT**        | `requireUser` + `checkTenantAccess(ctx, tenant_id, ["owner"])` + rate limit    |
| `send-certificate`                       | `POST`          | **TENANT**        | `requireUser` + `checkTenantAccess` (wajib `certificateId`) + rate limit       |
| `upload-to-storage`                      | `POST`          | **TENANT**        | `requireTenantAccess` + validasi magic bytes (`magic-bytes.ts`) + rate limit   |
| `certificates/[certificateId]`           | `PATCH`, `DELETE` | **TENANT**      | `requireUser` + `checkTenantAccess(ctx, tenant_id, ["owner", "manager"])`      |
| `tenants/invites/send-email`             | `POST`          | **TENANT**        | `requireUser` + `checkTenantAccess(ctx, tenant.id, ["owner", "manager"])` + rate limit |
| `regenerate-thumbnails`                  | `POST`          | **INTERNAL**      | `internalOnly(request)` (header `x-internal-secret`)                           |
| `internal/retention-sweep`               | `POST`          | **INTERNAL**      | `internalOnly(request)` (header `x-internal-secret`)                           |

Cara mengecek route yang belum diklasifikasikan:

```bash
for f in $(find src/app/api -name route.ts | sort); do
  grep -qE "requireUser|requireRole|requireTenantAccess|checkTenantAccess|internalOnly|PUBLIC:" "$f" || echo "BELUM DIAMANKAN: $f"
done
```

Output harus kosong.

---

## 3. Aturan wajib

### Identitas & otorisasi

- Identitas user **hanya** dari token Supabase yang divalidasi server (`requireUser`), tidak pernah dari `email`/`id`/`role` di body atau query.
- Untuk objek yang sudah ada: ambil objeknya dulu, lalu cek `tenant_id`-nya. Pola ini mencegah IDOR.
- Field privileged (`role`, `subscription`, `is_active`, `tenant_members.role`) tidak pernah diterima dari client. Nilainya ditentukan server.
- UI yang menyembunyikan menu hanyalah kenyamanan, bukan keamanan. RLS dan route handler yang menentukan.

### Secret & env

- Hanya variabel berawalan `NEXT_PUBLIC_` yang boleh sampai ke browser, dan isinya harus memang publik (URL, anon key).
- `.env*` tidak pernah di-commit. Variabel baru didokumentasikan di `.env.example` tanpa nilai.
- Akses `process.env` untuk secret dikumpulkan di helper server (`getSupabaseAdmin()`, transporter email). Jika env wajib kosong: gagal dengan jelas, **bukan** fallback ke key lain.
- **Jika secret bocor** (ter-commit, ter-paste di chat, terlihat di log): anggap sudah dicuri. Rotasi segera (Supabase: ganti `JWT_SECRET` → generate ulang anon & service key; SMTP: ganti password), update server, lalu catat insidennya.

### Input berbahaya

| Input                                   | Wajib                                                                                                   |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Nama file / path                        | `safeJoin(baseDir, name)` atau `safeStoragePath(p)` + allowlist ekstensi                                |
| URL yang akan di-fetch server           | Allowlist host (domain app / host Supabase), `https:` saja, `redirect: "error"`, batas ukuran           |
| Nama bucket storage                     | Hardcode di server, tidak dari input                                                                    |
| Teks ke HTML/email                      | `escapeHtml`                                                                                            |
| Header email (subject, nama)            | `stripCrlf` + batas panjang                                                                             |
| Parameter redirect (`next`, `returnTo`) | Hanya path relatif: diawali `/`, tidak diawali `//` atau `/\`                                           |
| File upload                             | Batas ukuran (15 MB), cek content-type/ekstensi gambar, nama file dibuat server (`generateXIDFilename`) |
| Excel                                   | Diparse di browser dengan `xlsx` versi resmi SheetJS terbaru. Hasilnya divalidasi sebelum dipakai       |

### Database (RLS)

- Lihat `.claude/rules/supabase-and-database.md` dan [DATABASE.md](DATABASE.md).
- Policy baru diuji minimal dengan 3 identitas: anon, user tenant A, user tenant B.

### Konfigurasi Next.js

- Hanya `next.config.js` yang berlaku.
- `images.remotePatterns` mengisi `protocol`, `hostname`, dan `pathname` selengkap mungkin. `localhost` hanya di development.
- Security header wajib (Content-Security-Policy global, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy, HSTS) dan `poweredByHeader: false`. Validasi magic-bytes (`src/lib/security/magic-bytes.ts`) dan rate limiter (`src/lib/security/rate-limit.ts`) diterapkan di endpoint upload, email, billing, dan notifikasi.
- `proxy.ts`/`middleware.ts` **bukan** lapisan otorisasi (rujukan: CVE-2025-29927).
- Modul yang memegang secret atau akses server diawali `import "server-only"` (`server-auth.ts`, `lib/supabase/server.ts`, `features/*/server.ts`).
- Server Component membaca data publik dengan `createPublicServerClient()` (anon, RLS). Service role tidak dipakai di Server Component.
- Server Action (bila dipakai) adalah endpoint POST publik: cek auth + zod + keanggotaan tenant di dalam action itu sendiri.
- Halaman yang menampilkan data orang (`/verify`, `/cek` & `/certificate` yang di-redirect 308) diberi `robots: noindex`.
- Type error menggagalkan build (`ignoreBuildErrors` tidak boleh dipakai lagi).
- Jangan aktifkan `images.dangerouslyAllowSVG` atau `dangerouslyAllowLocalIP`.

### Dependency & runtime

- Node.js **LTS yang masih didukung** (saat ini Node 24). Node 20 EOL sejak 30 April 2026.
- Next.js selalu di patch terbaru dari major yang dipakai.
- `pnpm audit --prod` dicek setiap PR yang mengubah `package.json`, dan minimal sebulan sekali. Target: 0 critical/high di dependency runtime.
- Advisory yang diterima (risk accepted) dicatat beserta alasannya di deskripsi MR terkait.

### Checklist operasional manual (di luar repo)

- [ ] Rotasi secret jika pernah terekspos (termasuk kredensial MCP NPM Access List — lihat [MCP.md](MCP.md)): Supabase `JWT_SECRET` (lalu generate ulang anon & service role key) serta password SMTP.
- [ ] Pastikan runtime server production menjalankan **Node 24 LTS** (bukan Node 20 yang sudah EOL).

---

## 4. Cara menguji

Jalankan build production (`pnpm build && pnpm start`), lalu `BASE=http://localhost:3000`.

Ambil token login langsung dari Supabase Auth dengan akun uji (session di browser ada di cookie, [ADR 0007](adr/0007-session-in-cookies.md)):

```bash
curl -s "$SUPABASE_URL/auth/v1/token?grant_type=password" -H "apikey: $ANON_KEY" \
  -H "Content-Type: application/json" -d '{"email":"<akun uji>","password":"<sandi>"}' | jq -r .access_token
```

Pola uji untuk setiap endpoint yang diubah:

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST $BASE/api/<route>                                   # harus 401 (kecuali PUBLIC)
curl -s -o /dev/null -w "%{http_code}\n" -X POST $BASE/api/<route> -H "Authorization: Bearer $USER_B" # objek tenant A → 403
curl -s -w "\n%{http_code}\n"            -X POST $BASE/api/<route> -H "Authorization: Bearer $USER_A" -H "Content-Type: application/json" -d '<body sah>'  # 2xx
```

Tambahkan kasus jahat yang relevan: `fileName: "../../x.png"`, `imageUrl: "http://192.168.1.1/"`, `next=https://example.com`, `bucket=profile`, serta body berisi `role: "owner"`.

Checklist rilis keamanan:

- [ ] Skrip "BELUM DIAMANKAN" di bagian 2 menghasilkan output kosong.
- [ ] `git ls-files | grep -E '^\.env'` hanya menampilkan `.env.example` (bila ada).
- [ ] `pnpm audit --prod` → 0 critical/high.
- [ ] `curl -I $BASE/` menampilkan security header dan tidak ada `X-Powered-By`.
- [ ] Uji lintas tenant (user B tidak bisa membaca/mengubah data tenant A) lulus.

---

## 5. Melaporkan masalah keamanan

Jangan membuat issue publik. Laporkan langsung ke maintainer proyek beserta langkah reproduksi. Jangan menguji celah di production; gunakan lokal atau staging.
