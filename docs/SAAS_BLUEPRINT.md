# Blueprint Transformasi Commercial SaaS — Certify

Dokumen ini berisi hasil audit teknis codebase Certify saat ini serta arsitektur target, desain skema Supabase (PostgreSQL + RLS + RPC), sistem billing deposit/kredit, retensi penyimpanan 10 tahun, kesiapan internasional (i18n, timezone, locale, multi-currency), pluggable e-Sign, dan milestone implementasi bertahap.

---

## 1. Audit Codebase Saat Ini & Gap Analysis

### 1.1 Fondasi yang Sudah Siap Dipakai

| Area                      | Kondisi Aktual                                                                                                                                                                                                                                                                                                               | Referensi                                                                                                    |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Framework & Toolchain** | Next.js `16.4.6` (App Router, Turbopack, `typedRoutes: true`), React 19, TypeScript strict, 57 file test / 407 unit test Vitest lulus. Rute `(legacy)` sudah dibersihkan seluruhnya.                                                                                                                                         | `next.config.js`                                                                                             |
| **Auth & Session**        | `@supabase/ssr` berbasis cookie, validasi identitas server-side via `auth.getUser()` + `React.cache()`, guard Server Action per slug (`organizationForAction`).                                                                                                                                                              | `src/lib/auth/session.ts`, `src/proxy.ts`                                                                    |
| **Database & RLS**        | Shared schema + `tenant_id` + RLS aktif di seluruh 9 tabel (`profiles`, `tenants`, `tenant_members`, `tenant_invites`, `members`, `templates`, `certificates`, `certificate_counters`, `certificate_render_data`), helper `private.is_tenant_member` & `private.is_tenant_owner`, serta RPC atomik `next_certificate_seq()`. | `supabase/migrations/`                                                                                       |
| **Ekstensi Supabase**     | `pg_net` (`0.20.3`) & `pgcrypto` (`1.3`) sudah aktif; `pg_cron` (`1.6.4`), `pgmq` (`1.5.1`), dan `pgtap` tersedia dan siap diaktifkan.                                                                                                                                                                                       | Instance `supabase-certify`                                                                                  |
| **Certificate Engine**    | Render PNG/PDF vektor (`pdf-lib`), ekspor ZIP tanpa dependensi, bulk email + pelacakan `email_sent_at`, bulk re-render, serta pre-flight hook `beforeIssue?: BeforeIssueCheck`.                                                                                                                                              | `src/features/certificates/hooks/useCertificateGenerate.ts`, `src/features/certificates/generate-helpers.ts` |

### 1.2 Gap Kritis Menuju Commercial SaaS

1. **Celah Bypass Billing pada Penerbitan Sertifikat (CRITICAL):**
   - `src/features/certificates/mutations.ts` (`createCertificate`) dan policy `certificates_insert_tenant_member` pada `supabase/migrations/20261202102034_certificates.sql` masih mengizinkan `INSERT` langsung dari role `authenticated`.
   - **Risiko:** Pengguna dapat memanggil REST API Supabase langsung dan menerbitkan sertifikat tanpa pemotongan kredit.
   - **Solusi:** Cabut izin `INSERT` langsung untuk role `authenticated` pada `public.certificates`, lalu wajibkan seluruh penerbitan melewati PostgreSQL RPC `issue_certificate_with_credit(...)`.
2. **Isolasi Supabase Storage Belum Berbasis Tenant (CRITICAL):**
   - Policy pada `supabase/migrations/20261202102036_storage.sql` untuk bucket `templates`, `tenants`, dan `certificates` hanya memeriksa `private.is_dashboard_user()`, belum memverifikasi kepemilikan `tenant_id`.
   - **Solusi:** Terapkan prefix path `{tenant_id}/...` dan tegakkan RLS `storage.objects` terhadap `(storage.foldername(name))[1]::uuid` dengan `private.is_tenant_member(...)`.
