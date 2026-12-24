# Alur Kerja Git & Deploy

## ⚠️ Fakta paling penting

**Setiap push ke `main` langsung deploy ke production.** Pipeline [`.gitlab-ci.yml`](../.gitlab-ci.yml) di `main` menjalankan install → lint → typecheck → test → build → deploy (rsync ke server, lalu `pm2 reload`, atau `start` bila belum jalan) → notifikasi Telegram. Push ke `sertifikat` menjalankan alur yang sama untuk aplikasi sertifikat (port `3001`) di server terpisah. Tidak ada tombol approve.

Di **branch lain dan Merge Request**, pipeline hanya menjalankan install, lint, typecheck, dan test (tanpa build dan deploy). Pipeline merah di MR berarti jangan di-merge.

Karena itu:

- Jangan pernah commit atau push langsung ke `main`.
- Aktifkan **Protected Branch** di GitLab: `main` tidak bisa di-push langsung, dan merge hanya lewat Merge Request. Ini dilakukan sekali oleh maintainer di _Settings → Repository → Protected branches_.

---

## Branch

Format: `<tipe>/<deskripsi-singkat-kebab-case>`

| Tipe        | Untuk                                  | Contoh                    |
| ----------- | -------------------------------------- | ------------------------- |
| `feat/`     | Fitur baru                             | `feat/bulk-email-filter`  |
| `fix/`      | Perbaikan bug                          | `fix/check-number-lookup` |
| `security/` | Perbaikan keamanan                     | `security/hardening`      |
| `refactor/` | Perubahan struktur tanpa ubah perilaku | `refactor/route-groups`   |
| `chore/`    | Dependency, config, pembersihan        | `chore/cleanup-dead-code` |
| `docs/`     | Dokumentasi saja                       | `docs/claude-md`          |

Buat branch dari `main` terbaru: `git switch main && git pull && git switch -c fix/xxx`.

---

## Commit — Conventional Commits

Format: `<tipe>(<scope opsional>): <ringkasan imperatif, huruf kecil, ≤ 72 karakter>`

```
fix(api): require tenant access on templates/update
feat(certificates): add date format option to wizard
chore(deps): upgrade next to 16.4.6
refactor(templates): move editor into features/templates
docs: add CLAUDE.md and architecture guide
```

- Tipe: `feat`, `fix`, `security`, `refactor`, `perf`, `chore`, `docs`, `test`, `build`, `ci`.
- Akhiri dengan baris `Co-Authored-By:` bila commit ditulis bersama agen AI.
- Scope mengikuti nama fitur/folder: `api`, `auth`, `certificates`, `templates`, `tenants`, `members`, `db`, `deps`, `ci`.
- Satu commit = satu perubahan logis. Pindah file (`git mv`) dan ubah isi file sebaiknya dipisah ke commit berbeda agar diff mudah direview.
- Body commit (opsional) menjelaskan **mengapa**, bukan apa.
- **Dilarang** di-commit: `.env*` (kecuali `.env.example`), `node_modules/`, `.next/`, file backup (`*.bak`), dump database, aset lokal mentah hasil upload/generate.

---

## Merge Request

1. Push branch, lalu buka MR ke `main`.
2. Deskripsi MR berisi:
   - **Apa & mengapa** (1–3 kalimat).
   - **Cara menguji** (langkah manual / perintah curl).
   - **Dampak**: migrasi DB? env baru? perubahan perilaku untuk user?
   - Checklist _Definition of Done_ dari [CODING_STANDARDS.md](CODING_STANDARDS.md#10-definition-of-done-checklist-pr).
   - Keputusan arsitektur baru? Tautkan ADR-nya ([adr/](adr/)).
3. Minimal 1 reviewer selain penulis. Jika kode ditulis AI, manusia tetap wajib mereview.
4. Strategi merge: **squash merge** untuk branch kecil, sehingga riwayat `main` berisi satu commit per MR.
5. Setelah merge, pantau deploy: buka situs dan cek `pm2 logs Sertifikat` di server bila ada error.

---

## Perubahan yang butuh langkah tambahan

| Perubahan                                      | Langkah tambahan                                                                                                                                                                         |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Migrasi database (`supabase/migrations/*.sql`) | Backup DB → `supabase db push --remote` **sebelum** merge kode yang bergantung padanya (migrasi yang menghapus: sesudahnya) → catat di [DATABASE.md §6](DATABASE.md#6-riwayat-penerapan) |
| Env variable baru                              | Tambahkan ke `.env.example`, lalu isi di `.env.local` server **sebelum** merge                                                                                                           |
| Upgrade Node                                   | Upgrade Node di server + runner CI dulu                                                                                                                                                  |
| Upgrade dependency major                       | Uji semua alur terdampak secara manual. Sebutkan di MR                                                                                                                                   |

---

## Rollback production

1. Di GitLab, **Revert** MR yang bermasalah. Ini membuat MR baru, lalu merge untuk deploy ulang versi lama.
2. Folder di server tidak berisi `.git` (rsync memakai `--exclude '.git'`), jadi tidak bisa `git checkout` versi lama di server. Rollback **selalu** lewat revert di GitLab.
3. Migrasi DB bersifat **maju saja** (lihat [DATABASE.md §4](DATABASE.md#4-menulis-migrasi-baru)). Tidak ada blok rollback manual di file migrasi; jika perlu membalik perubahan, buat migrasi baru yang membaliknya atau lakukan restore backup.

---

## Hal yang tidak boleh dilakukan

- `git push --force` ke `main`.
- Menulis ulang riwayat (`filter-repo`, `rebase` pada branch bersama) tanpa persetujuan tim.
- `git add .` tanpa melihat `git status`. Selalu cek file apa yang ikut.
- Commit dengan `--no-verify` untuk melewati hook.
