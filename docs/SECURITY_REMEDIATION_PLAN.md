> **Status (2 Des 2026):** branch `security/hardening` **sudah di-merge ke `main`**. Butir "masih manual" di bawah perlu dikonfirmasi maintainer satu per satu (rotasi kunci, migrasi 009); hasilnya dicatat di [DATABASE.md §3](DATABASE.md#3-riwayat-penerapan-migrasi). Pekerjaan lanjutan: [ROADMAP.md](ROADMAP.md).
>
> **Status (23 Okt 2026):** Fase 0–7 **sudah dikerjakan di branch `security/hardening`** (belum di-merge ke `main`). Kode lolos `npm run build`, `tsc`, dan `npm audit --omit=dev` (0 kerentanan). Uji `curl` tanpa token lolos untuk semua route. **Belum diuji:** alur login nyata (butuh akun + token). **Masih manual (tidak bisa dikerjakan AI):** rotasi kunci Supabase & SMTP, `INTERNAL_API_SECRET`, upgrade Node 24 di server/runner, menjalankan `scripts/sql/audit-rls.sql` lalu `migrations/009_*` per blok. Urutan deploy: rotasi kunci → Node 24 → merge → uji → baru jalankan migrasi 009. Pembersihan file mati: [CLEANUP_PLAN.md](CLEANUP_PLAN.md). Sebelum mengeksekusi sisa pekerjaan, baca [CLAUDE.md](../CLAUDE.md) dan [SECURITY.md](SECURITY.md).

> **Catatan path:** dokumen ini ditulis sebelum penataan struktur `src/`. Beberapa path di bawah (mis. `src/contexts/auth-context.tsx`, `src/components/modern-header.tsx`, `src/hooks/use-profile.ts`, `middleware.ts`) kini ada di lokasi baru; lihat [ARCHITECTURE.md](ARCHITECTURE.md). Isi teknisnya tetap berlaku.

# Rencana Perbaikan Keamanan — Certify

## Context

Certify (Next.js 16 + Supabase self-hosted di `*.ubig.web.id`, deploy via GitLab CI → PM2 di server aaPanel) dibuat oleh anak magang dan belum pernah diaudit. Hasil analisis read-only:

- **53 advisory dependency** (`npm audit`): 3 critical, 27 high. Next.js `16.2.4` terkena RCE di Image Optimization, dan fitur itu **dipakai** aplikasi (`next/image` di 24 file, format AVIF aktif).
- **Node 20 sudah EOL** sejak 30 April 2026 (Dockerfile `node:20-slim`, Node lokal 20.20.2).
- **Kerentanan di kode aplikasi**:
  - `.env.local` berisi service role key + password SMTP dan ikut ter-commit.
  - Hampir semua API route memakai service role key **tanpa cek login**. Akibatnya bisa terjadi open mail relay + SSRF, overwrite file storage apa pun, path traversal tulis file (berpotensi RCE), dan IDOR profil.
  - RLS database terlalu longgar: user login mana pun bisa CRUD semua sertifikat, dan data pribadi peserta bisa dibaca publik.

Tujuan: menutup semua celah di atas tanpa mengubah perilaku fitur bagi pengguna yang sah.

**Keputusan user (sudah final):**

1. Secret: **rotasi kunci + untrack** `.env.local`. Riwayat git TIDAK ditulis ulang.
2. Dependency: **upgrade semua**, termasuk versi major.
3. API route yang tidak dipakai: **dipertahankan, tapi diamankan** (tidak dihapus).

Temuan konteks yang memengaruhi desain:

- **Role global `owner` itu gratis.** Tombol "Subscription" di [modern-header.tsx:83](../src/components/layout/ModernHeader.tsx#L83) adalah demo Rp0 yang langsung meng-upsert `role: "owner"` dari browser. Jadi role global BUKAN batas keamanan yang kuat. **Batas keamanan sebenarnya adalah keanggotaan tenant** (`tenant_members`). Route yang menyentuh data tenant wajib cek keanggotaan tenant. Route maintenance lintas-tenant hanya boleh dipanggil dengan secret internal.
- Session Supabase disimpan di `localStorage` (bukan cookie), sehingga server hanya bisa mengenali user lewat header `Authorization: Bearer <access_token>`. Pola ini sudah dipakai di [username-check/route.ts:80-97](../src/app/api/profile/username-check/route.ts#L80-L97).

---

## ATURAN UNTUK EKSEKUTOR (baca dulu)

1. **Jangan kerja di `main`.** Push ke `main` = langsung deploy production (lihat `.gitlab-ci.yml`). Buat branch dulu: `git checkout -b security/hardening`.
2. Node tidak ada di PATH shell ini. Setiap perintah node/npm diawali dengan:
   `export PATH=$HOME/.nvm/versions/node/v24.22.1/bin:$PATH`
3. Config Next yang aktif adalah **`next.config.js`**. Jangan edit `next.config.ts` / `next.config.turbopack.ts` (tidak dipakai).
4. **Jangan pernah menampilkan isi `.env.local`** (cat, echo, log). Cukup nama variabelnya.
5. Jangan menjalankan SQL ke database. Fase 7 hanya menghasilkan file SQL yang akan dijalankan user.
6. Satu fase = satu commit. Setelah tiap fase jalankan `npm run build`. Build harus sukses.
   - Catatan: `ignoreBuildErrors: true` membuat error TypeScript tidak menggagalkan build, jadi jalankan juga `npx tsc --noEmit -p . 2>&1 | grep -E "<file yang kamu ubah>"` dan pastikan file yang kamu ubah bersih.
7. Ikuti gaya kode sekitar: `NextResponse.json({ error }, { status })`, import alias `@/`, komentar secukupnya.
8. Kode di bawah adalah **acuan yang harus diikuti**. Jika sebuah nama kolom/tabel ternyata berbeda di kode, sesuaikan dan catat di pesan commit.

---

## Inventaris Kerentanan

### Dependency & runtime

| ID  | Paket (versi terpasang)                                                                           | Sev                   | Relevansi ke app                                                                                                                                                                                     | Perbaikan                                                                    |
| --- | ------------------------------------------------------------------------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| D1  | `next` 16.2.4                                                                                     | **Critical**          | RCE + SSRF di Image Optimization (SVG/AVIF). App memakai `next/image` + `formats: ["image/avif", ...]`. Juga cache poisoning dan middleware bypass (dampak kecil karena middleware bukan untuk auth) | `next@16.4.2`                                                                |
| D2  | `nodemailer` 7.0.9                                                                                | High                  | SMTP/header CRLF injection dan DoS addressparser. Dipakai di `/api/send-certificate` dengan input user                                                                                               | `nodemailer@10.2.1` (major)                                                  |
| D3  | `jspdf` 3.0.3                                                                                     | Critical              | Dipakai di browser untuk ekspor PDF                                                                                                                                                                  | `jspdf@4.2.1` (major)                                                        |
| D4  | `sharp` 0.33.5                                                                                    | High                  | CVE libvips/libheif/librsvg. Memproses gambar upload di server                                                                                                                                       | `sharp@0.35.5` (major)                                                       |
| D5  | `xlsx` 0.18.5                                                                                     | High                  | Prototype pollution + ReDoS saat parse Excel upload. Tidak ada perbaikan di npm                                                                                                                      | Tarball resmi SheetJS `0.20.3`                                               |
| D6  | transitif (`fast-xml-parser` critical, `dompurify`, `postcss`, `ws`, `picomatch`, `lodash`, dll.) | High                  | Bervariasi                                                                                                                                                                                           | `npm audit fix` (tanpa `--force`) + `postcss@8.5.31`                         |
| D7  | `eslint-config-next` 15.5.5                                                                       | High (dev)            | Versinya tidak cocok dengan Next 16                                                                                                                                                                  | `eslint-config-next@16.4.2`                                                  |
| D8  | rantai `tailwindcss` 3 (`braces`, `micromatch`, `chokidar`)                                       | High (dev/build saja) | Tidak jalan di runtime production                                                                                                                                                                    | **Diterima / di luar cakupan.** Migrasi ke Tailwind 4 adalah proyek terpisah |
| R1  | Node.js 20                                                                                        | High                  | EOL sejak 30-04-2026, tidak dapat patch keamanan lagi                                                                                                                                                | Node **24 LTS**                                                              |

### Kode aplikasi

| ID  | Lokasi                                                                                                                                                                                                                                           | Sev          | Masalah                                                                                                                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | `.env.local` (ter-commit)                                                                                                                                                                                                                        | **Critical** | Service role key + password SMTP ada di repo, sehingga RLS bisa dilewati sepenuhnya                                                                                                                                    |
| A2  | `api/send-certificate`                                                                                                                                                                                                                           | **Critical** | Tanpa auth. Bisa jadi open mail relay, `fromEmail` dari body bisa dipalsukan, `fetch(imageUrl)` ke URL bebas (SSRF ke jaringan internal `192.168.x`, hasilnya terkirim sebagai lampiran), HTML injection di body email |
| A3  | `api/upload-to-storage`                                                                                                                                                                                                                          | **Critical** | Tanpa auth. `bucketName` + `fileName` bebas, dengan `upsert: true`, sehingga bisa menimpa file apa pun di bucket mana pun                                                                                              |
| A4  | `api/upload-template`, `api/save-generated-certificate`, `api/save-generated-score`, `api/generate-thumbnail`                                                                                                                                    | **Critical** | Tanpa auth + **path traversal**: `path.join(dir, fileName)` tanpa sanitasi, sehingga bisa menulis file di mana saja di server (misalnya menimpa chunk `.next/server` → RCE)                                            |
| A5  | `api/template-image`                                                                                                                                                                                                                             | High         | Tanpa auth. `bucket` + `path` bebas memakai service role, sehingga file privat di bucket mana pun bisa dibaca                                                                                                          |
| A6  | `api/templates/{create,update,delete,save-layout}`, `api/templates` (GET), `api/delete-template`, `api/generate-single-thumbnail`, `api/regenerate-thumbnails`, `api/migrate-to-storage`, `api/cleanup-orphaned-images`, `api/debug/check-table` | High         | Service role tanpa auth. Bisa ubah/hapus template tenant lain dan menjalankan operasi maintenance massal                                                                                                               |
| A7  | `api/tenants/[tenantId]/members`                                                                                                                                                                                                                 | High         | Tanpa auth. Membocorkan email dan profil anggota tenant mana pun                                                                                                                                                       |
| A8  | `api/users/upsert`, `api/email-whitelist/sync`                                                                                                                                                                                                   | High         | Tanpa auth. `id`/`email`/`role`/`password` diambil dari body, sehingga data user lain bisa ditimpa                                                                                                                     |
| A9  | `api/profile` GET/PATCH                                                                                                                                                                                                                          | High         | IDOR: target ditentukan oleh `email` dari query/body, sehingga profil siapa pun bisa dibaca/diubah                                                                                                                     |
| A10 | `api/email-whitelist/verify`                                                                                                                                                                                                                     | Medium       | Tanpa auth. Bisa menandai email mana pun sebagai `is_verified`                                                                                                                                                         |
| A11 | `app/invite/[token]/page.tsx`                                                                                                                                                                                                                    | High         | Penerimaan undangan dilakukan di browser: tidak cek `status`/`expires_at`, dan role diambil dari baris invite. Insert `tenant_members` dilakukan langsung dari client                                                  |
| A12 | RLS (migrasi 001/003)                                                                                                                                                                                                                            | High         | User login (siapa pun, karena registrasi terbuka) bisa CRUD semua `certificates`/`scores`. `members` (email, telepon, alamat, tgl lahir) bisa dibaca `anon`. `email_whitelist` bisa ditulis dari client                |
| A13 | `components/modern-header.tsx` (demo subscription)                                                                                                                                                                                               | Medium       | Upsert `role/subscription` langsung dari client ke baris email mana pun                                                                                                                                                |
| A14 | `app/auth/callback/page.tsx`                                                                                                                                                                                                                     | Medium       | Open redirect: `router.replace(searchParams.get("next"))` tanpa validasi                                                                                                                                               |
| A15 | `next.config.js` `images.remotePatterns`                                                                                                                                                                                                         | Medium       | `http://localhost:*` diizinkan di production, sehingga `/_next/image` bisa dipakai untuk SSRF ke service lokal                                                                                                         |
| A16 | `next.config.js`                                                                                                                                                                                                                                 | Medium       | Tidak ada security header, dan `X-Powered-By` aktif                                                                                                                                                                    |
| A17 | `api/auth/register`                                                                                                                                                                                                                              | Low          | Password minimal hanya 6 karakter. `upsert onConflict email` bisa menimpa profil whitelist yang sudah ada                                                                                                              |
| A18 | `features/auth/hooks/useProfileForm.ts:62`                                                                                                                                                                                                       | Bug          | Memanggil `/api/check-username` yang **tidak ada** (seharusnya `/api/profile/username-check`)                                                                                                                          |

---

## Fase 0 — Secret (A1)

**User (manual, tidak bisa dilakukan eksekutor):**

1. Supabase self-hosted: ganti `JWT_SECRET` di `.env` docker Supabase, lalu generate ulang `ANON_KEY` dan `SERVICE_ROLE_KEY`, kemudian restart stack.
   - Ini juga membatalkan semua session login yang ada. Itu disengaja.
2. Ganti password akun SMTP di penyedia email.
3. Isi nilai baru di `.env.local` lokal dan di server (`/www/wwwroot/certify/.env.local`).
4. Buat `INTERNAL_API_SECRET` baru (`openssl rand -hex 32`) dan simpan di `.env.local` lokal + server.

**Eksekutor:**

1. `git rm --cached .env.local` (file lokal tetap ada). `.gitignore` sudah berisi `.env*`, tidak perlu diubah.
2. Perbarui `.env.example` agar berisi SEMUA nama variabel (tanpa nilai):
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_APP_URL`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `ETHEREAL`
   - `INTERNAL_API_SECRET`, `NEXT_PUBLIC_AUTH_REDIRECT_URL`
3. Perhatian: rsync di CI memakai `--delete` tetapi `.env.local` di server tidak ada di repo. Tambahkan `--exclude '.env.local'` ke perintah rsync di `.gitlab-ci.yml` supaya file env di server **tidak terhapus** saat deploy.

Commit: `security: stop tracking .env.local, document env vars`

## Fase 1 — Upgrade dependency (D1–D7)

```bash
export PATH=$HOME/.nvm/versions/node/v24.22.1/bin:$PATH
npm view next@16.4.2 peerDependencies          # cek versi react yang diminta
npm install next@^16.4.2 eslint-config-next@^16.4.2 @next/bundle-analyzer@^16.4.2
npm install react@19.1.10 react-dom@19.1.10    # patch terbaru di minor yg sama; naikkan jika peerDeps minta
npm install nodemailer@^10.2.1 @types/nodemailer@latest jspdf@^4.2.1 sharp@^0.35.5 postcss@^8.5.31
npm uninstall xlsx && npm install https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz
npm audit fix                                   # JANGAN pakai --force
npm audit --omit=dev                            # target: 0 critical/high di runtime deps
```

Lalu periksa breaking change per paket major (baca `node_modules/<pkg>/CHANGELOG.md` atau rilis GitHub-nya):

- **nodemailer 8→10**: hanya dipakai di [send-certificate/route.ts](../src/app/api/send-certificate/route.ts). Pastikan `createTransport({host,port,secure,auth})`, `sendMail({from,to,subject,html,attachments})`, `createTestAccount()`, dan `getTestMessageUrl()` masih ada dengan signature yang sama.
- **jspdf 4**: dipakai di [useCertificateExport.ts](../src/features/certificates/hooks/useCertificateExport.ts), [useCekPage.ts](../src/features/verification/hooks/useCekPage.ts), dan `lazy-pdf.ts`. Pastikan `new jsPDF({orientation, unit, format})`, `addImage`, dan `save` tetap jalan.
- **sharp 0.35**: cek `npm view sharp@0.35.5 engines` (harus cocok dengan Node 24). API yang dipakai: `sharp(buf).resize().webp().toBuffer()`.
- **xlsx 0.20.3**: API `XLSX.read` / `utils.sheet_to_json` kompatibel. Di [useMembersExcel.ts](../src/features/members/hooks/useMembersExcel.ts), `ExcelUploadWizard.tsx`, dan `ExcelUploadStep.tsx` tidak perlu perubahan selain memastikan import masih resolve.

Sisa advisory yang **boleh dibiarkan**: rantai tailwind 3 (D8, devDependency). Catat di commit.

Commit: `security: upgrade next 16.4.2, nodemailer 10, jspdf 4, sharp 0.35, xlsx 0.20.3`

## Fase 2 — Runtime Node 24 (R1)

- `Dockerfile`: ketiga `FROM node:20-slim` diganti `node:24-slim`.
- Buat `.nvmrc` berisi `24`.
- `package.json`: tambah `"engines": { "node": ">=24" }`.
- `.gitlab-ci.yml`: baris pertama `script:` ditambah `node -e "process.exit(+process.versions.node.split('.')[0] >= 24 ? 0 : 1)" || (echo 'Runner butuh Node >= 24' && exit 1)`.
- **User (manual):**
  - Install Node 24 di server dan di runner GitLab.
  - Di server jalankan `pm2 update` lalu `pm2 startOrReload ecosystem.config.js`.

Commit: `chore: require Node 24 LTS`

## Fase 3 — Fondasi auth & helper keamanan (baru)

Buat 5 file berikut. Semua route di Fase 4 WAJIB memakai helper ini. Jangan membuat cek auth sendiri per route.

**3a. `src/features/auth/roles.ts`** — fungsi murni, tanpa import Supabase:

```ts
import type { Role } from "@/features/auth/types";
export type AppRole = Exclude<Role, null>;
export const DASHBOARD_ROLES: AppRole[] = ["owner", "manager", "staff"];

/** Map raw DB role (incl. legacy names) to AppRole. */
export function normalizeRole(raw: unknown): AppRole | null {
  const r = typeof raw === "string" ? raw.toLowerCase().trim() : "";
  if (r === "owner" || r === "manager" || r === "staff" || r === "user") return r;
  if (r === "admin") return "owner";
  if (r === "team" || r === "member") return "manager";
  if (r === "public") return "user";
  return null;
}
```

Lalu di [features/auth/service.ts](../src/features/auth/service.ts), ganti 4 blok mapping role yang duplikat dengan `normalizeRole(...)`. Perilakunya harus identik.

**3b. `src/lib/auth/server-auth.ts`** — hanya untuk dipakai di server (API routes):

```ts
import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { normalizeRole, type AppRole } from "@/features/auth/roles";

let admin: SupabaseClient | null = null;
export function getSupabaseAdmin(): SupabaseClient {
  if (!admin) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Server misconfigured: Supabase admin env missing");
    admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  }
  return admin;
}

export type AuthContext = { user: User; email: string; role: AppRole };
export type AuthResult = { ok: true; ctx: AuthContext } | { ok: false; response: NextResponse };

function deny(status: 401 | 403 | 404, error: string): { ok: false; response: NextResponse } {
  return { ok: false, response: NextResponse.json({ error }, { status }) };
}

/** Validates `Authorization: Bearer <supabase access token>` and loads the global role. */
export async function requireUser(req: Request): Promise<AuthResult> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return deny(401, "Unauthorized");
  const sb = getSupabaseAdmin();
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user?.email) return deny(401, "Unauthorized");
  const email = data.user.email.toLowerCase().trim();
  const { data: wl } = await sb
    .from("email_whitelist")
    .select("role")
    .eq("email", email)
    .maybeSingle();
  let role = normalizeRole(wl?.role);
  if (!role) {
    const { data: u } = await sb.from("users").select("role").eq("id", data.user.id).maybeSingle();
    role = normalizeRole(u?.role) ?? "user";
  }
  return { ok: true, ctx: { user: data.user, email, role } };
}

