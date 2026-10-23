# Penomoran Sertifikat & Cek Keaslian

Template bisa mencetak nomor sertifikat otomatis, beserta QR code dan link ke halaman publik `/cek/<kode>` untuk memeriksa keaslian. Aturannya disimpan di `templates.layout_config.numbering`, dan nomor urutnya diambil dari database secara atomik ([migrasi 012](../migrations/012_certificate_numbering.sql)).

## Konfigurasi

```jsonc
// templates.layout_config
"numbering": {
  "sequenceKey": "ubig-serkom-jc",                    // nama counter; boleh memakai token tanggal
  "certificateNo": "SERKOM/UBIG/JC/{SEQ:3}/{YYYY}",   // disimpan di certificates.certificate_no
  "checkNumber": "{SEQ:3}",                            // opsional, kode pendek untuk /cek/<kode>
  "variables": { "registration_no": "REG-UBIG/{YYYY}/{SEQ:3}" } // opsional, variabel teks tambahan
}
```

| Token | Arti (dari tanggal terbit) |
|---|---|
| `{SEQ}` / `{SEQ:n}` | Nomor urut counter, diberi nol di depan sampai `n` digit |
| `{YYYY}` `{YY}` `{MM}` `{DD}` | Tahun, tahun 2 digit, bulan, tanggal |

- Counter dinaikkan satu kali per sertifikat oleh `next_certificate_seq(sequenceKey)`. Dua orang yang generate bersamaan tidak akan mendapat nomor yang sama.
- `sequenceKey` yang memakai token tanggal membuat counter baru per periode. Contoh: `ubig-pkl-{YY}{MM}{DD}` mulai lagi dari 0001 setiap hari.
- Nomor yang sudah diambil tidak dikembalikan bila generate gagal, sehingga bisa ada nomor yang terlewat.
- Bila nomor sertifikat diisi manual (kolom `certificate_no` di Excel), aturan ini tidak dipakai.

## Variabel yang diisi sistem

Variabel ini dipakai di teks layer (`{nama}`) dan **tidak perlu** ada di Excel:

| Variabel | Isi |
|---|---|
| `{check_number}` | Hasil `checkNumber` |
| `{verify_url}` | `NEXT_PUBLIC_APP_URL` + `/cek/<check_number atau certificate_no>` |
| `{nama_kapital}` | Nama penerima dalam huruf kapital |
| kunci di `variables` | Hasil polanya, misalnya `{registration_no}` |

QR layer dengan `qrData: "{{CERTIFICATE_URL}}"` berisi URL yang sama dengan `{verify_url}`.

## Menyambung nomor dari seri lama

Isi counter sekali dengan nomor terakhir yang sudah terbit, sebelum generate pertama:

```sql
insert into public.certificate_counters (scope, last_value) values ('ubig-serkom-jc', 73)
on conflict (scope) do update set last_value = excluded.last_value;
```

## Batasan

- `check_number` unik **di seluruh database** (`/cek/<kode>` tidak tahu tenant). Bila tenant lain juga memakai kode pendek, beri awalan, misalnya `"checkNumber": "ABC{SEQ:4}"`.
- Kode pendek berurutan (001, 002, …) mudah ditebak, jadi siapa pun bisa membuka sertifikat lain yang `is_public`. Ini sesuai format kertas yang sudah ada. Bila tidak diinginkan, hapus `checkNumber` agar link memakai nomor sertifikat lengkap.

## Template PT Universal Big Data

Dua template di tenant PT Universal Big Data dibuat dari draft Word di folder `Template/` (folder kerja lokal, belum masuk git).

| Template | Nomor | Kode cek |
|---|---|---|
| Sertifikat Kompetensi Junior Coder (UBIG), portrait | `SERKOM/UBIG/JC/001/2026`, registrasi `REG-UBIG/2026/001` | `001` |
| Sertifikat Magang Industri PKL (UBIG), landscape | `2610230001` (tanggal terbit `YYMMDD` + urutan harian 4 digit) | nomor sertifikat |

Latar ("mentahan") dibuat dengan mengosongkan isian variabel di file `.docx` asli, lalu mengekspornya ke PDF dengan LibreOffice. PDF itu dipakai sebagai latar vektor ([CERTIFICATE_PDF.md](CERTIFICATE_PDF.md)), dan hasil render-nya pada 200 DPI menjadi gambar template untuk editor. Font yang dipakai, Open Sans dan Poppins, dimuat di `globals.css` dengan nama keluarga aslinya.

- Data: generate lewat **Generate → Upload Excel**. Satu file berisi semua kolom depan dan belakang. Contohnya ada di `Template/contoh-data/`.
- Isi semua sel Excel sebagai **teks**: tanggal `YYYY-MM-DD`, NISN dengan nol di depan, dan desimal memakai koma.
- Pilih format tanggal `dd-indonesian-yyyy`.
- Nama kompetensi Magang sebaiknya muat dalam 2 baris (± 45 karakter per baris).
