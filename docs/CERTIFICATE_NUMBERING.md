# Penomoran Sertifikat & Cek Keaslian

Template bisa mencetak nomor sertifikat otomatis, beserta QR code dan link ke halaman publik `/verify/<kode>` untuk memeriksa keaslian. Aturannya disimpan di `templates.layout_config.numbering`, dan nomor urutnya diambil dari database secara atomik lewat `next_certificate_seq()` ([migrasi certificates](../supabase/migrations/20261202102034_certificates.sql)). Untuk alokasi massal, RPC `allocate_certificate_seq_batch()` sudah disiapkan lokal ([migrasi audit_scaling_rpcs](../supabase/migrations/20261222010323_audit_scaling_rpcs.sql), menunggu verifikasi Docker & penerapan ke server). Template tanpa konfigurasi kustom dapat memakai pola bawaan dari [default-numbering.ts](../src/features/certificates/default-numbering.ts).

> **Catatan transisi rute:** `buildVerifyUrl()` di [numbering.ts](../src/features/certificates/numbering.ts#L84-L86) saat ini masih menghasilkan URL `/cek/<kode>`; rute lama tersebut otomatis 308-redirect ke `/verify/<kode>`.

## Konfigurasi

```jsonc
// templates.layout_config
"numbering": {
  "sequenceKey": "ubig-serkom-jc",                    // nama counter; boleh memakai token tanggal
  "certificateNo": "SERKOM/UBIG/JC/{SEQ:3}/{YYYY}",   // disimpan di certificates.certificate_no
  "checkNumber": "{RAND:10}",                          // kode di QR dan link /verify/<kode> (disarankan acak)
  "variables": { "registration_no": "REG-UBIG/{YYYY}/{SEQ:3}" } // opsional, variabel teks tambahan
}
```

| Token                         | Arti (dari tanggal terbit)                                                                                                                                                                                  |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{SEQ}` / `{SEQ:n}`           | Nomor urut counter, diberi nol di depan sampai `n` digit                                                                                                                                                    |
| `{RAND}` / `{RAND:n}`         | Kode acak `n` karakter (bawaan 10) dari generator acak browser. Huruf `I`, `O` dan angka `0`, `1` tidak dipakai agar tidak tertukar. 10 karakter = 2⁵⁰ kemungkinan. Pakai **sekali saja**, di `checkNumber` |
| `{YYYY}` `{YY}` `{MM}` `{DD}` | Tahun, tahun 2 digit, bulan, tanggal                                                                                                                                                                        |

- Counter dinaikkan satu kali per sertifikat oleh `next_certificate_seq(sequenceKey)`. Dua orang yang generate bersamaan tidak akan mendapat nomor yang sama.
- `sequenceKey` yang memakai token tanggal membuat counter baru per periode. Contoh: `ubig-pkl-{YY}{MM}{DD}` mulai lagi dari 0001 setiap hari.
- Nomor yang sudah diambil tidak dikembalikan bila generate gagal, sehingga bisa ada nomor yang terlewat.
- Bila nomor sertifikat diisi manual (kolom `certificate_no` di Excel), aturan ini tidak dipakai.

## Variabel yang diisi sistem

Variabel ini dipakai di teks layer (`{nama}`) dan **tidak perlu** ada di Excel:

| Variabel             | Isi                                                               |
| -------------------- | ----------------------------------------------------------------- |
| `{check_number}`     | Hasil `checkNumber`                                               |
| `{verify_url}`       | `NEXT_PUBLIC_APP_URL` + `/verify/<check_number atau certificate_no>` (saat ini `numbering.ts` masih emit `/cek/...` yang di-redirect 308) |
| `{nama_kapital}`     | Nama penerima dalam huruf kapital                                 |
| kunci di `variables` | Hasil polanya, misalnya `{registration_no}`                       |

QR layer dengan `qrData: "{{CERTIFICATE_URL}}"` berisi URL yang sama dengan `{verify_url}`.

## Menyambung nomor dari seri lama

Isi counter sekali dengan nomor terakhir yang sudah terbit, sebelum generate pertama:

```sql
insert into public.certificate_counters (scope, last_value) values ('ubig-serkom-jc', 73)
on conflict (scope) do update set last_value = excluded.last_value;
```

## Batasan

- `check_number` unik **di seluruh database** (`/verify/<kode>` tidak tahu tenant). Bila tenant lain juga memakai kode pendek, beri awalan, misalnya `"checkNumber": "ABC{SEQ:4}"`.
- **Jangan pakai kode berurutan di `checkNumber`** (`{SEQ:3}` → 001, 002, …): siapa pun bisa mengetik `/verify/002` dan membuka sertifikat orang lain yang `is_public`. Dengan `{RAND:10}`, link dan QR tidak bisa ditebak. Tanpa `checkNumber`, link memakai nomor sertifikat lengkap, yang berurutan juga.
- Kode acak melindungi **link/QR**, bukan **nomor sertifikat**. `/verify/<nomor sertifikat lengkap>` dan halaman `/search` (cari nama atau nomor) tetap bisa dipakai siapa saja, karena itu cara memeriksa sertifikat kertas dengan mengetik nomornya. Sertifikat yang tidak boleh ditemukan publik harus `is_public = false`.
- Alamat dasar link berasal dari `NEXT_PUBLIC_APP_URL`; nilainya ikut tercetak dan masuk QR. Dengan `https://certify.ubig.web.id` link menjadi `https://certify.ubig.web.id/verify/VSDFFESZV3` (44 karakter; `/cek/...` yang tercetak sebelumnya tetap diarahkan 308). Nilainya tertanam saat build, jadi sertifikat yang sudah dicetak tidak berubah bila domain ganti.

## Template PT Universal Big Data

Dua template di tenant PT Universal Big Data dibuat dari draft Word di folder `Template/` (folder kerja lokal, belum masuk git).

| Template                                            | Nomor                                                          | Kode cek                |
| --------------------------------------------------- | -------------------------------------------------------------- | ----------------------- |
| Sertifikat Kompetensi Junior Coder (UBIG), portrait | `SERKOM/UBIG/JC/001/2026`, registrasi `REG-UBIG/2026/001`      | acak, mis. `VSDFFESZV3` |
| Sertifikat Magang Industri PKL (UBIG), landscape    | `2610230001` (tanggal terbit `YYMMDD` + urutan harian 4 digit) | acak, mis. `LX28MX68CY` |

Latar ("mentahan") dibuat dengan mengosongkan isian variabel di file `.docx` asli, lalu mengekspornya ke PDF dengan LibreOffice. PDF itu dipakai sebagai latar vektor ([CERTIFICATE_PDF.md](CERTIFICATE_PDF.md)), dan hasil render-nya pada 200 DPI menjadi gambar template untuk editor. Font sertifikat (Open Sans dan Poppins) dimuat dinamis di browser melalui `registerCertificateFonts()` di [certificate-fonts.ts](../src/lib/render/certificate-fonts.ts) dengan nama keluarga aslinya.

- Data: generate lewat **Generate → Upload Excel**. Satu file berisi semua kolom depan dan belakang. Contohnya ada di `Template/contoh-data/`.
- Isi semua sel Excel sebagai **teks**: tanggal `YYYY-MM-DD`, NISN dengan nol di depan, dan desimal memakai koma.
- Pilih format tanggal `dd-indonesian-yyyy`.
- Nama kompetensi Magang sebaiknya muat dalam 2 baris (± 45 karakter per baris).
