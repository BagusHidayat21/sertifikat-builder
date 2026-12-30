# MCP (Model Context Protocol)

Server Supabase self-hosted Certivo mengekspos **MCP server bawaan Studio** agar AI agent (OpenCode, Claude Code, Cursor, dsb.) bisa membaca dokumentasi Supabase, menelusuri skema, menjalankan query, dan mengecek advisor — tanpa perlu membuka Studio di browser.

Dokumentasi resmi: <https://supabase.com/docs/guides/self-hosting/enable-mcp>

---

## 1. Infrastruktur

| Komponen        | Nilai                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase stack  | LXC **173** (`Certivo-Db`) — Proxmox host `MiniPC10`                                                                                                                                                                                                                                                                                                                                                 |
| Compose project | `/root/supabase-certivo` (Envoy sebagai API gateway, **bukan** Kong)                                                                                                                                                                                                                                                                                                                                 |
| Database        | `supabase-certivo-db` (Postgres 17.6)                                                                                                                                                                                                                                                                                                                                                                |
| Studio          | `supabase-certivo-studio`, listen `3000` di dalam container                                                                                                                                                                                                                                                                                                                                          |
| Studio MCP port | `192.168.1.173:8300` → `studio:3000` (`STUDIO_MCP_PORT`)                                                                                                                                                                                                                                                                                                                                             |
| Reverse proxy   | NPM di LXC **161** (`nginx-proxy`), Access List **MCP** (id `1`)                                                                                                                                                                                                                                                                                                                                     |
| URL MCP         | `supabase` (prod / `Certivo`): `https://mcpdb.certivo.cloud/api/mcp?features=docs,database,debugging,development`<br>`supabase-certify` (dev / `Certivo-Dev`): `https://mcpdb.certivo.my.id/api/mcp?features=docs,database,debugging,development`<br>`supabase-sertifikat` (sertifikat / `Sertifikat`): `https://mcpdbsertifikat.certivo.cloud/api/mcp?features=docs,database,debugging,development` |
| SSL             | Let's Encrypt, auto-renew lewat NPM (cert id `341`)                                                                                                                                                                                                                                                                                                                                                  |

Alur request:

```
AI client
  → https://mcpdb.certivo.cloud/api/mcp   (TLS, Let's Encrypt)
  → NPM (LXC 161) : basic auth Access List "MCP"
  → 192.168.1.173:8300  (Studio)
  → Studio /api/mcp
  → Postgres / postgres-meta
```

---

## 2. Kenapa lewat Studio, bukan Envoy

Supabase mendokumentasikan dua cara mengakses MCP di self-host:

1. **Lewat API gateway** (`/mcp` di Envoy/Kong).
2. **Lewat Studio langsung** (port Studio).

Cara 1 di stack ini **ditolak**: route `/mcp` di `volumes/api/envoy/lds.template.yaml` memakai RBAC `DENY` untuk semua principal. Untuk membukanya harus meng-allow IP Docker bridge gateway (`172.18.0.1`), dan karena port `8000` juga yang melayani `https://supabase-certivo.cloud`, hasilnya **MCP terbuka tanpa autentikasi ke internet**. Ini sudah diuji dan di-rollback.

Karena itu dipakai cara 2, yang juga pola standar UBIG untuk project lain (`mcp.supabase-teemid.ubig.web.id`, `mcp-spbs-linkid-master.ubig.web.id`):

- Studio dipublish ke **IP LAN LXC** (`192.168.1.173`), bukan `0.0.0.0`.
- Autentikasi dilakukan NPM (HTTP Basic) — sama seperti endpoint MCP UBIG lainnya.
- Envoy tidak diubah, jadi `/mcp` dan `/api/mcp` di `supabase-certivo.cloud` tetap `403`.

---

## 3. Konfigurasi server

### 3.1 `docker-compose.yml` (service `studio`)

