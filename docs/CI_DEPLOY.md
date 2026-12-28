# CI & Docker Deploy

Pipeline `.gitlab-ci.yml` berjalan di runner Docker executor dengan tag `server5` dan men-deploy aplikasi sebagai container Docker dari `registry.ubig.web.id`. PM2 tidak dipakai lagi.

## Branch dan target

| Branch       | Environment   | App / container | Path di server            | Port host | Image                                 | Env file          |
| ------------ | ------------- | --------------- | ------------------------- | --------- | ------------------------------------- | ----------------- |
| `main`       | production    | `Certify`       | `/www/wwwroot/Certify`     | `3000`    | `registry.ubig.web.id/certify`        | `ENV_PRODUCTION`  |
| `dev`        | development   | `Certify-Dev`   | `/www/wwwroot/Certify-Dev` | `3002`    | `registry.ubig.web.id/certify-dev`    | `ENV_DEV`         |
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
| `REGISTRY_USER` | Variable | User login `registry.ubig.web.id` |
| `REGISTRY_PASSWORD` | Variable (masked) | Password/token registry |
| `DEPLOY_SSH_KEY` | File | SSH private key ke server deploy |
| `DEPLOY_KNOWN_HOSTS` | File | known_hosts server deploy |
| `TELEGRAM_BOT_TOKEN` | Variable (masked) | Opsional; notify skip bila kosong |
| `TELEGRAM_CHAT_ID` | Variable | Opsional; bisa dioverride `TELEGRAM_CHAT_ID_DEV` / `TELEGRAM_CHAT_ID_SERTIFIKAT` |

Override per target (opsional, menang atas default): `DEPLOY_HOST_DEV`, `DEPLOY_USER_DEV`, `DEPLOY_PATH_DEV`, `APP_NAME_DEV`, `APP_PORT_DEV`, `IMAGE_DEV`, `DEPLOY_SSH_KEY_DEV`, `DEPLOY_KNOWN_HOSTS_DEV`, dan padanan `_SERTIFIKAT`. Default: host `192.168.1.105`, user `root`.

## Registrasi runner `server5` (Docker executor, dind privileged)

Di host runner:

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
sudo -u www -H bash -lc 'export HOME=/home/www PM2_HOME=/home/www/.pm2; pm2 delete Certify; pm2 delete Sertifikat; pm2 save'
# opsional: lepas auto-start PM2
sudo -u www -H bash -lc 'export HOME=/home/www PM2_HOME=/home/www/.pm2; pm2 unstartup systemd'
```

Pastikan server punya Docker Engine + plugin `docker compose` v2 dan bisa pull dari `registry.ubig.web.id`.

## Rollback

1. Di GitLab, **Revert** MR yang bermasalah lalu merge, atau jalankan ulang pipeline commit lama untuk branch tersebut (seluruh pipeline, termasuk build image + deploy).
2. Alternatif cepat di server: set `IMAGE=registry.ubig.web.id/<app>:<short-sha-lama>` di `$DEPLOY_PATH/.env.docker`, lalu `docker compose --env-file .env.docker -f docker-compose.yml pull && docker compose --env-file .env.docker -f docker-compose.yml up -d`.