3. **Endpoint Demo Subscription Terbuka (CRITICAL):**
   - `src/app/api/subscription/demo/route.ts` langsung mengubah pemanggil menjadi `owner` dan `subscription = true` tanpa verifikasi pembayaran. Endpoint ini wajib dihapus dan diganti flow self-service tenant onboarding + top-up wallet.
4. **Role Platform & Tenant Masih Tercampur:**
   - `src/features/auth/roles.ts` dan `src/lib/auth/session-types.ts` masih memakai `owner | manager | staff | user`. Belum ada pemisahan tegas antara **Platform / Internal Roles** (`Admin Certify`, `Team Certify`, `Billing Certify`, `Support Certify`) dan **Tenant / Customer Roles** (`Admin Tenant`, `Team Tenant`, `User`).
5. **Belum Ada Billing Kredit, Retensi 10 Tahun, & Audit Log:**
   - `certificates.expired_date` adalah _masa berlaku kompetensi_ yang dicetak pada sertifikat. Belum ada `storage_expires_at` untuk retensi penyimpanan **10 tahun**, wallet/ledger/promo/invoice, ataupun `audit_logs`.
6. **Hardcoded Bahasa Indonesia & Timezone `Asia/Jakarta`:**
   - `src/contexts/language/config.ts` menetapkan `DEFAULT_LANGUAGE = "id"`.
   - Terdapat 43 kemunculan `Asia/Jakarta` / `id-ID` ter-hardcode di lintas file (`RecipientsContent`, `IssueHistory`, `OverviewContent`, `certificates/server.ts`, `verification/service.ts`, `TeamContent`, `SettingsContent`, dll.).
   - Belum tersedia deteksi timezone user otomatis, format lokal dinamis, maupun multi-currency.

---

## 2. Arsitektur Database & ERD (Shared Schema + `tenant_id` + RLS)

Seluruh arsitektur tetap menggunakan **shared schema (`public`) + kolom `tenant_id` + Row Level Security (RLS)** dengan helper `SECURITY DEFINER` di schema `private`.

```mermaid
erDiagram
  profiles ||--o{ tenant_members : "belongs_to"
  tenants ||--o{ tenant_members : "has_members"
  tenants ||--|| tenant_wallets : "owns_wallet"
  tenant_wallets ||--o{ credit_ledger : "records_immutable"
  tenants ||--o{ topup_orders : "creates"
  promo_codes ||--o{ topup_orders : "discounts"
  promo_codes ||--o{ credit_ledger : "discounts"
  topup_orders ||--o| invoices : "generates"
  topup_orders ||--o{ payment_events : "webhooks"
  tenants ||--o{ certificates : "issues"
  certificates ||--o{ retention_renewals : "extends_10y"
  certificates ||--o{ certificate_signatures : "e_signs"
  tenants ||--o{ api_keys : "integrates"
  tenants ||--o{ webhook_endpoints : "subscribes"
  tenants ||--o{ audit_logs : "audits"
  tenants ||--o{ notifications : "alerts"
```

### 2.1 Skema Tabel SaaS (`supabase/migrations/`)

#### A. RBAC 2-Layer & Preferensi Global

- **`public.profiles` (alter):**
  - `platform_role text null check (platform_role in ('admin_certify', 'team_certify', 'billing_certify', 'support_certify'))`
  - `preferred_locale text not null default 'en'`
  - `timezone text not null default 'UTC'`
- **`public.tenant_members` (alter + migrasi nilai):**
  - Role organisasi menjadi `'admin_tenant'`, `'team_tenant'`, `'user'` (migrasi data existing: `owner` → `admin_tenant`, `manager`/`staff` → `team_tenant`).
- **`public.tenants` (alter):**
  - `billing_currency text not null default 'USD'`
  - `default_timezone text not null default 'UTC'`
  - `country_code text`
  - `tax_id text`
  - `billing_email text`
  - `is_suspended boolean not null default false`
