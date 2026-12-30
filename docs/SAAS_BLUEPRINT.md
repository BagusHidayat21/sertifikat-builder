# Blueprint Transformasi Commercial SaaS — Certivo

Dokumen ini berisi hasil audit teknis codebase Certivo saat ini serta arsitektur target, desain skema Supabase (PostgreSQL + RLS + RPC), sistem billing deposit/kredit, retensi penyimpanan 10 tahun, kesiapan internasional (i18n, timezone, locale, multi-currency), pluggable e-Sign, dan milestone implementasi bertahap.

---

## 1. Audit Codebase Saat Ini & Gap Analysis

### 1.1 Fondasi yang Sudah Siap Dipakai

| Area                      | Kondisi Aktual                                                                                                                                                                                                                                                                                                               | Referensi                                                                                                    |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Framework & Toolchain** | Next.js `16.4.6` (App Router, Turbopack, `typedRoutes: true`), React 19, TypeScript strict, **60 file test / 424 unit test** Vitest lulus, ESLint strict (7 aturan React Compiler & TS `"error"`, 0 error/0 warning). Rute `(legacy)` sudah dibersihkan seluruhnya. | `next.config.js`, `eslint.config.mjs` |
| **Auth & Session**        | `@supabase/ssr` berbasis cookie, validasi identitas server-side via `auth.getUser()` + `React.cache()`, guard Server Action per slug (`organizationForAction`), modul RBAC terpusat `src/lib/auth/permissions.ts`. | `src/lib/auth/session.ts`, `src/lib/auth/permissions.ts`, `src/proxy.ts` |
| **Database & RLS**        | Shared schema + `tenant_id` + RLS aktif di seluruh **10 tabel** (`profiles`, `tenants`, `tenant_members`, `tenant_invites`, `members`, `templates`, `certificates`, `certificate_counters`, `certificate_render_data`, `audit_logs`), helper `private.*` (termasuk isolasi storage M2), serta **6 RPC publik** (`next_certificate_seq`, `tenant_team`, `list_my_certificates`, + 3 RPC scaling di migrasi lokal `20261222010323_audit_scaling_rpcs.sql`). | `supabase/migrations/` (16 file) |
| **i18n & Timezone (M1)**  | `DEFAULT_LANGUAGE = "en"` dengan deteksi `Accept-Language`, komponen `TimezoneSync` (`ecert-tz`), dan helper format lokal `src/lib/i18n/format.ts` (`formatDate`, `formatDateTime`, `formatNumber`, `formatMoney`). | `src/contexts/language/config.ts`, `src/lib/i18n/` |
| **RBAC, Audit & Storage (M2)** | Kolom `platform_role`, tabel immutable `public.audit_logs`, portal penerima `/my-certificates`, helper storage per-tenant/profile (`private.can_access_tenant_storage`, `private.can_write_tenant_storage`, `private.can_access_profile_storage`, `private.can_write_profile_storage`), dan endpoint `api/subscription/demo` sudah dihapus. | `supabase/migrations/20261221*.sql`, `src/lib/audit/server.ts` |
| **Ekstensi Supabase**     | `pg_net` (`0.20.3`) & `pgcrypto` (`1.3`) sudah aktif; `pg_cron` (`1.6.4`), `pgmq` (`1.5.1`), dan `pgtap` tersedia dan siap diaktifkan. | Instance `supabase-certivo` |
| **Certificate Engine**    | Render PNG/PDF vektor (`pdf-lib`), ekspor ZIP tanpa dependensi, bulk email + pelacakan `email_sent_at`, bulk re-render, serta pre-flight hook `beforeIssue?: BeforeIssueCheck`. | `src/features/certificates/generation/generate-single.ts`, `src/features/certificates/hooks/useIssueRun.ts`, `src/features/certificates/generate-helpers.ts` |

### 1.2 Gap Kritis Menuju Commercial SaaS (Sisa M3–M7)

1. **~~Celah Bypass Billing pada Penerbitan Sertifikat~~ (SELESAI pada M3):**
   - `INSERT` langsung untuk role `authenticated` pada `public.certificates` sudah dicabut (`20261224010000_m3_billing_and_atomic_issuance.sql`), dan `src/features/certificates/mutations.ts` (`createCertificate`) kini memanggil PostgreSQL RPC atomik `issue_certificate_with_credit(...)`.
