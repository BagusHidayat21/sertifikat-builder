# 0005. Skill resmi Next.js tidak di-vendor ke repo

- **Status:** Diterima
- **Tanggal:** 2026-12-02
- **Terkait:** [NEXTJS_BEST_PRACTICES.md §12](../NEXTJS_BEST_PRACTICES.md#12-alat-bantu-agen-ai), [MCP.md §9](../MCP.md#9-nextjs-devtools-mcp-dev-server)

## Konteks

Next.js menerbitkan Agent Skills resmi (`npx skills add vercel/next.js --skill <nama>`): `next-dev-loop`, `next-bundle-optimizer`, `next-cache-components-adoption`, dan lainnya. Saat diuji pada 2026-12-02 (commit `bdd0d4f` di vercel/next.js):

- audit keamanan skills.sh (Snyk) menandai `next-dev-loop` **FAIL · CRITICAL (2 isu)**. Skill itu meminta pemasangan CLI global `agent-browser` dan menyimpan cookie/localStorage sesi browser ke disk untuk dipakai ulang. Di Certify, token sesi Supabase ada di localStorage;
- `next-cache-components-adoption` menyuruh agen memasang `next-dev-loop` **tanpa bertanya** pada eksekusi non-interaktif, dan baru relevan di fase 4;
- docs bawaan Next (`02-guides/ai-agents.md`) menyatakan pengetahuan framework paling andal datang dari docs bawaan (AGENTS.md), sedangkan skill hanya untuk alur kerja multi-langkah.

## Keputusan

- Tidak ada skill pihak ketiga di `.claude/skills/`. Folder itu hanya berisi skill proyek yang ditulis dan direview tim.
- Pengetahuan Next.js diambil dari `node_modules/next/dist/docs/` (diimpor lewat AGENTS.md di CLAUDE.md).
- Verifikasi runtime memakai `next-devtools-mcp` (`.mcp.json`) + Playwright proyek, bukan `agent-browser`.
- Saat fase 4 dimulai, skill adopsi boleh dipasang **sementara** di mesin developer (bukan di-commit) setelah isinya dibaca ulang.

## Konsekuensi

- Agen tidak otomatis mendapat alur kerja adopsi Cache Components; ROADMAP fase 4 menjadi panduannya.
- Bila audit skill resmi berubah menjadi lolos, keputusan ini boleh ditinjau dengan ADR baru.
