# CI & Docker Deploy

Pipeline `.gitlab-ci.yml` berjalan di runner Docker executor dengan tag `server5` dan men-deploy aplikasi sebagai container Docker dari `registry.ubig.web.id`. PM2 tidak dipakai lagi.

## Branch dan target

| Branch       | Environment   | App / container | Path di server            | Port host | Image                                 | Env file          |
| ------------ | ------------- | --------------- | ------------------------- | --------- | ------------------------------------- | ----------------- |
| `main`       | production    | `Certivo`      | `/www/wwwroot/Certivo`     | `3000`    | `registry.ubig.web.id/certivo`        | `ENV_PRODUCTION`  |
| `dev`        | development   | `Certivo-Dev`  | `/www/wwwroot/Certivo-Dev` | `3002`    | `registry.ubig.web.id/certivo-dev`    | `ENV_DEV`         |
| `sertifikat` | sertifikat    | `Sertifikat`    | `/www/wwwroot/Sertifikat`  | `3001`    | `registry.ubig.web.id/sertifikat`     | `ENV_SERTIFIKAT`  |

Setiap push ke salah satu branch di atas menjalankan `install` → `lint`/`typecheck`/`test` → `build` (image Docker di-push ke registry dengan tag `<short-sha>` dan `latest`) → `deploy` (SSH ke server, `docker compose pull && up -d`, health check, verifikasi `NEXT_PUBLIC_APP_URL`) → notifikasi Telegram. Merge request dan branch lain hanya menjalankan pengecekan.

## Arsitektur image

- `Dockerfile` multi-stage: `deps` (pnpm install) → `builder` (`pnpm build` dengan `.env.production.local` sebagai BuildKit secret) → `runner` (`node:24-bookworm-slim`, user non-root, `node server.js` dari `.next/standalone`).
- `NEXT_PUBLIC_*` di-inline saat build, jadi nilai env branch diambil dari GitLab File variable (`ENV_*`) dan tidak pernah masuk layer image.
- `docker-compose.yml` di tiap folder deploy membaca `IMAGE`, `APP_NAME`, `APP_PORT` dari `.env.docker` (dibuat job deploy) dan env runtime dari `.env.production.local` (di-sync job deploy, permission `600`).

## GitLab CI/CD variables

Wajib ada di _Settings → CI/CD → Variables_:

| Variable | Tipe | Keterangan |
| --- | --- | --- |
| `ENV_PRODUCTION` | File | Env file build+run untuk `main` |
| `ENV_DEV` | File | Env file build+run untuk `dev` |
| `ENV_SERTIFIKAT` | File | Env file build+run untuk `sertifikat` |
| `REGISTRY_HOST` | Variable | Host registry, mis. `registry.ubig.web.id` |
| `REGISTRY_USER` | Variable | User login registry |
| `REGISTRY_PASSWORD` | Variable (masked) | Password/token registry |
| `DEPLOY_HOST` | Variable | Host server deploy (mis. `192.168.1.105`) |
| `DEPLOY_USER` | Variable | User SSH deploy (mis. `root`) |
| `DEPLOY_SSH_KEY` | File | SSH private key ke server deploy |
| `DEPLOY_KNOWN_HOSTS` | File | known_hosts server deploy |
| `TELEGRAM_BOT_TOKEN` | Variable (masked) | Opsional; notify skip bila kosong |
| `TELEGRAM_CHAT_ID` | Variable | Opsional; bisa dioverride `TELEGRAM_CHAT_ID_DEV` / `TELEGRAM_CHAT_ID_SERTIFIKAT` |

Override per target (opsional, menang atas default): `DEPLOY_HOST_DEV`, `DEPLOY_USER_DEV`, `DEPLOY_PATH_DEV`, `APP_NAME_DEV`, `APP_PORT_DEV`, `IMAGE_DEV`, `DEPLOY_SSH_KEY_DEV`, `DEPLOY_KNOWN_HOSTS_DEV`, dan padanan `_SERTIFIKAT`. Default host/user tidak di-hardcode: `DEPLOY_HOST` dan `DEPLOY_USER` wajib ada di GitLab CI/CD variables.

## Variabel lama yang dipertahankan vs baru