2. **Isolasi Supabase Storage (M2 selesai sebagian, verifikasi prefix legacy di M3):**
   - Helper `private.can_access_tenant_storage`, `private.can_write_tenant_storage`, `private.can_access_profile_storage`, dan `private.can_write_profile_storage` sudah ditambahkan di migrasi M2 (`20261221130000` & `20261221133000`).
3. **~~Endpoint Demo Subscription Terbuka~~ (SELESAI — dihapus pada M2):**
   - `src/app/api/subscription/demo/route.ts` sudah dihapus.
4. **Penyelarasan Nilai Role di DB:**
   - `src/lib/auth/permissions.ts` dan `profiles.platform_role` sudah ada (M2), sedangkan `tenant_members.role` masih memakai nilai lama (`owner | manager | staff`) hingga transisi penuh ke `admin_tenant | team_tenant | user` diselesaikan.
5. **Belum Ada Billing Kredit & Retensi 10 Tahun (M3–M5):**
   - `certificates.expired_date` adalah _masa berlaku kompetensi_ yang dicetak pada sertifikat. Belum ada `storage_expires_at` untuk retensi penyimpanan **10 tahun** maupun tabel wallet/ledger/promo/invoice (`audit_logs` sudah aktif di M2).
6. **~~Hardcoded Bahasa Indonesia & Timezone `Asia/Jakarta`~~ (SELESAI pada M1):**
   - `DEFAULT_LANGUAGE = "en"`, `Accept-Language` fallback, `TimezoneSync` (`ecert-tz`), dan `src/lib/i18n/format.ts` sudah aktif. Multi-currency penuh tetap menunggu M3–M4.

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
  - `platform_role text null check (platform_role in ('admin_certivo', 'team_certivo', 'billing_certivo', 'support_certivo'))`
  - `preferred_locale text not null default 'en'`
  - `timezone text not null default 'UTC'`
  - `welcome_bonus_claimed_at timestamptz null` _(anti-abuse: setiap akun hanya boleh mengklaim bonus onboarding 1x)_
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

Kompetitor global sertifikat digital (seperti Certifier, Accredible, Sertifier) rata-rata mengenakan biaya efektif **\$0.35–\$1.00 per sertifikat** pada paket komersial. Mengingat struktur harga pay-as-you-go dengan retensi penyimpanan **10 tahun**, tarif dasar internasional ditetapkan di kisaran **\$0.50/sertifikat** (jauh lebih sehat secara margin terhadap fee pembayaran internasional PayPal ~3.49% + \$0.49, namun tetap kompetitif):

| Mata Uang           | Gateway      | Terbit (`issue_certificate`) | Promo 50%                   | Perpanjangan 10 Thn (`renew_retention_10y`) | Minimal Top-Up & Preset Paket                                           |
| ------------------- | ------------ | ---------------------------- | --------------------------- | ------------------------------------------- | ----------------------------------------------------------------------- |
| **IDR** (Indonesia) | **Midtrans** | `2000` (Rp2.000)             | `1000` (Rp1.000)            | `2000` (Rp2.000)                            | Min Rp50.000 (Preset: Rp50rb, Rp100rb, Rp250rb, Rp500rb, Rp1jt, Custom) |
| **USD** (Global)    | **PayPal**   | `50` (\$0.50)                | `25` (\$0.25)               | `50` (\$0.50)                               | Min \$20 (Preset: \$20, \$50, \$100, \$250, \$500, Custom)              |
| **EUR** (Eropa)     | **PayPal**   | `45` (€0.45)                 | `22`–`23` (€0.22–€0.23)     | `45` (€0.45)                                | Min €20 (Preset: €20, €50, €100, €250, €500, Custom)                    |
| **SGD** (Singapura) | **PayPal**   | `65` (S\$0.65)               | `32`–`33` (S\$0.32–S\$0.33) | `65` (S\$0.65)                              | Min S\$25 (Preset: S\$25, S\$65, S\$130, S\$325, Custom)                |
| **GBP** (Inggris)   | **PayPal**   | `40` (£0.40)                 | `20` (£0.20)                | `40` (£0.40)                                | Min £20 (Preset: £20, £50, £100, £250, £500, Custom)                    |

**Aturan Anti-Arbitrase Mata Uang:**

- `tenants.billing_currency` ditentukan saat onboarding tenant (berdasarkan negara/pilihan awal: Indonesia → `IDR`, Internasional → `USD`/`EUR`/`SGD`/`GBP`).
- Setelah transaksi top-up atau pemotongan pertama terjadi, `billing_currency` **terkunci permanen** pada wallet tersebut untuk mencegah _currency arbitrage_ (mengisi saldo dalam IDR lalu dipakai menerbitkan dengan tarif negara lain).

