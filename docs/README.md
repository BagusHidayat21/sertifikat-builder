# Dokumentasi Certify

Mulai dari [CLAUDE.md](../CLAUDE.md) (ringkasan aturan) dan [CONTRIBUTING.md](../CONTRIBUTING.md) (setup). Tabel di bawah menunjukkan dokumen yang perlu dibaca untuk tiap jenis pekerjaan.

| Saya akan…                                                                   | Baca                                                 |
| ---------------------------------------------------------------------------- | ---------------------------------------------------- |
| Memahami struktur folder / menaruh file baru                                 | [ARCHITECTURE.md](ARCHITECTURE.md)                   |
| Membuat atau mendesain ulang tampilan (warna, font, komponen, aksesibilitas) | [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)                 |
| Menulis halaman, layout, metadata, atau mengambil data di server             | [NEXTJS_BEST_PRACTICES.md](NEXTJS_BEST_PRACTICES.md) |
| Menulis kode apa pun (TypeScript, React, logging, DoD)                       | [CODING_STANDARDS.md](CODING_STANDARDS.md)           |
| Menyentuh `src/app/api/**`, auth, upload, email                              | [SECURITY.md](SECURITY.md)                           |
| Mengubah skema database, RLS, storage                                        | [DATABASE.md](DATABASE.md)                           |
| Menulis atau menjalankan test                                                | [TESTING.md](TESTING.md)                             |
| Membuat branch, commit, MR, rollback                                         | [GIT_WORKFLOW.md](GIT_WORKFLOW.md)                   |
| Mengerjakan penomoran sertifikat                                             | [CERTIFICATE_NUMBERING.md](CERTIFICATE_NUMBERING.md) |
| Mengerjakan PDF sertifikat                                                   | [CERTIFICATE_PDF.md](CERTIFICATE_PDF.md)             |
| Mengubah service worker / PWA                                                | [PWA.md](PWA.md)                                     |
| Menghubungkan AI client ke database atau dev server (MCP)                    | [MCP.md](MCP.md)                                     |
| Merencanakan pekerjaan besar berikutnya                                      | [ROADMAP.md](ROADMAP.md)                             |
| Tahu kenapa sesuatu dibuat begitu                                            | [adr/](adr/)                                         |

Riwayat (tidak perlu dibaca untuk pekerjaan sehari-hari):

- [SECURITY_REMEDIATION_PLAN.md](SECURITY_REMEDIATION_PLAN.md): audit & perbaikan keamanan Oktober 2026.
- [CLEANUP_PLAN.md](CLEANUP_PLAN.md): pembersihan kode mati & keputusan yang masih terbuka.

## Aturan untuk agen AI

- `.claude/rules/*.md` dimuat otomatis sesuai path file yang disentuh (frontmatter `paths:`).
- `.claude/skills/<nama>/SKILL.md` berisi alur kerja yang bisa dipanggil (`/verify`, `/server-page`, `/new-api-route`, `/new-feature`, `/db-migration`).
- `.claude/settings.json` memblokir pembacaan `.env*` dan mengizinkan perintah pemeriksaan tanpa prompt.
- Dokumentasi Next.js yang sesuai versi terpasang ada di `node_modules/next/dist/docs/` (lihat AGENTS.md).

## Merawat dokumentasi

- Perubahan perilaku, perintah, atau struktur → perbarui dokumen terkait di MR yang sama.
- Keputusan arsitektur baru → ADR baru (jangan mengedit ADR lama).
- Fase roadmap selesai → perbarui tabel status di ROADMAP.md.