- **Custom Access Token Hook (`private.custom_access_token_hook`):**
  - Menyuntikkan `platform_role` ke `app_metadata` JWT, sementara akses tenant tetap dievaluasi real-time di helper `private.is_tenant_member(p_tenant, p_roles)` agar pencabutan role bekerja seketika.

#### B. Billing Deposit / Credit, Pricing PPP Global & Multi-Currency

> **Model Nilai:** _Monetary Wallet_ per mata uang tetap tenant dengan seluruh nominal disimpan sebagai **integer minor unit** (`bigint` — mis. `IDR` dalam Rupiah bulat, `USD`/`EUR`/`SGD`/`GBP` dalam sen) agar bebas error _floating-point_ dan selisih kurs.

##### Matriks Pricing & Benchmark Pasar Global (PPP-Calibrated)

Kompetitor global sertifikat digital (seperti Certifier, Accredible, Sertifier) rata-rata mengenakan biaya efektif **\$0.35–\$1.00 per sertifikat** pada paket komersial. Mengingat struktur harga pay-as-you-go dengan retensi penyimpanan **10 tahun**, tarif dasar internasional ditetapkan di kisaran **\$0.50/sertifikat** (jauh lebih sehat secara margin terhadap fee kartu internasional Stripe ~2.9% + \$0.30, namun tetap kompetitif):

| Mata Uang           | Gateway      | Terbit (`issue_certificate`) | Promo 50%                   | Perpanjangan 10 Thn (`renew_retention_10y`) | Minimal Top-Up & Preset Paket                                           |
| ------------------- | ------------ | ---------------------------- | --------------------------- | ------------------------------------------- | ----------------------------------------------------------------------- |
| **IDR** (Indonesia) | **Midtrans** | `2000` (Rp2.000)             | `1000` (Rp1.000)            | `2000` (Rp2.000)                            | Min Rp50.000 (Preset: Rp50rb, Rp100rb, Rp250rb, Rp500rb, Rp1jt, Custom) |
| **USD** (Global)    | **Stripe**   | `50` (\$0.50)                | `25` (\$0.25)               | `50` (\$0.50)                               | Min \$20 (Preset: \$20, \$50, \$100, \$250, \$500, Custom)              |
| **EUR** (Eropa)     | **Stripe**   | `45` (€0.45)                 | `22`–`23` (€0.22–€0.23)     | `45` (€0.45)                                | Min €20 (Preset: €20, €50, €100, €250, €500, Custom)                    |
| **SGD** (Singapura) | **Stripe**   | `65` (S\$0.65)               | `32`–`33` (S\$0.32–S\$0.33) | `65` (S\$0.65)                              | Min S\$25 (Preset: S\$25, S\$65, S\$130, S\$325, Custom)                |
| **GBP** (Inggris)   | **Stripe**   | `40` (£0.40)                 | `20` (£0.20)                | `40` (£0.40)                                | Min £20 (Preset: £20, £50, £100, £250, £500, Custom)                    |

**Aturan Anti-Arbitrase Mata Uang:**

- `tenants.billing_currency` ditentukan saat onboarding tenant (berdasarkan negara/pilihan awal: Indonesia → `IDR`, Internasional → `USD`/`EUR`/`SGD`/`GBP`).
- Setelah transaksi top-up atau pemotongan pertama terjadi, `billing_currency` **terkunci permanen** pada wallet tersebut untuk mencegah _currency arbitrage_ (mengisi saldo dalam IDR lalu dipakai menerbitkan dengan tarif negara lain).

