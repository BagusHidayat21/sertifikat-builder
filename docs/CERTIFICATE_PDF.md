# PDF Sertifikat (Vektor)

Secara bawaan, sertifikat adalah gambar PNG: template gambar ditambah teks yang dilukis di kanvas. Tombol **Download PDF** dulu hanya membungkus PNG itu ke dalam PDF. Akibatnya teks pecah saat di-zoom atau dicetak, dan tidak bisa diblok.

Template yang punya **latar PDF** juga menghasilkan PDF vektor saat generate:

- Latar tetap vektor (desain Word asli).
- Nama, nomor, nilai, dan teks lain ditulis dengan font yang ditanam ke PDF, jadi tajam di zoom berapa pun dan bisa diblok/dicopy.
- QR code digambar sebagai bentuk vektor.
- Ukuran halaman mengikuti PDF latar (misalnya A4 penuh, tanpa margin).

PDF disimpan di bucket `certificates` (`<xid>.pdf`), dan URL-nya di `certificates.pdf_url` ([migrasi certificates](../supabase/migrations/20261202102034_certificates.sql)). Tombol Download PDF di dashboard dan di `/cek` memakai file ini bila ada. Bila tidak ada, tombol itu memakai cara lama.

## Cara kerja

| Bagian                 | Lokasi                                                                                                                                                                                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tata letak teks        | Renderer PNG yang sama ([certificate-render.ts](../src/lib/render/certificate-render.ts) `drawCertificateLayers`), dijalankan pada konteks kanvas perekam ([recording-context.ts](../src/lib/render/pdf/recording-context.ts)). Posisi teks di PDF karena itu identik dengan PNG |
| Penulisan PDF          | [certificate-pdf.ts](../src/lib/render/pdf/certificate-pdf.ts) dengan `pdf-lib` + `@pdf-lib/fontkit`                                                                                                                                                                             |
| Font yang bisa ditanam | [pdf-fonts.ts](../src/lib/render/pdf/pdf-fonts.ts): Open Sans (400/600/700, tegak & miring), Poppins (400–700), dan Arial/Helvetica (dipetakan ke Liberation Sans yang lebar hurufnya identik). File TTF di `public/fonts/` (lisensi SIL OFL)                                    |
| Susunan huruf          | Teks ditulis huruf demi huruf dengan kerning dan ligatur font (operator `TJ`), sama seperti browser, jadi posisi tiap huruf di PDF selisih ≤ 1 px dari PNG                                                                                                                       |
| Dipanggil dari         | `generateSingleCertificate` (Phase 5) di [useCertificateGenerate.ts](../src/features/certificates/hooks/useCertificateGenerate.ts)                                                                                                                                               |

Teks dengan font lain (Calibri, Times New Roman, …) tidak bisa ditanam karena font sistem tidak boleh dan tidak bisa diambil browser. Teks itu digambar sebagai gambar beresolusi 4× (tetap jauh lebih tajam dari PNG, tapi tidak bisa diblok). Foto/logo tetap gambar. Open Sans bobot 500 memakai bobot terdekat karena file statisnya tidak ada.

## Memasang latar PDF pada template

1. Siapkan desain tanpa isian variabel, lalu ekspor ke PDF (Word → _Save as PDF_, atau `soffice --convert-to pdf`). Satu halaman per sisi.
2. Gambar template (PNG) untuk editor **harus hasil render PDF yang sama**, dengan rasio sisi yang sama. Contoh: `pdftoppm -r 200 -png desain.pdf sisi`. Bila rasionya beda, generate PDF gagal dan hanya PNG yang tersimpan (lihat console).
3. Unggah PDF ke bucket `templates`, lalu isi `layout_config` template:
   ```jsonc
   "pdfBackground": {
     "certificate": { "url": "https://…/templates/ubig/kompetensi-jc.pdf", "page": 0 },
     "score":       { "url": "https://…/templates/ubig/kompetensi-jc.pdf", "page": 1 }
   }
   ```
   Editor layout menyimpan ulang nilai ini apa adanya. Belum ada tombol unggah di UI: isi lewat SQL/Studio.

### Latar dari gambar (PNG) dengan teks tetap

Bila desain hanya berupa gambar (mis. PNG dari Canva), buat latar PDF-nya sendiri: satu halaman PDF berisi gambar itu, ditambah **teks tetap dan garis** (judul, "Penghargaan diberikan kepada:", nama dan jabatan penandatangan, garis) yang ditulis sebagai vektor dengan font tertanam. Hanya isian yang berubah (nama, nomor, tanggal, nilai, QR) yang menjadi layer di aplikasi. Gambar template (PNG) untuk editor dibuat dengan merender PDF latar itu (`pdftoppm -scale-to-x … -scale-to-y …`), sehingga editor, PNG, dan PDF memakai desain yang sama persis. Template Magang UBIG dibuat begini; ukuran dan posisi teks tetapnya diukur dari contoh sertifikat produksi.

Pakai file PDF ekspor desainnya (mis. dari Canva) sebagai dasar, bukan PNG: ilustrasi swirl di dalamnya vektor dan lencananya gambar 1024 px, jadi jauh lebih tajam daripada PNG 2000 px (≈ 171 dpi pada A4). Teks dan QR selalu tajam karena vektor. Logo UBIG.CO.ID di template Magang adalah potongan raster 289 dpi dari contoh sertifikat produksi (belum ada file vektornya); ganti dengan SVG/PDF logonya bila ada.

PDF dari Canva memakai MediaBox yang origin-nya bukan (0, 0) (mis. `8.58`). Kode aplikasi menyematkan halaman latar dengan kotak itu dan menggeser pojoknya ke origin, jadi PDF seperti itu tidak bergeser.

Template PT Universal Big Data (`Sertifikat Kompetensi Junior Coder (UBIG)`, `Sertifikat Magang Industri PKL (UBIG)`) di project test sudah memakai latar PDF.