| Variable | Status | Catatan |
| --- | --- | --- |
| `ENV_PRODUCTION` | dipakai | env build+run `main` |
| `ENV_SERTIFIKAT` | dipakai | env build+run `sertifikat` |
| `TELEGRAM_BOT_TOKEN` | dipakai | opsional |
| `TELEGRAM_CHAT_ID` | dipakai | opsional |
| `TELEGRAM_CHAT_ID_SERTIFIKAT` | dipakai | opsional, override chat untuk `sertifikat` |
| `DEPLOY_SSH_KEY` | dipakai | bisa tetap, atau pakai `_DEV` / `_SERTIFIKAT` |
| `DEPLOY_KNOWN_HOSTS` | dipakai | bisa tetap, atau pakai `_DEV` / `_SERTIFIKAT` |
| `DEPLOY_HOST`, `DEPLOY_USER` | **pindah ke GitLab variable** | wajib; tidak lagi di-hardcode di `.gitlab-ci.yml` |
| `DEPLOY_PATH`, `APP_NAME`, `APP_PORT` | tidak perlu | default per branch di `.gitlab-ci.yml`, override dengan suffiks `_DEV`/`_SERTIFIKAT` bila beda |
| `ENV_DEV` | **baru** | env build+run `dev` |
| `REGISTRY_HOST` | **baru** | host registry |
| `REGISTRY_USER` | **baru** | user registry |
| `REGISTRY_PASSWORD` | **baru** | password/token registry (masked) |
| `TELEGRAM_CHAT_ID_DEV` | baru, opsional | override chat untuk `dev` |

Variable lama yang tidak lagi relevan setelah deploy Docker (bila ada di project):

- `APP_NAME`, `APP_PORT`, `DEPLOY_PATH`, `APP_NAME_SERTIFIKAT`, `APP_PORT_SERTIFIKAT`, `DEPLOY_PATH_SERTIFIKAT` — hanya perlu bila kamu ingin override default; kalau tidak, hapus.
- Variabel yang terkait PM2 (mis. path pm2/node, startup args) — hapus.
- `DOCKER_AUTH_CONFIG` bila dulu dipakai — tidak terpakai lagi; login registry memakai `REGISTRY_USER`/`REGISTRY_PASSWORD`.



Di host runner:
## Registrasi runner `server5` (Docker executor, dind privileged)

```toml
# /etc/gitlab-runner/config.toml
[[runners]]
  name = "server5-docker"
  url = "https://gitlab.ubig.co.id"
  token = "<runner-token>"
  executor = "docker"
  [runners.docker]
    image = "docker:29-cli"
    privileged = true
    disable_entrypoint_overwrite = false
    oom_kill_disable = false
    disable_cache = false
    volumes = ["/cache"]
    network_mtu = 0
  [runners.cache]
    Type = "local"
```

Daftarkan runner dengan tag `server5`:

```bash
gitlab-runner register \
  --non-interactive \
  --url https://gitlab.ubig.co.id \
  --token <runner-token> \
  --executor docker \
  --docker-image docker:29-cli \
  --docker-privileged \
  --tag-list server5
```

Job shell/node memakai image `node:24-bookworm`; job build memakai `docker:29-cli` + service `docker:29-dind`; job deploy memakai `docker:29-cli` + `openssh-client`/`rsync` yang di-install di `before_script`.

## Langkah manual sekali sebelum deploy Docker pertama

Container Docker akan memakai port yang sama dengan proses PM2 lama. Hentikan dulu PM2 di server target agar port tidak bentrok:

```bash
sudo -u www -H bash -lc 'export HOME=/home/www PM2_HOME=/home/www/.pm2; pm2 delete Certivo; pm2 delete Sertifikat; pm2 save'
# opsional: lepas auto-start PM2
sudo -u www -H bash -lc 'export HOME=/home/www PM2_HOME=/home/www/.pm2; pm2 unstartup systemd'
```

Pastikan server punya Docker Engine + plugin `docker compose` v2 dan bisa pull dari `registry.ubig.web.id`.

## Rollback

1. Di GitLab, **Revert** MR yang bermasalah lalu merge, atau jalankan ulang pipeline commit lama untuk branch tersebut (seluruh pipeline, termasuk build image + deploy).
2. Alternatif cepat di server: set `IMAGE=registry.ubig.web.id/<app>:<short-sha-lama>` di `$DEPLOY_PATH/.env.docker`, lalu `docker compose --env-file .env.docker -f docker-compose.yml pull && docker compose --env-file .env.docker -f docker-compose.yml up -d`.