| Tabel                    | Kolom Kunci & Catatan                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public.pricing_catalog` | `id`, `action_code` (`issue_certificate` \| `renew_retention_10y` \| `esign_document`), `currency`, `unit_price_minor bigint`, `is_active`, `effective_from`. Nilai default mengikuti matriks PPP di atas (`IDR` 2000, `USD` 50, dst.).                                                                                                                                                                                                              |
| `public.promo_codes`     | `id`, `code unique`, `applies_to` (`topup` \| `issue` \| `renewal` \| `all`), `discount_type` (`percent` \| `fixed_minor`), `discount_value`, `currency` (nullable untuk persen), `max_redemptions`, `redeemed_count`, `valid_from`, `valid_until`, `tenant_id` (nullable = promo global), `is_active`. Mendukung promo mis. diskon 50% (Rp2.000 → Rp1.000 atau \$0.50 → \$0.25).                                                                    |
| `public.tenant_wallets`  | `tenant_id pk`, `currency text not null`, `balance_minor bigint not null default 0 check (balance_minor >= 0)`, `reserved_minor bigint not null default 0`, `low_balance_threshold_minor bigint`, `updated_at`.                                                                                                                                                                                                                                      |
| `public.credit_ledger`   | _Append-only / immutable_ (tanpa `UPDATE`/`DELETE` policy): `id`, `tenant_id`, `entry_type` (`topup` \| `issue_debit` \| `renewal_debit` \| `esign_debit` \| `refund` \| `promo_bonus` \| `manual_adjustment`), `amount_minor bigint`, `balance_after_minor bigint`, `currency`, `unit_price_minor`, `discount_minor`, `promo_code_id`, `reference_type`, `reference_id`, `idempotency_key unique`, `actor_user_id`, `metadata jsonb`, `created_at`. |
| `public.topup_orders`    | `id`, `tenant_id`, `order_no unique`, `currency`, `subtotal_minor`, `discount_minor`, `tax_minor`, `total_minor`, `credit_amount_minor`, `promo_code_id`, `provider` (`stripe` \| `midtrans` \| `manual_transfer`), `provider_session_id`, `status` (`pending` \| `paid` \| `failed` \| `expired` \| `refunded`), `paid_at`, `created_by`, `created_at`.                                                                                             |
| `public.invoices`        | `id`, `tenant_id`, `topup_order_id unique`, `invoice_no unique`, `billing_snapshot jsonb`, `currency`, `total_minor`, `pdf_storage_path`, `issued_at`.                                                                                                                                                                                                                                                                                               |
| `public.payment_events`  | `id`, `provider`, `provider_event_id unique` (idempotency webhook), `payload jsonb`, `processed_at`, `status`.                                                                                                                                                                                                                                                                                                                                       |

#### C. Retensi Penyimpanan 10 Tahun & Perpanjangan

- **`public.certificates` (alter):**
  - `storage_expires_at timestamptz not null default (now() + interval '10 years')` _(terpisah dari `expired_date` masa berlaku kompetensi)_.
  - `retention_status text not null default 'active' check (retention_status in ('active', 'expiring_soon', 'grace_period', 'archived'))`
  - `retention_notified_stage text` (`null` \| `'90d'` \| `'30d'` \| `'7d'` \| `'expired'`)
  - `last_renewed_at timestamptz`
  - `issue_price_minor bigint`, `issue_currency text`
- **`public.retention_renewals`:** `id`, `certificate_id`, `tenant_id`, `previous_expires_at`, `new_expires_at`, `years_added int default 10`, `ledger_entry_id`, `renewed_by`, `created_at`.
- **Job Terjadwal (`pg_cron` harian `0 1 * * *` UTC):** Memperbarui status H-90 (`expiring_soon`), mengaktifkan _grace period_ 30 hari setelah `storage_expires_at` sebelum `archived` (mencegah penghapusan mendadak saat telat top-up), dan mengirim notifikasi in-app + email ke `admin_tenant` / `billing_email`.

#### D. Modul Standar SaaS & Tahap 2 (Pluggable e-Sign)

- **`public.audit_logs` _(immutable)_:** `id`, `tenant_id`, `actor_user_id`, `actor_role`, `action`, `resource_type`, `resource_id`, `ip_address`, `user_agent`, `metadata jsonb`, `created_at`.
- **`public.notifications`:** `id`, `tenant_id`, `user_id`, `type`, `title`, `body`, `action_url`, `read_at`, `created_at`.
- **`public.api_keys`:** `id`, `tenant_id`, `name`, `key_prefix`, `key_hash` (SHA-256), `scopes text[]`, `last_used_at`, `expires_at`, `revoked_at`, `created_by`.
- **`public.webhook_endpoints` & `public.webhook_deliveries`:** Event outbound untuk `certificate.issued`, `certificate.emailed`, `certificate.signed`, `retention.expiring`.
- **Portal End-User (`/my-certificates`):** Halaman khusus role `User` (penerima) untuk melihat seluruh sertifikat atas namanya/emailnya lintas organisasi, mengunduh PDF, dan membagikan tautan verifikasi.
- **Tahap 2 — `public.signing_configurations`:** `id`, `tenant_id`, `provider` (`privy` \| `peruri` \| `mekari_sign` \| `docusign`), `environment` (`sandbox` \| `production`), `encrypted_credentials`, `default_signer_config jsonb`, `is_active`.
- **Tahap 2 — `public.certificate_signatures`:** `id`, `certificate_id`, `tenant_id`, `provider`, `external_request_id`, `status` (`pending` \| `in_progress` \| `signed` \| `failed` \| `revoked`), `signed_pdf_url`, `document_sha256`, `signer_name`, `signer_email`, `signed_at`, `provider_metadata jsonb`, `ledger_entry_id`, `created_at`.

---

## 3. Operasi Atomik (PostgreSQL RPC `SECURITY DEFINER`)

Seluruh operasi saldo & penerbitan berjalan di dalam satu transaksi database dengan `SELECT ... FOR UPDATE` pada `tenant_wallets` untuk menjamin **zero race condition** dan **zero negative balance**.

| RPC Function                           | Akses                              | Alur Atomik                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public.issue_certificate_with_credit` | `admin_tenant`, `team_tenant`      | Cek `idempotency_key` → verifikasi `is_tenant_member` & tenant aktif → lock `tenant_wallets FOR UPDATE` → hitung harga `pricing_catalog` + validasi `promo_codes` → tolak dengan `INSUFFICIENT_CREDITS` jika saldo kurang → potong saldo → tulis `credit_ledger` (`issue_debit`) → insert `certificates` (`storage_expires_at = now() + '10 years'`) → tulis `audit_logs`. |
| `public.check_issue_quote`             | `admin_tenant`, `team_tenant`      | Pre-flight read-only untuk UI Wizard & `beforeIssue`: menghitung `unit_price`, `discount`, `total_cost`, `current_balance`, `sufficient`, `shortfall`.                                                                                                                                                                                                                     |
| `public.apply_topup_payment`           | `service_role` (Webhook)           | Insert `payment_events` (`ON CONFLICT DO NOTHING`) → lock `topup_orders` & `tenant_wallets FOR UPDATE` → ubah status order ke `paid` → tambah saldo → tulis `credit_ledger` (`topup`) → buat record `invoices` → tulis `audit_logs`.                                                                                                                                       |
| `public.renew_certificate_retention`   | `admin_tenant`, `team_tenant`      | Lock wallet (`FOR UPDATE`) → validasi seluruh `certificate_id` milik `p_tenant_id` → hitung `count × tarif renew_retention_10y` → potong saldo → tulis `credit_ledger` (`renewal_debit`) → perpanjang `storage_expires_at = GREATEST(storage_expires_at, now()) + interval '10 years'`, `retention_status = 'active'` → tulis `retention_renewals` + `audit_logs`.         |
| `public.admin_adjust_wallet`           | `admin_certify`, `billing_certify` | Koreksi/refund/manual top-up oleh tim internal dengan alasan wajib → tulis `credit_ledger` (`manual_adjustment`) + `audit_logs`.                                                                                                                                                                                                                                           |