export async function requireRole(req: Request, allowed: AppRole[]): Promise<AuthResult> {
  const auth = await requireUser(req);
  if (!auth.ok) return auth;
  if (!allowed.includes(auth.ctx.role)) return deny(403, "Forbidden");
  return auth;
}

/** User must own the tenant or be an active member with one of `allowed` roles. */
export async function requireTenantAccess(
  req: Request,
  tenantId: string | null | undefined,
  allowed: string[] = ["owner", "manager", "staff"],
): Promise<AuthResult> {
  const auth = await requireUser(req);
  if (!auth.ok) return auth;
  if (!tenantId) return deny(403, "Forbidden");
  const sb = getSupabaseAdmin();
  const { data: tenant } = await sb
    .from("tenants")
    .select("owner_user_id")
    .eq("id", tenantId)
    .maybeSingle();
  if (!tenant) return deny(404, "Tenant not found");
  if (tenant.owner_user_id === auth.ctx.user.id) return auth;
  const { data: m } = await sb
    .from("tenant_members")
    .select("role")
    .eq("tenant_id", tenantId)
    .eq("user_id", auth.ctx.user.id)
    .eq("status", "active")
    .maybeSingle();
  if (!m || !allowed.includes(String(m.role).toLowerCase())) return deny(403, "Forbidden");
  return auth;
}

