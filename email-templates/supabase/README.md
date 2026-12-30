# Template Email Supabase Auth (Certivo.cloud)

Semua template mengikuti palet & gaya [Design System Certivo.cloud](../../docs/DESIGN_SYSTEM.md) (`#0F6FD1`, `#0E2A47`, `#4A6580`, `#F4F7FB`, `#D9E2EC`, `#FFFFFF`, `#925900` / `#FDF3E3`, radius kartu `12px` / tombol `10px`).

## Daftar File & Subjek yang Disarankan

| File | Jenis Email | Subjek yang Disarankan | Variabel GoTrue |
| --- | --- | --- | --- |
| `confirm-signup.html` | Konfirmasi pendaftaran | `Konfirmasi email akun Certivo.cloud Anda` | `{{ .SiteURL }}`, `{{ .Email }}`, `{{ .ConfirmationURL }}` |
| `reset-password.html` | Atur ulang kata sandi | `Atur ulang kata sandi Certivo.cloud Anda` | `{{ .SiteURL }}`, `{{ .Email }}`, `{{ .ConfirmationURL }}` |
| `magic-link.html` | Tautan masuk sekali pakai | `Tautan masuk ke akun Certivo.cloud Anda` | `{{ .SiteURL }}`, `{{ .Email }}`, `{{ .ConfirmationURL }}` |
| `change-email.html` | Ganti alamat email | `Konfirmasi perubahan email akun Certivo.cloud` | `{{ .SiteURL }}`, `{{ .Email }}`, `{{ .NewEmail }}`, `{{ .ConfirmationURL }}` |
| `invite-user.html` | Undangan akun baru | `Anda diundang bergabung ke Certivo.cloud` | `{{ .SiteURL }}`, `{{ .Email }}`, `{{ .ConfirmationURL }}` |
| `reauthentication.html` | Kode verifikasi ulang (OTP) | `Kode verifikasi keamanan Certivo.cloud Anda` | `{{ .SiteURL }}`, `{{ .Email }}`, `{{ .Token }}` |

> `{{ .SiteURL }}` dipakai di seluruh template untuk logo (`{{ .SiteURL }}/headerdark.png`) dan tautan beranda/footer, serta di `change-email.html` untuk tautan `{{ .SiteURL }}/forgot-password`. Pastikan `SITE_URL` di Supabase Auth mengarah ke URL publik aplikasi.

## Cara Pasang di Supabase Self-Hosted (GoTrue)

Salin folder `email-templates/supabase` ke server Supabase (misalnya di `/root/supabase-certivo/volumes/auth/templates/`), mount ke container `auth` (mis. `/etc/gotrue/templates:ro`), lalu tambahkan di `.env` Supabase Auth:

```env
MAILER_TEMPLATES_CONFIRMATION=file:///etc/gotrue/templates/confirm-signup.html
MAILER_TEMPLATES_RECOVERY=file:///etc/gotrue/templates/reset-password.html
MAILER_TEMPLATES_MAGIC_LINK=file:///etc/gotrue/templates/magic-link.html
MAILER_TEMPLATES_EMAIL_CHANGE=file:///etc/gotrue/templates/change-email.html
MAILER_TEMPLATES_INVITE=file:///etc/gotrue/templates/invite-user.html
MAILER_TEMPLATES_REAUTHENTICATION=file:///etc/gotrue/templates/reauthentication.html

MAILER_SUBJECTS_CONFIRMATION="Konfirmasi email akun Certivo.cloud Anda"
MAILER_SUBJECTS_RECOVERY="Atur ulang kata sandi Certivo.cloud Anda"
MAILER_SUBJECTS_MAGIC_LINK="Tautan masuk ke akun Certivo.cloud Anda"
MAILER_SUBJECTS_EMAIL_CHANGE="Konfirmasi perubahan email akun Certivo.cloud"
MAILER_SUBJECTS_INVITE="Anda diundang bergabung ke Certivo.cloud"
MAILER_SUBJECTS_REAUTHENTICATION="Kode verifikasi keamanan Certivo.cloud Anda"
```

*(Di beberapa versi `docker-compose.yml` self-hosted Supabase, env GoTrue ditulis langsung dengan awalan `GOTRUE_MAILER_TEMPLATES_*` dan `GOTRUE_MAILER_SUBJECTS_*` — pastikan cocok dengan `docker-compose.yml` server.)*

Setelah mengubah env/template, recreate container `auth`:

```bash
docker compose up -d auth
```