---

## 4. Matriks RBAC (Platform & Tenant Roles)

| Capability / Resource                                    | `Admin Certify` | `Team Certify` | `Billing Certify` | `Support Certify` |  `Admin Tenant`  |   `Team Tenant`   | `User` (Penerima) |
| -------------------------------------------------------- | :-------------: | :------------: | :---------------: | :---------------: | :--------------: | :---------------: | :---------------: |
| Kelola Staff Platform & Pricing Global                   |       ✅        |       ❌       |        ❌         |        ❌         |        ❌        |        ❌         |        ❌         |
| Kelola Promo Code & Manual Adjustment Wallet             |       ✅        |       ❌       |        ✅         |        ❌         |        ❌        |        ❌         |        ❌         |
| Lihat Semua Tenant, Invoice & Revenue Analytics          |       ✅        |   Read-only    |        ✅         |     Read-only     |        ❌        |        ❌         |        ❌         |
| Suspend / Unsuspend Tenant                               |       ✅        |       ❌       |   ✅ (billing)    |        ❌         |        ❌        |        ❌         |        ❌         |
| Diagnostics & Read-Only Support View (Tercatat Audit)    |       ✅        |       ✅       |        ❌         |        ✅         |        ❌        |        ❌         |        ❌         |
| Kelola Profil Org, Tim Tenant, API Key, Webhook          |       ❌*       |       ❌       |        ❌         |        ❌         | ✅ (Org sendiri) |        ❌         |        ❌         |
| Top-Up Kredit, Lihat Ledger & Unduh Invoice              |       ❌*       |       ❌       |     ✅ (All)      |        ❌         | ✅ (Org sendiri) | Read-only (saldo) |        ❌         |
| Buat/Edit Template & Terbitkan/Perpanjang Sertifikat     |       ❌*       |       ❌       |        ❌         |        ❌         | ✅ (Org sendiri) | ✅ (Org sendiri)  |        ❌         |
| Hapus Sertifikat / Batch / Penerima                      |       ❌*       |       ❌       |        ❌         |        ❌         | ✅ (Org sendiri) |        ❌         |        ❌         |
| Portal Penerima (`/my-certificates`) & Verifikasi Publik |       ✅        |       ✅       |        ✅         |        ✅         |        ✅        |        ✅         |   ✅ (Miliknya)   |