/** For maintenance scripts: header `x-internal-secret` must equal INTERNAL_API_SECRET (>= 32 chars). */
export function hasInternalSecret(req: Request): boolean {
  const expected = process.env.INTERNAL_API_SECRET ?? "";
  const got = req.headers.get("x-internal-secret") ?? "";
  if (expected.length < 32 || got.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}
export function internalOnly(req: Request): NextResponse | null {
  return hasInternalSecret(req) ? null : NextResponse.json({ error: "Forbidden" }, { status: 403 });
}
```

**3c. `src/lib/api/auth-fetch.ts`** — dipakai di client:

```ts
"use client";
import { supabaseClient } from "@/lib/supabase/client";

/** fetch() that attaches the current Supabase access token as a Bearer header. */
export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const { data } = await supabaseClient.auth.getSession();
  const headers = new Headers(init.headers);
  const token = data.session?.access_token;
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}
```

**3d. `src/lib/security/safe-path.ts`**:

```ts
import path from "path";
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,150}$/;
const SAFE_STORAGE_PATH = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9][A-Za-z0-9._-]{0,150})*$/;
export const IMAGE_EXT = /\.(png|jpe?g|webp)$/i;

/** Single file name, no directories, no "..". */
export function safeFileName(name: unknown): string | null {
  return typeof name === "string" && SAFE_NAME.test(name) && !name.includes("..") ? name : null;
}
/** Resolve fileName inside baseDir or return null if it would escape. */
export function safeJoin(baseDir: string, fileName: unknown): string | null {
  const n = safeFileName(fileName);
  if (!n) return null;
  const root = path.resolve(baseDir);
  const full = path.resolve(root, n);
  return full.startsWith(root + path.sep) ? full : null;
}
/** Storage object path like "folder/file.png" (no leading slash, no ".."). */
export function safeStoragePath(p: unknown): string | null {
  return typeof p === "string" && SAFE_STORAGE_PATH.test(p) && !p.includes("..") ? p : null;
}
```

**3e. `src/lib/security/html.ts`**:

```ts
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
export function stripCrlf(s: string): string {
  return s.replace(/[\r\n]+/g, " ").trim();
}
```

Commit: `security: add server auth guards and path/html helpers`

## Fase 4 — Amankan setiap API route (A2–A10, A17)

Pola di awal setiap handler:

```ts
const auth = await requireRole(request, DASHBOARD_ROLES); // atau requireUser / requireTenantAccess
if (!auth.ok) return auth.response;
```

Untuk route yang sudah membuat client service role sendiri (`createClient(url, serviceKey)`), ganti dengan `getSupabaseAdmin()`. **Hapus semua fallback ke anon key** (`SUPABASE_SERVICE_ROLE_KEY || NEXT_PUBLIC_SUPABASE_ANON_KEY`). Jangan kembalikan `error.message` mentah dari DB ke client; cukup pesan umum, lalu `console.error` di server.

| Route                                                                                              | Guard                                                                                                   | Perbaikan tambahan                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `send-certificate` (A2)                                                                            | `requireRole(DASHBOARD_ROLES)`                                                                          | (1) Hapus `fromEmail` dari body: selalu `process.env.EMAIL_FROM`. (2) Validasi `recipientEmail` dengan `z.string().email().max(254)` dan tolak jika mengandung `,` `;` `\r` `\n`. (3) `imageUrl`/`scoreImageUrl` hanya boleh: path relatif yang diawali `/` (bukan `//`), di-absolutkan dengan `process.env.NEXT_PUBLIC_APP_URL` (**bukan** header `Origin`), ATAU URL `https:` yang host-nya sama dengan `new URL(NEXT_PUBLIC_SUPABASE_URL).host`. Selain itu tolak dengan 400. (4) `fetch(url, { redirect: "error" })`, tolak jika `content-length` > 15 MB, dan pastikan content-type `image/*`. (5) `subject` lewat `stripCrlf` dan max 200 char. `message` max 5000 char lalu `escapeHtml`. Semua field yang disisipkan ke HTML (`recipientEmail`, `certificateNo`, `recipientName`, tanggal, `certificateType`) di-`escapeHtml` |
| `upload-to-storage` (A3)                                                                           | `requireRole(DASHBOARD_ROLES)`                                                                          | Bucket di-hardcode `"certificates"` (abaikan `bucketName` dari body; client memang hanya mengirim itu, lihat [useCertificateGenerate.ts:48](../src/features/certificates/hooks/useCertificateGenerate.ts#L48)). `fileName` lewat `safeStoragePath` + `IMAGE_EXT`. Maksimal 15 MB. Content-type diambil dari ekstensi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `upload-template`, `save-generated-certificate`, `save-generated-score`, `generate-thumbnail` (A4) | `requireRole(DASHBOARD_ROLES)`                                                                          | Setiap `path.join(dir, fileName)` diganti `safeJoin(dir, fileName)`. Jika `null` → 400. Wajib cocok `IMAGE_EXT`. Maksimal 15 MB. Di `generate-thumbnail`, `thumbnailFileName` yang diturunkan dari `fileName` juga lewat `safeJoin`. Clamp `width/height` 16–2000 dan `quality` 1–100                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `delete-template`                                                                                  | `requireRole(DASHBOARD_ROLES)`                                                                          | Sudah memakai `basename` + `startsWith`. Ganti dengan `safeJoin` agar konsisten                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `template-image` (A5)                                                                              | **Tetap publik** (gambar template memang boleh dibaca publik per RLS 001)                               | `bucket` hanya boleh `"templates"` (abaikan param lain → 400). `path` lewat `safeStoragePath` + `IMAGE_EXT`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `templates` GET                                                                                    | `requireRole(DASHBOARD_ROLES)`                                                                          | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `templates/create`                                                                                 | `requireTenantAccess(req, body.tenant_id)`                                                              | Jika `tenant_id` kosong → 400                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `templates/update`, `templates/delete`, `templates/save-layout`, `generate-single-thumbnail`       | Ambil template dulu via admin (`select tenant_id`), lalu `requireTenantAccess(req, template.tenant_id)` | Template dengan `tenant_id` null (legacy) → 403                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `regenerate-thumbnails`, `migrate-to-storage`, `cleanup-orphaned-images`                           | `const denied = internalOnly(request); if (denied) return denied;`                                      | Operasi lintas-tenant, jadi hanya untuk script maintenance                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `debug/check-table`                                                                                | `if (process.env.NODE_ENV === "production") return 404` + `internalOnly`                                | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `tenants/[tenantId]/members` (A7)                                                                  | `requireTenantAccess(req, tenantId)`                                                                    | Ganti `auth.admin.listUsers()` (hanya halaman pertama = 50 user, sekaligus bug) dengan query `email_whitelist`/`users` per `user_id`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `users/upsert` (A8)                                                                                | `requireUser`                                                                                           | **Abaikan `id`, `email`, `role`, `password` dari body.** Pakai `auth.ctx.user.id` dan `auth.ctx.email`. Role: user baru → `"user"`, user lama → **tidak diubah** (hapus `role` dari payload update). Kolom `password` tetap diisi placeholder lama (`"oauth_user_no_password"`), tidak pernah dari body                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `email-whitelist/sync` (A8)                                                                        | `requireUser`                                                                                           | Email dari token. Role tidak pernah dari body: baris baru `"user"`, baris lama tidak diubah. Hanya `full_name`, `last_login_at`, `is_verified`, `updated_at` yang di-update                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `email-whitelist/verify` (A10)                                                                     | `requireUser`                                                                                           | Email dari token. Hanya set `is_verified` jika `auth.ctx.user.email_confirmed_at` ada                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `profile` GET/PATCH (A9)                                                                           | `requireUser`                                                                                           | Abaikan `email` dari query/body, pakai `auth.ctx.email`. Pakai `getSupabaseAdmin()`. `username` divalidasi `^[a-z0-9_]{3,50}$`. `avatar_url` harus URL https dengan host Supabase. **Jangan** izinkan update `role`/`subscription`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `profile/username-check`                                                                           | Biarkan (sudah membaca Bearer)                                                                          | —                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `auth/register` (A17)                                                                              | Publik                                                                                                  | Password minimal 8. Ganti `upsert(..., { onConflict: "email" })` dengan `upsert(..., { onConflict: "email", ignoreDuplicates: true })` agar profil/role yang ada tidak tertimpa                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

**Route baru:**

- `src/app/api/tenants/invites/accept/route.ts` — `POST { token }` (A11):
  1. `requireUser`.
  2. Ambil invite via admin `eq("token", token)`. Jika tidak ada, atau `status` bukan `"pending"`/`"active"` → 404. Jika `expires_at` < sekarang → 410.
  3. Role = `["manager","staff"].includes(invite.role) ? invite.role : "staff"`. **Tidak pernah `owner`.**
  4. Jika sudah menjadi member, kembalikan `{ ok: true, tenant_id }`. Jika belum, insert `tenant_members { tenant_id, user_id: auth.ctx.user.id, role, status: "active" }`.
  5. Kembalikan `{ ok: true, tenant_id }`. (Invite boleh dipakai berkali-kali seperti sekarang, jadi status tidak diubah.)
- `src/app/api/subscription/demo/route.ts` — `POST` (A13):
  1. `requireUser`.
  2. Upsert `email_whitelist { email: auth.ctx.email, role: "owner", subscription: true }` via admin.
  3. Tambahkan komentar `// TODO: verify payment here before granting owner when real billing exists`.

Commit: `security: require auth on API routes, fix SSRF and path traversal`

## Fase 5 — Perubahan di client

1. Ganti `fetch` dengan `authFetch` (import dari `@/lib/api/auth-fetch`) di:
   - [auth-context.tsx:135](../src/contexts/AuthContext.tsx#L135) dan [:211](../src/contexts/AuthContext.tsx#L211)
   - [features/auth/service.ts:179](../src/features/auth/service.ts#L179)
   - [use-profile.ts](../src/features/profile/hooks/useProfile.ts) (semua `/api/profile*`; hapus `email` dari query/body karena server mengabaikannya)
   - [useCertificateEmail.ts:122](../src/features/certificates/hooks/useCertificateEmail.ts#L122) (hapus `fromEmail` dari body)
   - [useCertificateGenerate.ts:45](../src/features/certificates/hooks/useCertificateGenerate.ts#L45) dan [:207](../src/features/certificates/hooks/useCertificateGenerate.ts#L207)
   - [useTenantDetail.ts:47](../src/features/tenants/hooks/useTenantDetail.ts#L47)
   - `auth/callback/page.tsx:168`
   - [useProfileForm.ts:62](../src/features/auth/hooks/useProfileForm.ts#L62): **sekaligus perbaiki URL** menjadi `/api/profile/username-check` (A18)
   - `/api/auth/register` di [useLoginModal.ts:100](../src/features/auth/hooks/useLoginModal.ts#L100) tetap `fetch` biasa (belum login).
2. `invite/[token]/page.tsx`: ganti blok `supabaseClient.from("tenant_members").insert(...)` dengan `authFetch("/api/tenants/invites/accept", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ token }) })`. Tangani 404/410 dengan pesan "Undangan tidak ditemukan atau sudah kedaluwarsa".
3. [modern-header.tsx:83-119](../src/components/layout/ModernHeader.tsx#L83-L119) `handleFakeSubscribe`: ganti upsert langsung dengan `authFetch("/api/subscription/demo", { method: "POST" })`, lalu `refreshRole()` seperti sekarang.
4. Open redirect (A14), dua tempat:
   - Di `auth/callback/page.tsx:47`:
     ```ts
     const raw = searchParams.get("next");
     const next =
       raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\") ? raw : "/";
     ```
   - Di [features/auth/service.ts](../src/features/auth/service.ts) `signInWithGoogle`: `currentUrl` diganti `window.location.pathname + window.location.search` (relatif, bukan `href` penuh).
5. Script maintenance: [scripts/regenerate-thumbnails.js:12](../scripts/storage/regenerate-thumbnails.js#L12) tambahkan header `"x-internal-secret": process.env.INTERNAL_API_SECRET` dan muat `dotenv` dari `.env.local` jika belum.

Commit: `security: send bearer token from client, server-side invite & demo subscription, fix open redirect`

## Fase 6 — `next.config.js` (A15, A16, D1 defense-in-depth)

```js
poweredByHeader: false,
images: {
  remotePatterns: [
    { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    { protocol: "https", hostname: "*.supabase.in", pathname: "/storage/v1/object/public/**" },
    // TAMBAHKAN host Supabase self-hosted (dibaca dari NEXT_PUBLIC_SUPABASE_URL saat build, jangan hardcode hostname):
    ...(process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [{ protocol: "https", hostname: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname, pathname: "/storage/v1/object/public/**" }]
      : []),
    ...(process.env.NODE_ENV !== "production"
      ? [{ protocol: "http", hostname: "localhost", port: "*", pathname: "/**" }] : []),
  ],
  formats: ["image/webp"],          // AVIF dimatikan: permukaan serangan advisory RCE AVIF
  unoptimized: process.env.NODE_ENV === "development",
},
async headers() {
  return [{ source: "/(.*)", headers: [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  ]}];
},
```

Pertahankan `redirects()` yang sudah ada. CSP **tidak** ditambahkan sekarang (ada inline script tema di `layout.tsx`); itu di luar cakupan.

Setelah perubahan, cek gambar sertifikat/template masih tampil di `/cek/...` dan `/templates`. Jika host self-hosted ternyata sudah tercover (atau gambar ditampilkan lewat `unoptimized`), sesuaikan.

Commit: `security: harden next.config (headers, image patterns)`

## Fase 7 — RLS database (A12)

Eksekutor **hanya membuat file**. User yang menjalankannya di SQL Editor Supabase, **setelah backup** (`pg_dump`) dan sebaiknya di staging dulu.

**7a. Perubahan kode (eksekutor):** query publik tidak boleh lagi `members(*)`.

- Di [features/certificates/queries.ts](../src/features/certificates/queries.ts), tambahkan `CERT_SELECT_PUBLIC` = sama dengan `CERT_SELECT_FULL` tetapi `members:members(id, name, organization)`.
- Pakai konstanta ini di `getCertificateByNumber`, `getCertificateByPublicId`, lookup by `xid`, dan query pencarian publik (cari di `features/search/` serta fungsi `PublicSearchFilters`).
- Halaman publik hanya memakai `members.name` dan `members.organization` ([CekDetails.tsx:30-35](../src/features/verification/components/CekDetails.tsx#L30-L35)).

**7b. `scripts/sql/audit-rls.sql`** — user menjalankannya dan menyimpan hasilnya:

```sql
select tablename, policyname, roles, cmd, qual, with_check from pg_policies where schemaname in ('public','storage') order by 1,2;
select relname, relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and relkind='r';
select column_name, data_type from information_schema.columns where table_name in ('tenant_members','tenants','certificates','members','email_whitelist') and column_name in ('tenant_id','user_id','owner_user_id','status','role','subscription');
select count(*) filter (where tenant_id is null) as cert_no_tenant from certificates;
select count(*) filter (where tenant_id is null) as member_no_tenant from members;
```

**Checkpoint:** jika `cert_no_tenant`/`member_no_tenant` > 0, data itu harus diberi `tenant_id` dulu. Kalau tidak, data tersebut tidak bisa diedit lagi dari aplikasi. Tanyakan ke user sebelum lanjut.

**7c. `migrations/009_security_rls_hardening.sql`** — jalankan **per blok**, uji aplikasi setelah setiap blok:

```sql
-- Blok 1: helper
create or replace function public.is_tenant_member(p_tenant uuid, p_roles text[] default array['owner','manager','staff'])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from tenants t where t.id = p_tenant and t.owner_user_id = auth.uid())
      or exists (select 1 from tenant_members m where m.tenant_id = p_tenant and m.user_id = auth.uid()
                 and m.status = 'active' and lower(m.role) = any(p_roles));
$$;

-- Blok 2: email_whitelist - kolom privileged hanya bisa diubah service_role
create or replace function public.protect_whitelist_privileged() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(),'') = 'service_role' or current_user in ('postgres','supabase_admin') then return new; end if;
  if tg_op = 'INSERT' then new.role := 'user'; new.subscription := false; return new; end if;
  if new.role is distinct from old.role or new.subscription is distinct from old.subscription
     or new.is_active is distinct from old.is_active or new.email is distinct from old.email then
    raise exception 'privileged columns are read-only';
  end if;
  return new;
end $$;
drop trigger if exists trg_protect_whitelist_privileged on email_whitelist;
create trigger trg_protect_whitelist_privileged before insert or update on email_whitelist
  for each row execute function public.protect_whitelist_privileged();
-- + policy: authenticated hanya boleh insert/update baris dengan email = lower(auth.jwt()->>'email')

-- Blok 3: certificates & scores - tulis hanya oleh anggota tenant
drop policy if exists "Authenticated users can read all certificates" on certificates;
drop policy if exists "Authenticated users can insert certificates" on certificates;
drop policy if exists "Authenticated users can update certificates" on certificates;
drop policy if exists "Authenticated users can delete certificates" on certificates;
create policy cert_member_read   on certificates for select to authenticated using (is_public or is_tenant_member(tenant_id));
create policy cert_member_insert on certificates for insert to authenticated with check (is_tenant_member(tenant_id));
create policy cert_member_update on certificates for update to authenticated using (is_tenant_member(tenant_id)) with check (is_tenant_member(tenant_id));
create policy cert_member_delete on certificates for delete to authenticated using (is_tenant_member(tenant_id));
-- (ulangi pola yang sama untuk tabel scores jika punya tenant_id; jika tidak, via template_id -> templates.tenant_id)

-- Blok 4: members - anon hanya kolom aman, authenticated hanya tenant sendiri
drop policy if exists "Public users can read members" on members;
revoke select on members from anon;
grant select (id, name, organization) on members to anon;
create policy members_public_read on members for select to anon using (true);
create policy members_tenant_all on members for all to authenticated using (is_tenant_member(tenant_id)) with check (is_tenant_member(tenant_id));

-- Blok 5: tenant_members & tenant_invites - insert hanya lewat server (service_role) atau owner tenant
-- (tulis policy berdasarkan hasil audit 7b; target: select = anggota tenant yang sama,
--  insert/update/delete = is_tenant_member(tenant_id, array['owner','manager']))
```

- Sertakan bagian **ROLLBACK** di bawah file untuk setiap blok (`drop policy ...` / `drop trigger ...` serta mengembalikan policy lama dari migrasi 001/003).
- Jika tipe `tenant_id` bukan `uuid` (cek hasil audit), sesuaikan signature fungsi.
- Storage bucket: dari hasil audit `storage` policies, pastikan bucket `profile` hanya bisa ditulis oleh pemilik folder, dan bucket `certificates` hanya bisa ditulis oleh service_role (upload sudah lewat API).

Commit: `security: add RLS audit + hardening migration (manual apply)`

---

## Verifikasi

**Otomatis (eksekutor):**

```bash
export PATH=$HOME/.nvm/versions/node/v24.22.1/bin:$PATH
npm audit --omit=dev            # 0 critical, 0 high di runtime deps
npm run build                   # sukses
npx tsc --noEmit -p . 2>&1 | grep -E "src/(lib/auth|lib/security|lib/api|app/api|features/auth/roles)" # kosong
grep -rn "SUPABASE_SERVICE_ROLE_KEY ||" src            # kosong (fallback anon dihapus)
grep -rn "path.join(.*fileName" src/app/api            # kosong (semua lewat safeJoin)
git ls-files | grep -c "^.env.local$"                  # 0
```

**Uji API dengan curl** (jalankan `npm run build && npm start`, lalu `BASE=http://localhost:3000`). Untuk mengambil token, login di browser lalu jalankan di DevTools console:
`JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('sb-')&&k.endsWith('-auth-token')))).access_token`

| Uji                                                                                                        | Harapan                                                                   |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `curl -X POST $BASE/api/send-certificate -d '{}'` (tanpa token)                                            | 401                                                                       |
| Sama, dengan token staff, `imageUrl: "http://192.168.1.1/"`                                                | 400                                                                       |
| `curl -X POST $BASE/api/upload-to-storage` tanpa token                                                     | 401                                                                       |
| Token staff, `fileName: "../x.png"`                                                                        | 400                                                                       |
| `curl "$BASE/api/template-image?bucket=profile&path=a.png"`                                                | 400                                                                       |
| `curl "$BASE/api/template-image?path=../../x"`                                                             | 400                                                                       |
| `curl -X POST $BASE/api/upload-template -F file=@a.png -F fileName=../../evil.png` dengan token            | 400                                                                       |
| `curl -X POST $BASE/api/users/upsert -d '{"id":"x","email":"orang@lain.com","role":"owner"}'`              | 401                                                                       |
| `curl -X POST $BASE/api/email-whitelist/sync -H "Authorization: Bearer $USER_TOKEN" -d '{"role":"owner"}'` | 200, tapi role di DB **tidak berubah**                                    |
| `curl "$BASE/api/profile?email=orang@lain.com" -H "Authorization: Bearer $TOKEN"`                          | Mengembalikan profil **milik token**, bukan orang lain                    |
| `curl $BASE/api/tenants/<tenant-lain>/members -H "Authorization: Bearer $TOKEN"`                           | 403                                                                       |
| `curl -X POST $BASE/api/regenerate-thumbnails` tanpa `x-internal-secret`                                   | 403                                                                       |
| `curl $BASE/api/debug/check-table` (production build)                                                      | 404                                                                       |
| `curl -I $BASE/`                                                                                           | Ada `X-Frame-Options`, `X-Content-Type-Options`; tidak ada `X-Powered-By` |
| Buka `$BASE/auth/callback?next=https://example.com`                                                        | Mendarat di `/`, bukan example.com                                        |

**Manual end-to-end (setelah Fase 5 dan setelah Fase 7):**

1. Login email/password, Google, dan GitHub. Role terbaca benar.
2. Tombol Subscription (demo) masih menaikkan user ke owner.
3. Buat tenant, kirim link undangan, lalu terima dengan akun kedua. Akun kedua masuk sebagai staff. Undangan kedaluwarsa ditolak.
4. Upload template, atur layout, simpan, lalu template berstatus `ready`.
5. Quick Generate & Wizard Generate (data member + Excel, termasuk dual template). Gambar ter-upload.
6. Kirim email sertifikat. Email diterima dengan lampiran, dan From = `EMAIL_FROM`.
7. Ekspor PDF/PNG di `/certificates` dan di `/cek/...` (jspdf 4).
8. Import member dari Excel (xlsx 0.20.3).
9. Buka `/cek/<nomor>` dan `/c/<xid>` dalam keadaan **logout**. Nama & organisasi tampil. Pencarian publik di beranda jalan.
10. Edit profil & ganti avatar. Cek username berfungsi (endpoint A18 sudah benar).
11. Setelah Fase 7: akun staff tenant A **tidak bisa** melihat atau mengubah sertifikat tenant B (coba via DevTools: `supabaseClient.from('certificates').update({name:'x'}).eq('tenant_id','<B>')` → 0 baris terpengaruh).

## Di luar cakupan (dicatat untuk nanti)

- Migrasi Tailwind 3 → 4 (menutup D8).
- Content-Security-Policy (mulai dengan `Content-Security-Policy-Report-Only`).
- Rate limiting untuk `/api/auth/register` dan `/api/send-certificate` (perlu store bersama, karena PM2 cluster).
- Menghapus `console.log` yang mencetak email/role.
- Mematikan `ignoreBuildErrors` / `eslint.ignoreDuringBuilds` dan membereskan error TypeScript.
- Race condition `certificate_no` / `check_number` (sebaiknya dipindah ke sequence/fungsi DB).