| Tabel                      | Kolom Kunci & Catatan                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public.pricing_catalog`   | `id`, `action_code` (`issue_certificate` \| `renew_retention_10y` \| `esign_document`), `currency`, `unit_price_minor bigint`, `is_active`, `effective_from`. Nilai default mengikuti matriks PPP di atas (`IDR` 2000, `USD` 50, dst.).                                                                                                                                                                                                                                 |
| `public.promo_codes`       | `id`, `code unique`, `applies_to` (`topup` \| `issue` \| `renewal` \| `all`), `discount_type` (`percent` \| `fixed_minor`), `discount_value`, `currency` (nullable untuk persen), `max_redemptions`, `redeemed_count`, `valid_from`, `valid_until`, `tenant_id` (nullable = promo global), `is_active`. Mendukung promo mis. diskon 50% (Rp2.000 → Rp1.000 atau \$0.50 → \$0.25).                                                                                       |
| `public.tenant_wallets`    | `tenant_id pk`, `currency text not null`, `balance_minor bigint not null default 0 check (balance_minor >= 0)`, `reserved_minor bigint not null default 0`, `low_balance_threshold_minor bigint`, `updated_at`.                                                                                                                                                                                                                                                         |
| `public.credit_ledger`     | _Append-only / immutable_ (tanpa `UPDATE`/`DELETE` policy): `id`, `tenant_id`, `entry_type` (`topup` \| `welcome_bonus` \| `issue_debit` \| `renewal_debit` \| `esign_debit` \| `refund` \| `promo_bonus` \| `manual_adjustment`), `amount_minor bigint`, `balance_after_minor bigint`, `currency`, `unit_price_minor`, `discount_minor`, `promo_code_id`, `reference_type`, `reference_id`, `idempotency_key unique`, `actor_user_id`, `metadata jsonb`, `created_at`. |
| `public.topup_orders`      | `id`, `tenant_id`, `order_no unique`, `currency`, `subtotal_minor`, `discount_minor`, `tax_rate_bps integer`, `tax_label text`, `tax_jurisdiction text`, `tax_minor`, `total_minor`, `credit_amount_minor`, `promo_code_id`, `provider` (`paypal` \| `midtrans` \| `manual_transfer`), `provider_session_id`, `status` (`pending` \| `paid` \| `failed` \| `expired` \| `refunded`), `paid_at`, `created_by`, `created_at`.                                             |
| `public.invoices`          | `id`, `tenant_id`, `topup_order_id unique`, `invoice_no unique`, `billing_snapshot jsonb`, `currency`, `subtotal_minor`, `discount_minor`, `tax_label text`, `tax_minor`, `total_minor`, `pdf_storage_path`, `issued_at`.                                                                                                                                                                                                                                               |
| `public.payment_events`    | `id`, `provider`, `provider_event_id unique` (idempotency webhook), `payload jsonb`, `processed_at`, `status`.                                                                                                                                                                                                                                                                                                                                                          |
| `public.platform_settings` | Konfigurasi platform global (`key pk`, `value jsonb`, `updated_by`, `updated_at`), antara lain untuk mengatur nominal/jumlah sertifikat gratis Welcome Bonus dan tarif pajak default.                                                                                                                                                                                                                                                                                   |

##### B.1 Strategi Freemium & Welcome Bonus (Anti-Abuse)

Untuk mempercepat adopsi dan menurunkan friksi pengguna baru (_product-led growth_), Certivo menerapkan model **Freemium Permanen + Welcome Bonus**:

- **Free Tier Permanen (Rp0 / \$0 selamanya):** Daftar akun gratis, buat organisasi, desain & konfigurasi template tanpa batas, impor/kelola data penerima, serta lakukan **live preview akurat 100%** secara gratis sebelum menerbitkan.
- **Welcome Bonus (Gratis Sertifikat Pertama):** Setiap tenant baru milik pengguna yang baru pertama kali mendaftar otomatis berhak atas saldo uji coba gratis setara **10 sertifikat penuh (tanpa watermark)**:
  - `IDR` (Indonesia): **Rp20.000** (`10 × Rp2.000`)
  - `USD` (Global): **\$5.00** (`10 × \$0.50`) — atau ekuivalen pada `EUR`/`SGD`/`GBP` sesuai `platform_settings`.
  - Tercatat di `credit_ledger` dengan `entry_type = 'welcome_bonus'` sehingga laporan akuntansi tetap memisahkan _earned revenue_ (top-up) dari biaya akuisisi (_promotional credit_).
- **Pengamanan Anti-Abuse:**
  1. **1x Klaim per Akun (`profiles.welcome_bonus_claimed_at`):** Membuat banyak organisasi dalam 1 akun tidak menggandakan bonus.
  2. **Wajib Email Terverifikasi:** RPC `grant_welcome_bonus` menolak akun yang belum mengonfirmasi email (`auth.users.email_confirmed_at IS NULL`).
  3. **Non-withdrawable:** Saldo `welcome_bonus` hanya dapat dipakai untuk menerbitkan sertifikat dan perpanjangan retensi di dalam platform.

##### B.2 Skema Harga Di Luar Pajak (_Tax-Exclusive_) & Contoh Perhitungan

Seluruh tarif sertifikat (`Rp2.000` / `\$0.50`) dan nilai saldo wallet adalah **harga bersih sebelum pajak (_tax-exclusive_)**. Pajak ditambahkan pada saat proses checkout **Top-Up** sehingga saldo yang masuk ke `tenant_wallets` bernilai **utuh 100%** (memudahkan kalkulasi pemotongan kredit tanpa pecahan pajak per sertifikat).

| Skenario Top-Up                                     | Subtotal Kredit | Diskon Promo Top-Up | Dasar Pengenaan Pajak | Pajak (Di Luar Harga)                 | Total Bayar Gateway | Saldo Masuk ke Wallet                | Kapasitas Terbit                                                       |
| --------------------------------------------------- | --------------- | ------------------- | --------------------- | ------------------------------------- | ------------------- | ------------------------------------ | ---------------------------------------------------------------------- |
| **Indonesia (`IDR`) — Midtrans (PPN 11%)**          | Rp100.000       | Rp0                 | Rp100.000             | **+ Rp11.000** (PPN 11%)              | **Rp111.000**       | **Rp100.000**                        | **50 sertifikat** (@ Rp2.000) atau **100 sertifikat** (saat promo 50%) |
| **Indonesia (`IDR`) — Midtrans + Promo 20%**        | Rp100.000       | - Rp20.000          | Rp80.000              | **+ Rp8.800** (PPN 11%)               | **Rp88.800**        | **Rp100.000** _(nilai kredit penuh)_ | **50 sertifikat** (@ Rp2.000)                                          |
| **Global (`USD`) — PayPal (Contoh VAT 20%)**        | \$50.00         | \$0                 | \$50.00               | **+ \$10.00** (VAT 20% sesuai negara) | **\$60.00**         | **\$50.00**                          | **100 sertifikat** (@ \$0.50)                                          |
| **Global (`USD`) — PayPal B2B Reverse Charge / 0%** | \$50.00         | \$0                 | \$50.00               | **\$0.00** (Tax ID valid / non-VAT)   | **\$50.00**         | **\$50.00**                          | **100 sertifikat** (@ \$0.50)                                          |

- **Invoice Pajak:** `invoices` menyimpan rincian terpisah (`subtotal_minor`, `discount_minor`, `tax_label`, `tax_minor`, `total_minor`) beserta NPWP/Tax ID pelanggan (`tenants.tax_id`) untuk keperluan audit dan pelaporan pajak B2B.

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
| `public.admin_adjust_wallet`           | `admin_certivo`, `billing_certivo` | Koreksi/refund/manual top-up oleh tim internal dengan alasan wajib → tulis `credit_ledger` (`manual_adjustment`) + `audit_logs`.                                                                                                                                                                                                                                           |
| `public.grant_welcome_bonus`           | `admin_tenant`                     | Cek `email_confirmed_at IS NOT NULL` + `profiles.welcome_bonus_claimed_at IS NULL` → lock wallet (`FOR UPDATE`) → baca nominal dari `platform_settings` → kreditkan saldo gratis + tulis `credit_ledger` (`welcome_bonus`) + update `welcome_bonus_claimed_at` + tulis `audit_logs`.                                                                                       |
| `public.refund_ledger_entry`           | `service_role` / internal server   | Idempotent auto-refund atas `p_original_ledger_id`: cek belum pernah di-refund (`reference_id` unique per refund) → lock wallet (`FOR UPDATE`) → kembalikan penuh `amount_minor` ke `balance_minor` → tulis `credit_ledger` (`refund`) + `audit_logs`.                                                                                                                     |

### 3.1 Kebijakan _Zero-Loss Failure_ & Auto-Refund

- **Kegagalan Render/Upload Sebelum Simpan DB:** Karena `issue_certificate_with_credit` baru dipanggil sebagai langkah komit final setelah file berhasil di-render/diunggah (atau dalam transaksi), gagalnya render di awal **tidak memotong saldo sama sekali**.
- **Kegagalan Database Atomik:** Jika terjadi error di tengah transaksi RPC (mis. duplikat nomor sertifikat `23505`), PostgreSQL otomatis me-_rollback_ seluruh pemotongan saldo.
- **Kegagalan Asinkron Pasca-Debit (mis. vendor e-Sign gagal atau proses penyimpanan eksternal terputus):** Server memanggil `public.refund_ledger_entry(...)` secara otomatis sehingga saldo pengguna **langsung dikembalikan 100%** dan tercatat transparan di `credit_ledger` (`entry_type = 'refund'`).

---

## 4. Matriks RBAC (Platform & Tenant Roles)

| Capability / Resource                                    | `Admin Certivo` | `Team Certivo` | `Billing Certivo` | `Support Certivo` |  `Admin Tenant`  |   `Team Tenant`   | `User` (Penerima) |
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

_\*`Admin Certivo` tidak langsung mengubah data operasional tenant kecuali melalui jalur support yang diaudit di `audit_logs`._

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
3. **Multi-Currency & Dual Payment Gateway (Midtrans + PayPal):**
   - Interface `PaymentGatewayAdapter` (`src/lib/billing/gateways/`) merutekan pembayaran otomatis berdasarkan `tenants.billing_currency`:
     - **`IDR` → Midtrans** (Snap / Core API: QRIS, Virtual Account BCA/BNI/BRI/Mandiri/Permata, GoPay/ShopeePay). Webhook `/api/webhooks/midtrans` memverifikasi signature `SHA-512(order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY)` sebelum memanggil `apply_topup_payment`.
     - **Global (`USD`, `EUR`, `SGD`, `GBP`, dll.) → PayPal** (Orders v2 API / Checkout: Saldo PayPal, Kartu Kredit/Debit internasional, Apple Pay, Google Pay). Webhook `/api/webhooks/paypal` memverifikasi signature via PayPal Webhook Signature Verification API (`PAYPAL-TRANSMISSION-SIG`) sebelum memanggil `apply_topup_payment`.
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

- Alur asinkron: pemotongan kredit `esign_document` atomik → hitung `SHA-256` PDF → request ke adapter vendor → webhook `/api/webhooks/esign/[provider]` memverifikasi signature HMAC/RSA → unggah PDF tertanda tangan ke `{tenant_id}/signed/...` → tampilkan badge **Digitally Signed** + hash verifikasi di `/verify/...`.

---

## 7. Roadmap Milestone Implementasi

| Milestone                                                    | Status       | Fokus & Deliverable Utama                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **M1 — Global i18n, Timezone & Localization Foundation**     | **Selesai**  | Default bahasa `en` + `Accept-Language`, deteksi timezone otomatis (`TimezoneSync` / `ecert-tz`), `src/lib/i18n/format.ts` (`formatDate`, `formatDateTime`, `formatMoney`, `formatNumber`), migrasi `20261215050000_global_i18n_preferences.sql` (`preferred_locale`, `timezone`, `billing_currency`).                                      |
| **M2 — 2-Layer RBAC, Storage Isolation & Audit Log**         | **Selesai**  | `platform_role`, `src/lib/auth/permissions.ts`, helper isolasi storage M2 (`20261221130000` & `20261221133000`), penghapusan `/api/subscription/demo`, tabel immutable `public.audit_logs`, portal penerima `/my-certificates` + RPC `list_my_certificates()`.                                                                                |
| **M3 — Credit Wallet, Pricing/Promo & Atomic Issuance**      | **Selesai**  | Migrasi `20261224010000_m3_billing_and_atomic_issuance.sql` (`pricing_catalog`, `promo_codes`, `tenant_wallets`, `credit_ledger` immutable, `topup_orders`, `invoices`, `payment_events`, `platform_settings`, `tenants.billing_exempt`); RPC `check_issue_quote`, `issue_certificate_with_credit` (direct `INSERT` dicabut), `grant_welcome_bonus`, `refund_ledger_entry`, `admin_adjust_wallet`, `create_organization`; integrasi `IssueQuoteCard` + `beforeIssue` di Issue Wizard; halaman `/org/[org]/billing`. |
| **M4 — Payment Gateway Integration (Midtrans + PayPal)**     | **Selesai**  | Implementasi `PaymentGatewayAdapter` untuk **Midtrans (IDR Core API custom modal + Snap fallback)** dan **PayPal (Global)** + checkout top-up + webhook idempotent (`/api/webhooks/midtrans`, `/api/webhooks/paypal`) + generate invoice PDF otomatis + notifikasi top-up berhasil + gross-up fee & promo bonus kredit. |
| **M5 — 10-Year Retention Tracking, Notifications & Renewal** | **Selesai**  | Migrasi `20261228040000_m5_retention_and_notifications.sql` (`storage_expires_at`, `retention_status`, `retention_renewals`, `notifications`); RPC `renew_certificate_retention` & `process_certificate_retention_sweep`; endpoint cron `/api/internal/retention-sweep` + `/api/notifications` + template email reminder; `NotificationBell` di `AppShell`; filter & perpanjangan massal 10 tahun di `/org/[org]/certificates`. |
| **M6 — Platform Superadmin Console (`/admin`)**              | **Selesai**  | Migrasi `20261228044615_m6_admin_console_and_topup_packages.sql` (`public.topup_packages` dinamis per mata uang, kolom `topup_orders.package_id`/`package_bonus_minor`, RLS read-only platform, 10 RPC admin `SECURITY DEFINER` + audit log); konsol `/admin` (`Overview & Revenue`, `Paket Top-Up`, `Pricing & Pengaturan`, `Kode Promo`, `Tenant & Wallet` + detail tenant + manual adjustment, `Audit Log`); integrasi paket dinamis di `TopUpModal` & `POST /api/billing/topup`. |
| **M7 — B2B API Keys, Webhooks & Pluggable e-Sign (Tahap 2)** | Rencana      | Manajemen API Key + REST API penerbitan B2B, outbound webhooks, serta interface `ESignProvider` + skema `signing_configurations` / `certificate_signatures` + sandbox provider siap sambung ke Privy/Peruri/Mekari/DocuSign.                                                                                                               |

---

## 8. Keputusan Terkunci — Blueprint Siap Eksekusi (Menunggu Perintah Start)

Seluruh keputusan arsitektur dan aturan bisnis inti telah difinalisasi sehingga Milestone M1–M7 dapat langsung dieksekusi kapan saja:

1. **Model Freemium + Welcome Bonus:** Gratis mendaftar, kelola template/penerima tanpa batas, dan preview 100% akurat gratis; tenant baru dengan email terverifikasi mendapat **10 sertifikat gratis (welcome bonus, 1x klaim per akun)** untuk mendorong adopsi user baru.
2. **Pricing PPP Global (Di Luar Pajak / _Tax-Exclusive_):**
   - **Indonesia (`IDR` via Midtrans):** **Rp2.000/sertifikat** (promo 50% → Rp1.000, perpanjangan 10 tahun Rp2.000), ditambah **PPN 11%** saat checkout top-up sehingga saldo wallet bersih 100%.
   - **Internasional (`USD` dst. via PayPal):** **\$0.50/sertifikat** (promo 50% → \$0.25, perpanjangan 10 tahun \$0.50; setara `EUR €0.45`, `SGD S$0.65`, `GBP £0.40`), ditambah **pajak/VAT** sesuai negara & Tax ID saat checkout top-up.
3. **Dual Payment Gateway (Midtrans + PayPal):** Keduanya dibangun sekaligus pada Milestone M4 sesuai mata uang wallet tenant, dilengkapi aturan _currency lock_ anti-arbitrase.
4. **Zero-Loss & Auto-Refund:** Kegagalan pra-komit tidak memotong saldo; kegagalan transaksi DB di-rollback atomik; kegagalan asinkron pasca-debit otomatis dikembalikan via RPC `refund_ledger_entry`.
5. **Retensi 10 Tahun + Grace Period 30 Hari:** Notifikasi berjenjang (H-90, H-30, H-7, expired) + 30 hari masa tenggang (`grace_period`) sebelum arsip/penghapusan objek Storage, dan perpanjangan 10 tahun berikutnya dipotong dari saldo wallet.
6. **Status Kerja Saat Ini:** **M1–M6 sudah selesai** (`20261228044615_m6_admin_console_and_topup_packages.sql`). Implementasi berikutnya dimulai dari **M7** (B2B API Keys, Webhooks & Pluggable e-Sign).