_\*`Admin Certify` tidak langsung mengubah data operasional tenant kecuali melalui jalur support yang diaudit di `audit_logs`._

Modul terpusat `src/lib/auth/permissions.ts` akan menjadi _single source of truth_ antara UI, Server Actions, API Routes, dan RLS, ditambah route group `/admin/*` khusus untuk Platform Roles.

---

## 5. Kesiapan Pasar Internasional (i18n, Timezone, Locale, Multi-Currency)

1. **Bahasa Default English + Multi-Bahasa (`src/contexts/language/`):**
   - `DEFAULT_LANGUAGE` diubah menjadi `"en"`.
   - Prioritas resolusi server (`getLanguage()`): cookie `ecert-language` → `profiles.preferred_locale` → header `Accept-Language` (`id*` → `id`, lainnya → `en`) → `"en"`.
2. **Deteksi Timezone Otomatis & Penyimpanan UTC:**
   - Database menyimpan seluruh timestamp sebagai `timestamptz` (UTC).
   - Komponen ringan `TimezoneSync` di `(site)/layout.tsx` mendeteksi `Intl.DateTimeFormat().resolvedOptions().timeZone` dan menyinkronkan ke cookie `ecert-tz`.
   - Helper `getUserTimeZone()` membaca `ecert-tz` → `profiles.timezone` → `tenants.default_timezone` → `"UTC"`.
   - Seluruh 43 hardcode `Asia/Jakarta` dan `id-ID` diganti dengan `src/lib/i18n/format.ts` (`formatDate`, `formatDateTime`, `formatNumber`, `formatMoney`).
