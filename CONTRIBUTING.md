# Panduan untuk Anggota Tim

Selamat datang. Dokumen ini cukup untuk mulai bekerja dalam ±30 menit. Detail ada di [docs/](docs/).

## 1. Setup (sekali)

```bash
nvm use                      # Node >=24 (.nvmrc)
corepack enable pnpm         # sekali per mesin; versi pnpm >=10 dari "packageManager" di package.json
pnpm install                 # JANGAN pakai npm/yarn: lockfile proyek hanya pnpm-lock.yaml
cp .env.example .env.local   # minta nilai ke maintainer; JANGAN pernah commit file ini
#   Untuk bekerja di Supabase lokal/uji, pakai .env.development.local (menimpa .env.local
#   hanya saat `pnpm dev`). Panduan: docs/DATABASE.md.
pnpm exec playwright install chromium   # sekali, untuk test E2E
pnpm dev                     # http://localhost:3000
```

Anjuran editor: VS Code dengan ekstensi **Prettier**, **ESLint**, **Tailwind CSS IntelliSense** (pengaturan sudah ada di `.vscode/` dan `.editorconfig`).

## 2. Peta cepat

| Pertanyaan | Jawaban |
|---|---|
| Aplikasi ini apa? | [README.md](README.md) |
| Kode saya taruh di mana? | [docs/ARCHITECTURE.md §3](docs/ARCHITECTURE.md#3-mau-menaruh-kode-baru-lihat-tabel-ini) |
| Aturan menulis kode | [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md) |
| Server vs client, metadata, DAL (Next.js 16) | [docs/NEXTJS_BEST_PRACTICES.md](docs/NEXTJS_BEST_PRACTICES.md) |
| Menulis & menjalankan test | [docs/TESTING.md](docs/TESTING.md) |
| Arah pengembangan & keputusan | [docs/ROADMAP.md](docs/ROADMAP.md), [docs/adr/](docs/adr/) |
| Semua dokumen | [docs/README.md](docs/README.md) |
| Aturan keamanan (wajib dibaca bila menyentuh `api/` atau `actions`) | [docs/SECURITY.md](docs/SECURITY.md) |
| Mengubah database | [docs/DATABASE.md](docs/DATABASE.md) |
| Branch, commit, merge, deploy, rollback | [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md) |
| Script maintenance & migrasi data | [scripts/README.md](scripts/README.md) |

Struktur singkat: halaman di `src/app/(site)/`, **logika di `src/features/<fitur>/`** (`server.ts`, `server-queries.ts`, `actions.ts` / `actions/*`, `storage.ts`, `generation/*`, `hooks/`, `components/`), komponen umum di `src/components/`, util di `src/lib/`.

## 3. Alur kerja satu tugas

1. `git switch main && git pull && git switch -c fix/nama-singkat`. **Jangan pernah commit langsung ke `main`**: push ke `main` otomatis deploy ke production.
2. Kerjakan. Ikuti pola di sekitar kode yang Anda ubah dan aturan di [CLAUDE.md](CLAUDE.md).
3. Sebelum commit, semuanya harus lolos:
   ```bash
   pnpm format      # Prettier
   pnpm check       # typecheck + lint (0 error, 0 warning) + unit test
   pnpm build
   pnpm test:e2e    # bila menyentuh halaman publik
   ```
4. Commit kecil dengan format `tipe(scope): ringkasan` (contoh `fix(templates): cegah simpan layout kosong`).
5. Push, buka Merge Request ke `main` (atau `staging` untuk uji coba pra-rilis), isi: apa & mengapa, cara menguji, dampak (migrasi? env baru?). Minta review minimal satu orang.

> **Deploy CI/CD (`.gitlab-ci.yml`):**
> - Branch/MR (saat file kode/config berubah): `install` → `lint`, `typecheck`, `test`.
> - **`staging`:** `build:staging` → `deploy:staging` (**manual**, `Sertifikat-Dev`, port `3001`, `https://sertifikat.ubig.co.id`).
> - **`main`:** `build:production` → `deploy:production` (**otomatis**, `Sertifikat`, port `3000`, `https://certify.web.id`).
> - Kedua branch mengirim notifikasi Telegram (`notify-success` / `notify-failure`) bila variabel CI tersedia.

## 4. Checklist sebelum minta review

- [ ] Branch bukan `main`; `format`, `check` (**0 error, 0 warning**), dan `build` lolos (plus `test:e2e` bila menyentuh halaman publik).
- [ ] Fungsi murni baru/diubah punya `*.test.ts`.
- [ ] Route API baru/diubah: ada cek auth di awal handler (`src/lib/auth/server-auth.ts`) dan validasi `zod` (lihat [.claude/rules/api-routes.md](.claude/rules/api-routes.md)); sudah diuji tanpa token (401) dan dengan user tenant lain (403).
- [ ] Server Action baru/diubah (`actions.ts` / `actions/*`): cek auth di awal action lewat `src/lib/auth/session.ts` (`requireViewer` / `requireOrganization`) dan validasi input.
- [ ] Teks UI baru ada di **kedua** file terjemahan `id.ts` dan `en.ts`.
- [ ] Tidak ada `console.log` berisi data pengguna, kode yang dikomentari, file `*.bak`, atau secret.
- [ ] File baru berada di folder yang benar (tabel di ARCHITECTURE §3); nama file mengikuti konvensi.
- [ ] Perubahan database: migrasi baru dari `pnpm db:new`, test pgTAP yang mencoba menembusnya, `pnpm db:reset && pnpm db:test && pnpm db:lint` lolos, dan urutan penerapan ditulis di MR ([docs/DATABASE.md](docs/DATABASE.md)).
- [ ] Dokumentasi ikut diperbarui bila perintah, struktur, atau perilaku berubah.

## 5. Hal yang sering salah

- Menaruh logika di `page.tsx`. Data server → `features/<fitur>/server.ts` atau `server-queries.ts`; mutasi server → `actions.ts` / `actions/*`; interaksi client → hook di `features/<fitur>/hooks/`.
- Menambah `"use client"` di `page.tsx` atau `layout.tsx`. Halaman baru adalah Server Component; hanya bagian interaktifnya yang client.
- Lupa cek auth di setiap `page.tsx` atau Server Action (`requireViewer` / `requireOrganization`) — tidak cukup hanya di layout.
- Mengatur `document.title`. Pakai `metadata` / `generateMetadata`.
- Memakai `fetch("/api/...")` biasa untuk endpoint yang butuh login. Pakai `authFetch`.
- Mengambil `email`/`role`/`tenant_id` pemanggil dari body request di sisi server.
- Menambah dependency tanpa alasan kuat atau menjalankan `npm install` (membuat `package-lock.json` yang tidak dipakai).
- Mengimpor file internal fitur lain. Impor dari `@/features/<fitur>`; pengecualian: **`@/features/<fitur>/server`** boleh diimpor dari Server Component atau modul server.
- Lupa `rm -rf .next` saat `tsc` mengeluh soal file yang sudah dipindah.

Mencari kode mati? `pnpm find:unused`. Menemukan kerentanan? Jangan buat issue publik; hubungi maintainer langsung ([docs/SECURITY.md §5](docs/SECURITY.md#5-melaporkan-masalah-keamanan)).
