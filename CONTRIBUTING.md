# Panduan untuk Anggota Tim

Selamat datang. Dokumen ini cukup untuk mulai bekerja dalam ±30 menit. Detail ada di [docs/](docs/).

## 1. Setup (sekali)

```bash
nvm use                      # Node 24 (.nvmrc)
corepack enable pnpm         # sekali per mesin; versi pnpm diambil dari "packageManager" di package.json
pnpm install                 # JANGAN pakai npm/yarn: lockfile proyek hanya pnpm-lock.yaml
cp .env.example .env.local   # minta nilai ke maintainer; JANGAN pernah commit file ini
#   Untuk bekerja di project Supabase uji coba, pakai .env.development.local (menimpa .env.local
#   hanya saat `pnpm dev`). Cara membuat project test: docs/DATABASE.md bagian 0.
pnpm exec playwright install chromium   # sekali, untuk test E2E
pnpm dev                     # http://localhost:3000
git config blame.ignoreRevsFile .git-blame-ignore-revs   # agar git blame tidak tertutup commit format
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
| Aturan keamanan (wajib dibaca bila menyentuh `api/`) | [docs/SECURITY.md](docs/SECURITY.md) |
| Mengubah database | [docs/DATABASE.md](docs/DATABASE.md) |
| Branch, commit, merge, rollback | [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md) |
| Script maintenance | [scripts/README.md](scripts/README.md) |

Struktur singkat: halaman di `src/app/`, **logika di `src/features/<fitur>/`**, komponen umum di `src/components/`, util di `src/lib/`.

## 3. Alur kerja satu tugas

1. `git switch main && git pull && git switch -c fix/nama-singkat`. **Jangan pernah commit ke `main`**: push ke `main` langsung deploy ke production.
2. Kerjakan. Ikuti file di sekitar kode yang Anda ubah.
3. Sebelum commit, semuanya harus lolos:
   ```bash
   pnpm format      # Prettier
   pnpm check       # typecheck + lint (0 error) + unit test
   pnpm build
   pnpm test:e2e    # bila menyentuh halaman publik
   ```
4. Commit kecil dengan format `tipe(scope): ringkasan` (contoh `fix(templates): cegah simpan layout kosong`).
5. Push, buka Merge Request ke `main`, isi: apa & mengapa, cara menguji, dampak (migrasi? env baru?). Minta review minimal satu orang.

## 4. Checklist sebelum minta review

- [ ] Branch bukan `main`; `format`, `check`, `build` lolos (dan `test:e2e` bila menyentuh halaman publik).
- [ ] Fungsi murni baru/diubah punya `*.test.ts`.
- [ ] Route API baru/diubah: ada cek auth di awal handler dan validasi input (lihat [.claude/rules/api-routes.md](.claude/rules/api-routes.md)); sudah diuji tanpa token (401) dan dengan user tenant lain (403).
- [ ] Teks UI baru ada di **kedua** file terjemahan `id.ts` dan `en.ts`.
- [ ] Tidak ada `console.log` berisi data pengguna, kode yang dikomentari, file `*.bak`, atau secret.
- [ ] File baru berada di folder yang benar (tabel di ARCHITECTURE §3); nama file mengikuti konvensi.
- [ ] Perubahan database: file `migrations/NNN_*.sql` baru **dengan bagian rollback**, dan tabel di `docs/DATABASE.md` diperbarui.
- [ ] Dokumentasi ikut diperbarui bila perintah, struktur, atau perilaku berubah.

## 5. Hal yang sering salah

- Menaruh logika di `page.tsx`. Data server → `features/<fitur>/server.ts`; interaksi → hook di `features/<fitur>/hooks/`.
- Menambah `"use client"` di `page.tsx` baru. Halaman baru adalah Server Component; hanya bagian interaktifnya yang client.
- Mengatur `document.title`. Pakai `metadata` / `generateMetadata`.
- Memakai `fetch("/api/...")` biasa untuk endpoint yang butuh login. Pakai `authFetch`.
- Mengambil `email`/`role`/`tenant_id` pemanggil dari body request di sisi server.
- Menambah dependency "karena praktis" (`pnpm add`). Menjalankan `npm install` (membuat `package-lock.json` yang tidak dipakai). Cek dulu apakah yang sudah ada cukup; jelaskan alasannya di MR.
- Mengimpor file internal fitur lain. Impor dari `@/features/<fitur>`.
- Lupa `rm -rf .next` saat `tsc` mengeluh soal file yang sudah dipindah.

Mencari kode mati? `pnpm find:unused`. Menemukan kerentanan? Jangan buat issue publik; hubungi maintainer langsung ([docs/SECURITY.md §5](docs/SECURITY.md#5-melaporkan-masalah-keamanan)).