3. **Multi-Currency & Dual Payment Gateway (Midtrans + Stripe):**
   - Interface `PaymentGatewayAdapter` (`src/lib/billing/gateways/`) merutekan pembayaran otomatis berdasarkan `tenants.billing_currency`:
     - **`IDR` → Midtrans** (Snap / Core API: QRIS, Virtual Account BCA/BNI/BRI/Mandiri/Permata, GoPay/ShopeePay). Webhook `/api/webhooks/midtrans` memverifikasi signature `SHA-512(order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY)` sebelum memanggil `apply_topup_payment`.
     - **Global (`USD`, `EUR`, `SGD`, `GBP`, dll.) → Stripe** (Checkout Session: Kartu Kredit/Debit internasional, Apple Pay, Google Pay, Link). Webhook `/api/webhooks/stripe` memverifikasi header `Stripe-Signature` HMAC sebelum memanggil `apply_topup_payment`.
   - Kedua webhook wajib bersifat **idempotent** menggunakan kunci unik `payment_events(provider, provider_event_id)` agar _webhook retry_ tidak pernah menggandakan saldo.

---

## 6. Arsitektur Pluggable Digital Signature (Tahap 2)

```ts
// src/lib/esign/types.ts
export interface ESignProvider {
  readonly id: "privy" | "peruri" | "mekari_sign" | "docusign";
  createSigningRequest(input: {
    certificateId: string;
    pdfBytes: Uint8Array;
    documentSha256: string;
    signer: { name: string; email: string; externalId?: string };
    visualStamp?: { page: number; x: number; y: number; width: number; height: number };
    callbackUrl: string;
  }): Promise<{ externalRequestId: string; signingUrl?: string }>;
  verifyWebhookSignature(req: Request, rawBody: string): Promise<boolean>;
  parseWebhook(payload: unknown): ParsedESignEvent;
  downloadSignedPdf(externalRequestId: string): Promise<Uint8Array>;
}
```

- Alur asinkron: pemotongan kredit `esign_document` atomik → hitung `SHA-256` PDF → request ke adapter vendor → webhook `/api/webhooks/esign/[provider]` memverifikasi signature HMAC/RSA → unggah PDF tertanda tangan ke `{tenant_id}/signed/...` → tampilkan badge **Digitally Signed** + hash verifikasi di `/cek/...`.

---

## 7. Roadmap Milestone Implementasi