```yaml
studio:
  container_name: supabase-certivo-studio
  ports:
    # MCP endpoint for AI clients (see docs/MCP.md).
    # Bound to the LAN interface only: the host firewall + NPM Access List
    # remain the only way in. Do not publish this to 0.0.0.0.
    - "${STUDIO_MCP_BIND:-127.0.0.1}:${STUDIO_MCP_PORT:-8300}:3000"
```

### 3.2 `.env`

```env
# ─── MCP (AI clients: Cursor / Claude / OpenCode) ───
STUDIO_MCP_BIND=192.168.1.173
STUDIO_MCP_PORT=8300
```

`STUDIO_MCP_BIND` sengaja diisi IP LAN LXC (bukan `127.0.0.1`) karena NPM berada di LXC lain dan harus menjangkau port ini. Jangan pernah diganti `0.0.0.0` — itu akan mem-bypass NPM.

### 3.2b Role database untuk MCP

Studio MCP menjalankan tool database sebagai `supabase_read_only_user`. Di upstream, role itu **tidak diberi password** (`volumes/db/roles.sql` hanya mengeset `authenticator`, `pgbouncer`, dan `*_admin`). Akibatnya semua tool database gagal dengan:

```
password authentication failed for user "supabase_read_only_user"
```

Perbaikannya dua bagian, keduanya harus ada:

1. **Set password sekarang** (berlaku langsung, tanpa restart DB). Role ini reserved, jadi harus lewat `supabase_admin`:

   ```bash
   docker exec supabase-certivo-db psql -U supabase_admin \
     -c "ALTER USER supabase_read_only_user WITH PASSWORD '<POSTGRES_PASSWORD>';"
   ```

2. **Persist** agar tidak hilang saat re-init/restore:
   - tambahkan baris ke `volumes/db/roles.sql`:
     ```sql
     ALTER USER supabase_read_only_user WITH PASSWORD :'pgpass';
     ```
   - set di `docker-compose.yml` (service `studio`) supaya Studio memakai role itu secara eksplisit:
     ```yaml
     POSTGRES_USER_READ_WRITE: postgres
     # Studio's MCP database tools authenticate as this role. Upstream ships
     # it without a password, so it must be set here (see docs/MCP.md).
     POSTGRES_USER_READ_ONLY: supabase_read_only_user
     ```

`supabase_read_only_user` hanya anggota `pg_read_all_data` + `pg_monitor`, jadi tool MCP bisa membaca skema dan menjalankan `execute_sql` baca, sementara `apply_migration` tetap lewat jalur `postgres`.

### 3.3 Terapkan

```bash
pct exec 173 -- bash -lc 'cd /root/supabase-certivo && docker compose up -d studio'
```

Verifikasi dari dalam LXC:

```bash
curl -sS -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8300/api/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"probe","version":"1"}}}'
# 200
```

Catatan: path MCP Studio adalah **`/api/mcp`**. `/mcp` di port Studio menghasilkan 404 (rewrite `/mcp` → `/api/mcp` hanya ada di Envoy).

### 3.4 Reverse proxy (NPM, LXC 161)

Proxy host dibuat lewat API NPM (port admin `8181`), bukan lewat UI:

| Field                                                            | Nilai                                                                                                     |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `domain_names`                                                   | `["mcpdb.certivo.cloud"]` (prod); dev: `mcpdb.certivo.my.id`, sertifikat: `mcpdbsertifikat.certivo.cloud` |
| `forward_scheme` / `forward_host` / `forward_port`               | `http` / `192.168.1.173` / `8300`                                                                         |
| `access_list_id`                                                 | `1` (Access List **MCP**)                                                                                 |
| `certificate_id`                                                 | `341` (Let's Encrypt)                                                                                     |
| `ssl_forced`, `http2_support`, `hsts_enabled`, `hsts_subdomains` | `true`                                                                                                    |
| `block_exploits`, `allow_websocket_upgrade`                      | `true`                                                                                                    |

Membuat proxy host tanpa SSL lebih dulu, lalu menerbitkan sertifikat, lalu `PUT` untuk memasang `certificate_id` — urutan ini menghindari kegagalan challenge HTTP-01 karena domain belum punya vhost.

---

## 4. Autentikasi

Endpoint memakai **HTTP Basic** dengan kredensial Access List **MCP** (id `1`) di NPM.

Tanpa header tersebut, NPM mengembalikan `401 Authorization required`. Kredensial disimpan di sisi client sebagai header `Authorization: Basic <base64(user:pass)>`.

> **Peringatan keamanan:** Jangan pernah menyimpan token Basic Auth asli di dokumentasi atau repositori. Kredensial sebelumnya sempat ter-commit secara plaintext di file ini — **segera rotasi password** pada NPM Access List `MCP` (id `1`) lalu perbarui konfigurasi di semua client.

---

## 5. Konfigurasi client

### 5.1 OpenCode

`~/.config/opencode/opencode.jsonc`:

```jsonc
// Prod (Certivo)
"supabase": {
  "enabled": true,
  "type": "remote",
  "url": "https://mcpdb.certivo.cloud/api/mcp?features=docs,database,debugging,development",
  "headers": {
    "Authorization": "Basic <BASE64_CREDENTIAL>"
  }
},
// Dev (Certivo-Dev)
"supabase-certify": {
  "enabled": true,
  "type": "remote",
  "url": "https://mcpdb.certivo.my.id/api/mcp?features=docs,database,debugging,development",
  "headers": {
    "Authorization": "Basic <BASE64_CREDENTIAL>"
  }
},
// Sertifikat (Sertifikat)
"supabase-sertifikat": {
  "enabled": true,
  "type": "remote",
  "url": "https://mcpdbsertifikat.certivo.cloud/api/mcp?features=docs,database,debugging,development",
  "headers": {
    "Authorization": "Basic <BASE64_CREDENTIAL>"
  }
}
```

### 5.2 Client lain (`mcpServers` / `~/.gemini/config/mcp_config.json`)

```json
{
  "mcpServers": {
    "supabase": {
      "type": "http",
      "url": "https://mcpdb.certivo.cloud/api/mcp?features=docs,database,debugging,development",
      "headers": {
        "Authorization": "Basic <BASE64_CREDENTIAL>"
      }
    },
    "supabase-certify": {
      "type": "http",
      "url": "https://mcpdb.certivo.my.id/api/mcp?features=docs,database,debugging,development",
      "headers": {
        "Authorization": "Basic <BASE64_CREDENTIAL>"
      }
    },
    "supabase-sertifikat": {
      "type": "http",
      "url": "https://mcpdbsertifikat.certivo.cloud/api/mcp?features=docs,database,debugging,development",
      "headers": {
        "Authorization": "Basic <BASE64_CREDENTIAL>"
      }
    }
  }
}
```

Query `features` memilih tool group yang diaktifkan: `docs`, `database`, `debugging`, `development`. Tanpa parameter itu, hanya sebagian tool yang tersedia.

### 5.3 Alternatif: SSH tunnel

Kalau tidak ingin mengekspos lewat NPM:

```bash
ssh -N -L 8300:192.168.1.173:8300 MiniPC10
# lalu arahkan client ke http://localhost:8300/api/mcp
```

Dengan cara ini `STUDIO_MCP_BIND=127.0.0.1` sudah cukup.

---

## 6. Verifikasi

```bash
# tanpa auth → 401
curl -sS -o /dev/null -w '%{http_code}\n' -X POST \
  https://mcpdb.certivo.cloud/api/mcp

# dengan auth → 200 + serverInfo (ganti ke https://mcpdb.certivo.my.id/api/mcp untuk dev)
curl -sS -u '<user>:<password>' -X POST \
  https://mcpdb.certivo.cloud/api/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"probe","version":"1"}}}'
```

Respons sukses memuat `"serverInfo":{"name":"supabase", ...}`. Untuk melihat daftar tool: `{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}`.

Cek bahwa Envoy tetap tertutup:

```bash
curl -sS -X POST https://supabase-certivo.cloud/mcp      # 403 RBAC: access denied
curl -sS -X POST https://supabase-certivo.cloud/api/mcp  # 403 Access is forbidden.
```

---

## 7. Pemeliharaan

- **Perbarui image Studio** → MCP ikut terbarui (versi MCP terlihat di `serverInfo.version`). Ikuti `update.sh` / `versions.md` di `/root/supabase-certivo`.
- **Ganti password MCP** → ubah di NPM Access List `MCP`, lalu perbarui header di semua client.
- **Rotasi sertifikat** → otomatis oleh NPM. Sertifikat id `341` berlaku sampai 2027-03-01 dan diperbarui sebelum kedaluwarsa.
- **Backup** → `docker-compose.yml`, `.env`, dan `volumes/api/envoy/lds.template.yaml` sudah di-backup dengan sufiks `.bak-YYYYMMDD-HHMMSS` sebelum diubah. Perubahan MCP hanya menyentuh `docker-compose.yml` (port) dan `.env` (dua variabel), sehingga rollback cukup mengembalikan kedua file lalu `docker compose up -d studio`.

---

## 8. Riwayat

| Tanggal    | Perubahan                                                                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-30 | Nama server MCP dan hostname disinkronkan dengan `mcp_config.json` (`supabase` → `mcpdb.certivo.cloud`, `supabase-certify` → `mcpdb.certivo.my.id`, `supabase-sertifikat` → `mcpdbsertifikat.certivo.cloud`). |
| 2026-12-22 | Kredensial Basic Auth plaintext dihapus dari §5 (ganti `<BASE64_CREDENTIAL>`, rotasi NPM Access List wajib) dan hostname diselaraskan ke `mcp-spbs.certivo.cloud` (konfirmasi prod).                          |
| 2026-12-02 | `next-devtools-mcp` didaftarkan di `.mcp.json` (bagian 9).                                                                                                                                                    |
| 2026-12-02 | MCP Studio dipublish ke `192.168.1.173:8300`; proxy host NPM `mcp-spbs-certivo.cloud` + Access List MCP + Let's Encrypt. Percobaan membuka `/mcp` di Envoy dibatalkan karena membuka akses tanpa autentikasi. |

---

## 9. Next.js DevTools MCP (dev server)

Terpisah dari MCP Supabase di atas. Sejak Next.js 16, `next dev` mengekspos endpoint MCP di `/_next/mcp`. Paket [`next-devtools-mcp`](https://www.npmjs.com/package/next-devtools-mcp) menghubungkan agen ke endpoint itu. Docs bawaan: `node_modules/next/dist/docs/01-app/02-guides/mcp.md`.

Sudah terdaftar di [`.mcp.json`](../.mcp.json) (Claude Code akan meminta persetujuan saat pertama dipakai):

```json
{
  "mcpServers": {
    "next-devtools": { "command": "pnpm", "args": ["dlx", "next-devtools-mcp@latest"] }
  }
}
```

Cara pakai: jalankan `pnpm dev`, lalu agen bisa memanggil `get_errors` (error build/runtime dengan stack ter-source-map), `get_routes`, `get_logs`, `get_page_metadata`, dan `get_compilation_issues` (Turbopack; cek kompilasi semua rute tanpa `next build`).

Catatan keamanan:

- Endpoint hanya ada di dev server lokal, tidak ada di `next start` / production.
- Skill resmi `next-dev-loop` (memakai `agent-browser` dan menyimpan sesi browser) sengaja **tidak** dipakai. Alasannya di [ADR 0005](adr/0005-official-nextjs-skills-not-vendored.md). Verifikasi browser memakai Playwright proyek (`pnpm test:e2e`).