| Milestone                                                    | Fokus & Deliverable Utama                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **M1 — Global i18n, Timezone & Localization Foundation**     | Ubah default bahasa ke `en` + `Accept-Language`, deteksi timezone otomatis (`ecert-tz`), hapus 43 hardcode `Asia/Jakarta` & `id-ID`, buat `src/lib/i18n/format.ts` (`formatDate`, `formatDateTime`, `formatMoney`, `formatNumber`), tambah kolom `preferred_locale`, `timezone`, `billing_currency` di DB.                                 |
| **M2 — 2-Layer RBAC, Storage Isolation & Audit Log**         | Migrasi role (`platform_role` + `admin_tenant` / `team_tenant` / `user`), `src/lib/auth/permissions.ts`, perketat RLS `storage.objects` per-tenant (`{tenant_id}/...`), hapus `/api/subscription/demo`, buat tabel `audit_logs`, serta portal penerima `/my-certificates` untuk role `User`.                                               |
| **M3 — Credit Wallet, Pricing/Promo & Atomic Issuance**      | Migrasi `pricing_catalog`, `promo_codes`, `tenant_wallets`, `credit_ledger`, `topup_orders`, `invoices`, `payment_events`; buat RPC `check_issue_quote` & `issue_certificate_with_credit` (cabut direct client `INSERT` di `certificates`); sambungkan ke `beforeIssue` di `useCertificateGenerate.ts`; buat halaman `/org/[org]/billing`. |
| **M4 — Payment Gateway Integration (Midtrans + Stripe)**     | Implementasi `PaymentGatewayAdapter` untuk **Midtrans (IDR)** dan **Stripe (Global)** + checkout top-up + webhook idempotent (`/api/webhooks/midtrans`, `/api/webhooks/stripe`) + generate invoice PDF otomatis + notifikasi top-up berhasil.                                                                                              |
| **M5 — 10-Year Retention Tracking, Notifications & Renewal** | Migrasi `storage_expires_at`, `retention_status`, `retention_renewals`, `notifications`; RPC `renew_certificate_retention`; `pg_cron` harian untuk H-90/H-30/H-7 + grace period 30 hari + email reminder; UI filter & perpanjangan massal di `/org/[org]/sertifikat` + bell notifikasi di `AppShell`.                                      |
| **M6 — Platform Superadmin Console (`/admin`)**              | Dashboard khusus `Admin Certify`, `Team Certify`, `Billing Certify`, `Support Certify`: manajemen tenant, pricing catalog, promo code, manual adjustment wallet, laporan pendapatan & konsumsi kredit, serta audit log viewer.                                                                                                             |
| **M7 — B2B API Keys, Webhooks & Pluggable e-Sign (Tahap 2)** | Manajemen API Key + REST API penerbitan B2B, outbound webhooks, serta interface `ESignProvider` + skema `signing_configurations` / `certificate_signatures` + sandbox provider siap sambung ke Privy/Peruri/Mekari/DocuSign.                                                                                                               |

---

## 8. Keputusan Terkunci & Poin Pematangan Plan Selanjutnya

### 8.1 Keputusan yang Sudah Terkunci

1. **Model Saldo & Pricing:** **Monetary Wallet** per mata uang tetap tenant (`bigint` minor unit) dengan tarif PPP global — Indonesia **Rp2.000/sertifikat** (`IDR`), pasar internasional **\$0.50/sertifikat** (`USD`, setara `EUR €0.45` / `SGD S$0.65` / `GBP £0.40`), mendukung promo diskon persen/nominal serta minimal top-up untuk menjaga margin gateway.
2. **Payment Gateway:** Integrasi **Midtrans** (untuk transaksi `IDR` di Indonesia) + **Stripe** (untuk transaksi global non-`IDR`) secara bersamaan pada Milestone M4.
3. **Status Kerja Saat Ini:** Fokus pada **pematangan rancangan / plan terlebih dahulu** sebelum eksekusi coding M1–M7 dimulai.

### 8.2 Poin Plan Penting yang Masih Perlu Difinalisasi Sebelum Eksekusi

1. **Bonus Trial Onboarding:** Apakah tenant baru mendapat saldo uji coba gratis (mis. Rp10.000 / 5 sertifikat di IDR atau \$2.50 / 5 sertifikat di USD, dengan _watermark_ atau tanpa watermark) untuk menekan friksi aktivasi pengguna baru?
2. **Kebijakan Pajak (PPN / VAT):** Apakah harga Rp2.000 / \$0.50 sudah _tax-inclusive_, atau ditambah PPN 11% (Indonesia) / Stripe Tax (global) saat top-up di `topup_orders.tax_minor`?
3. **Kebijakan Biaya Kegagalan & Refund:** Saldo hanya dipotong jika render & penyimpanan berhasil (atau di-refund otomatis ke `credit_ledger` jika proses backend gagal), serta aturan apakah saldo top-up bersifat _non-refundable_ kecuali klaim dukungan tertentu.
4. **Kebijakan Masa Retensi & Arsip:** Konfirmasi durasi _grace period_ setelah tahun ke-10 (usulan: 30 hari dengan status `grace_period` sebelum `archived`/penghapusan objek Storage) serta mekanisme perpanjangan parsial per batch vs per sertifikat.
