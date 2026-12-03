# Design System Certify

Aturan tampilan untuk frontend baru (`src/app/(site)/`). Bila kode lama mengajarkan hal lain, ikuti dokumen ini ([CLAUDE.md](../CLAUDE.md#frontend-baru-aturan-yang-berlaku)).

Arah visual: **biru Certify + cetak resmi**. Logo dan biru tetap. Ciri khasnya diambil dari dunia sertifikat: pola garis guilloché seperti di uang dan ijazah, QR, dan nomor seri. Ciri khas itu hanya muncul lewat **satu benda**, yaitu sertifikat contoh (`CertificateSpecimen`): bergerak di hero, diam di halaman masuk/daftar, dan diberi penanda bernomor (1 nomor, 2 QR) di panduan "Di mana nomornya?" pada `/search`. Bagian lain tenang dan rapi.

## 1. Dua root layout

| Folder              | Isi                                               | Stylesheet                                    |
| ------------------- | ------------------------------------------------- | --------------------------------------------- |
| `src/app/(site)/`   | Semua halaman tamu yang sudah didesain ulang      | `(site)/site.css` (token, tanpa `!important`) |
| `src/app/(legacy)/` | Halaman dashboard lama, dibekukan sampai dipindah | `(legacy)/globals.css`                        |

Di dalam `(site)` ada dua route group, masing-masing dengan layout sendiri:

| Group    | Bingkai                                                                                                                                            | Halaman                                                                                      |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `(main)` | `SiteHeader` + `<main id="konten">` + `SiteFooter`                                                                                                 | `/`, `/about`, `/faq`, `/search`, `/cek/...`, `/c/redirect/...`                              |
| `(app)`  | Di balik login. `AccountFrame` (bilah atas saja) untuk `/dashboard` dan `/akun`; `AppShell` (sidebar + bilah atas) untuk `/org/[org]/…`. Lihat §10 | `/dashboard`, `/org/[org]/...`                                                               |
| `(auth)` | Dua kolom: form di kiri (logo, toggle, tautan kecil di bawah), `AuthShowcase` di kanan mulai `lg`                                                  | `/masuk`, `/daftar`, `/lupa-sandi`, `/atur-ulang-sandi`, `/auth/callback`, `/invite/[token]` |

- URL tidak terpengaruh nama folder dalam kurung.
- Pindah antar kedua root = full page load. Itu yang membuat CSS lama tidak bocor ke halaman baru ([ADR 0006](adr/0006-two-root-layouts-for-redesign.md)).
- `src/app/global-not-found.tsx` menangani URL yang tidak ada (dengan tampilan baru).

**Memindah halaman ke desain baru:**

1. `git mv src/app/(legacy)/<grup>/<rute> src/app/(site)/<grup-baru>/<rute>` (`(main)` untuk halaman dengan header, `(auth)` untuk form akun).
2. Tulis ulang tampilannya dengan token dan komponen di bawah, sebagai Server Component (skill `/server-page`).
3. Jalankan `pnpm find:unused`, lalu hapus komponen lama yang tidak terpakai lagi.

## 2. Warna

Semua warna lewat token. Kelas Tailwind mentah (`bg-gray-800`, `text-blue-500`) dan `dark:` untuk warna **dilarang**: mode gelap sudah ditangani token.

| Kelas Tailwind                      | Terang            | Gelap            | Untuk                                                                          |
| ----------------------------------- | ----------------- | ---------------- | ------------------------------------------------------------------------------ |
| `bg-paper`                          | `#FFFFFF`         | `#0B1626`        | Latar halaman                                                                  |
| `bg-surface`                        | `#F4F7FB`         | `#11223A`        | Pita section, panel, footer                                                    |
| `text-ink`                          | `#0E2A47`         | `#E6EEF8`        | Judul dan teks utama                                                           |
| `text-ink-soft`                     | `#4A6580`         | `#9FB3C8`        | Teks pendukung (kontras ≥ 5,6:1)                                               |
| `border-line`                       | `#D9E2EC`         | `#22364F`        | Garis dan border                                                               |
| `text-brand`, `bg-brand/10`         | `#127FE8`         | `#4DA3FF`        | Aksen, bentuk besar, ornamen. **Bukan** untuk teks kecil di atas putih (4,0:1) |
| `bg-brand-strong` + `text-brand-on` | `#0F6FD1` + putih | `#4DA3FF` + navy | Tombol utama, tautan (≥ 5:1)                                                   |
| `text-verified`, `bg-verified/10`   | `#0B7A54`         | `#34C38F`        | Status "sertifikat sah"                                                        |
| `text-warning`, `bg-warning/10`     | `#925900`         | `#F2B84B`        | "Perlu diperiksa" (data peserta, layout berubah)                               |
| `text-danger`, `bg-danger/10`       | `#C43227`         | `#FF7A6B`        | Error dan aksi yang menghapus. Variabel shadcn `--destructive` mengikutinya    |

- Token disimpan sebagai kanal RGB di `site.css`, sehingga modifier opasitas berlaku (`bg-brand/10`, `text-ink/60`).
- Variabel shadcn (`--primary`, `--border`, ...) dipetakan ke token ini, jadi `src/components/ui/*` ikut tampil benar.
- `className="theme-light"` membuat satu bagian tetap terang di mode gelap. Dipakai untuk benda "kertas" seperti sertifikat contoh.
- **Tema:** pilihan disimpan di `localStorage["ecert-theme"]`, sama dengan halaman lama. Tanpa pilihan, tampilan terang. `ThemeInitScript` memasang kelas `dark` sebelum halaman tampil, sehingga tidak ada kedip putih. Halaman yang memanggil `notFound()` datang sebagai _error shell_ lalu `<html>`-nya diganti React; `ThemeRestore` memasang kelas itu lagi sebelum paint.
- **Scroll saat pindah halaman:** `scroll-padding-top` di `site.css` sama persis dengan tinggi header. Jangan ditambah: Next.js menganggap halaman yang bagian atasnya di atas garis itu "tidak terlihat" lalu menggulirnya, sehingga halaman baru terbuka di tengah. Jarak ekstra untuk tautan `#section` diberi per elemen (`scroll-mt-8`). `<html data-scroll-behavior="smooth">` membuat Next mematikan smooth scroll saat pindah halaman (Next 16 tidak lagi melakukannya sendiri).

## 3. Tipografi

**Satu keluarga huruf untuk seluruh antarmuka:** Plus Jakarta Sans (dari foundry Indonesia untuk identitas kota Jakarta), `font-sans`, default di `body`. Judul dibedakan lewat ukuran, ketebalan (`font-bold`), dan `tracking` rapat, bukan lewat font lain.

Serif Domine (`font-certificate`) hanya dipakai di **gambar kertas sertifikat** (`CertificateSpecimen`, miniatur di `UseCases`, tiruan editor), karena itu isi sertifikat, bukan teks antarmuka. Jangan memakainya untuk judul atau teks UI.

Skala (rem, basis 16 px; **jangan** mengubah `html { font-size }`):

| Elemen     | Kelas                                                                                  |
| ---------- | -------------------------------------------------------------------------------------- |
| H1 hero    | `font-bold text-[clamp(2.4rem,1.6rem+2.6vw,3.6rem)] leading-[1.06] tracking-[-0.02em]` |
| H2 section | komponen `SectionHeading` (`clamp(1.75rem → 2.5rem)`, `leading-[1.15]`)                |
| H3         | `text-lg font-semibold`                                                                |
| Lead       | `text-lg leading-relaxed text-ink-soft`                                                |
| Isi        | default (`1rem`, `leading-relaxed` untuk paragraf)                                     |
| Kecil      | `text-sm`                                                                              |

- Panjang baris teks maksimal ±60–75 karakter (`max-w-[52ch]`, `max-w-2xl`).
- Huruf kapital semua, judul dengan satu kata berwarna lain, dan label kecil di atas judul **tidak dipakai**.

## 4. Layout & bentuk

- Lebar konten: `<Container>` (`max-w-6xl`, gutter `px-5 sm:px-8`).
- **Kepadatan: rapat tapi tetap bernapas.** Hindari pita kosong besar, tetapi jangan sampai mepet. Skala yang dipakai:

  | Jarak                                        | Kelas                                                 |
  | -------------------------------------------- | ----------------------------------------------------- |
  | Atas-bawah section                           | `py-14 lg:py-20` (penutup halaman: `pb-14 lg:pb-20`)  |
  | Pita judul halaman (`PageHeader`, hero cari) | `py-10 lg:py-14`                                      |
  | Judul section → isinya                       | `mt-9` (daftar/kartu), `mt-10` (langkah)              |
  | Judul → lead                                 | `mt-3`                                                |
  | Dua kolom berdampingan                       | `gap-8 lg:gap-14` (teks + gambar: `gap-10 lg:gap-14`) |
  | Teks → tombol                                | `mt-7`                                                |

- Pemisah antar section: `border-t border-line` atau pita `bg-surface`. Tidak memakai bayangan.
- Radius berjenjang, bukan satu radius untuk semua:

  | Radius                | Untuk               |
  | --------------------- | ------------------- |
  | 3 px                  | kertas (sertifikat) |
  | 10 px                 | tombol, input       |
  | 16 px (`rounded-2xl`) | panel               |
  | 24 px (`rounded-3xl`) | panel ajakan besar  |

- Daftar fitur/langkah berupa list dengan garis (`border-t`) atau kartu berbingkai tanpa bayangan seragam, bukan deretan kartu identik ber-bayangan. Bayangan hanya untuk benda yang "melayang" di atas panggung (sertifikat, jendela aplikasi, catatan).
- Penomoran (1, 2, 3) hanya untuk isi yang memang berurutan, seperti "Cara kerja".

## 5. Komponen

| Komponen                          | Lokasi                                      | Catatan                                                                                                                                                                                                                                                                                                                                                         |
| --------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `buttonStyles({ variant, size })` | `components/site/button-styles.ts`          | Untuk `<button>` dan `<Link>`. Variant: `primary`, `secondary`, `ghost`                                                                                                                                                                                                                                                                                         |
| `Container`                       | `components/site/Container.tsx`             | Lebar + gutter                                                                                                                                                                                                                                                                                                                                                  |
| `SiteHeader`, `SiteFooter`        | `components/site/`                          | Menu diatur di `components/site/nav.ts`. Halaman aktif ditandai `aria-current="page"` (garis bawah di desktop, latar biru muda di menu ponsel) lewat `isNavItemActive`. Kolom footer tetap berdampingan di ponsel                                                                                                                                               |
| `PageHeader`                      | `components/site/PageHeader.tsx`            | Pita `bg-surface` di atas halaman dalam: satu-satunya `h1`, lead, dan isi tambahan (form cari)                                                                                                                                                                                                                                                                  |
| `Field`                           | `components/site/Field.tsx`                 | Label + input + petunjuk + error dengan `aria-describedby`/`aria-invalid`. `type="password"` mendapat tombol tampilkan                                                                                                                                                                                                                                          |
| `/search`                         | `features/search/components/`               | Arah "satu kolom fokus" (referensi: CASRAI Verify, Have I Been Pwned): `SearchHero` (input besar di tengah, petunjuk, kalimat kepercayaan), `FindNumberGuide` (`AnnotatedSpecimen` + legenda bernomor), `SearchAnswer` (jawaban saat tidak ditemukan, kata kunci ditampilkan ulang), `SearchResultCard` (kartu horizontal dengan status Sah/Masa berlaku habis) |
| `FaqList`                         | `features/marketing/components/FaqList.tsx` | Daftar `<details>` untuk landing dan `/faq`. Data di `faqGroups` (`content.ts`); `open` membuka semua (hasil cari)                                                                                                                                                                                                                                              |

| Landing `/` | `features/marketing/components/landing/` | Referensi pola: Visme. Urutan: `Hero` (judul di tengah, pil jenis dokumen, panggung produk bergrid titik dengan `SpecimenShowcase` + `StageNote` melayang, form cek), `ProofStrip` (fakta tanpa angka), `HowItWorks`, `FeatureTabs` (tab Radix, panel `forceMount` agar teks ada di HTML; gambar layar tiruan di `visuals/` dengan bingkai `Window`), `VerifyShowcase`, `UseCases` (kategori template yang ada di dashboard), `LandingFaq`, `ClosingCta` (pita `brand-strong`) |
| `/faq` | `FaqContent` + island `FaqBrowser` | Kotak cari yang menyaring saat mengetik (tanpa JS semua tampil), kartu kelompok sebagai lompatan, lalu blok "Belum menemukan jawabannya?" |
| `/about` | `AboutContent` + `about/` | `AboutHero` (pernyataan + sertifikat contoh), misi, `AboutStory` (dua masalah lalu jawabannya di satu garis), prinsip, untuk siapa, `ClosingCta` |
| Halaman cek (`/cek`) | `features/verification/components/` | `CheckStatusBand` (pita status: hijau bila sah, tenang dengan tanda merah bila masa berlaku habis, plus waktu cek WIB), `CertificateViewer` (depan/belakang bergantian), `CertificateRecord` (data + unduh), `SharePanel` (QR halaman + tautan). Sertifikat yang tidak ditemukan dijelaskan sebagai kemungkinan salah ketik, bukan tuduhan palsu |
| `AccountActions`, `SignUpButton` | `components/site/` | Masuk / Coba gratis / Buka dashboard |
| `LanguageToggle`, `ThemeToggle`, `MobileNav` | `components/site/` | Island client kecil |
| `StatusMessage` | `components/site/StatusMessage.tsx` | 404 dan halaman error |
| `SectionHeading` | `features/marketing/components/landing/` | Judul + lead setiap section landing |
| Guilloché | `lib/render/guilloche.ts` | Fungsi murni pembuat path SVG (diuji) |
| shadcn (`components/ui/*`) | | Boleh dipakai (dialog, sheet, select, ...); warnanya otomatis dari token |

## 6. Gerak

Gerak dipakai untuk menjawab aksi pengunjung, bukan sebagai hiasan.

| Yang bergerak                      | Bagaimana                                                                                                                                                                                | Di mana                      |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Satu momen saat halaman dibuka     | Sertifikat contoh naik pelan, lalu file peserta menyusul                                                                                                                                 | `SpecimenShowcase` (`ENTER`) |
| Satu animasi yang berjalan sendiri | Nama dan nomor di sertifikat contoh berganti mengikuti baris file peserta. Ada tombol jeda (WCAG 2.2.2). Berhenti saat kursor di atasnya, saat tidak terlihat, dan saat _reduced motion_ | `hooks/useRowCycle.ts`       |
| Menu ponsel                        | Panel masuk dari kanan (300 ms, _ease-out_), tautan menyusul satu per satu, tutup lebih cepat (200 ms)                                                                                   | `MobileNav`, `ui/sheet.tsx`  |
| Tombol                             | Mengecil sedikit saat ditekan (`active:scale-[0.97]`)                                                                                                                                    | `buttonStyles`               |
| FAQ                                | Jawaban membuka dengan mulus lewat `::details-content`. Browser lama membukanya langsung                                                                                                 | `FaqList`                    |
| Ganti tema                         | _Cross-fade_ lewat View Transitions API bila tersedia                                                                                                                                    | `components/site/theme.ts`   |
| Salin tautan                       | Tombol berganti menjadi "Tersalin" dengan centang selama 2 detik, diumumkan juga ke pembaca layar                                                                                        | `ShareLink`                  |

Aturan:

- Tanpa fade-in per section, tanpa framer-motion untuk dekorasi.
- Komponen Radix (dialog, sheet) dianimasikan dengan **keyframe** `animate-in`/`animate-out` dari `tailwindcss-animate`, bukan `transition`. Radix memasang elemen langsung dalam keadaan `open`, sehingga transition tidak punya titik awal. Saat menutup, Radix hanya menunggu _animation_ selesai.
- Durasi: 150 ms untuk hover/tekan, 200–300 ms untuk buka/tutup, maksimal 700 ms untuk momen pembuka. Buka memakai _ease-out_, tutup lebih cepat dari buka.
- Selalu hormati `prefers-reduced-motion`: `motion-safe:` untuk gerak pindah posisi, `motion-reduce:` untuk mematikannya, atau `matchMedia` / `useSyncExternalStore` di hook. Saat _reduced motion_, cukup _fade_ tanpa geser.
- Konten yang bergerak sendiri lebih dari 5 detik wajib punya tombol jeda.

## 7. Aksesibilitas (wajib)

- HTML semantik: satu `h1` per halaman, `section` + `aria-labelledby`, `nav` dengan `aria-label`.
- Fokus keyboard terlihat (sudah global lewat `:focus-visible` di `site.css`). Jangan `outline-none` tanpa pengganti.
- Kontras AA: pakai pasangan token di §2.
- Tombol ikon wajib `aria-label`. Ikon dekoratif `aria-hidden`.
- Form tetap jalan tanpa JavaScript bila bisa (contoh: form cek sertifikat = GET `/search`).
- E2E menjalankan axe di mode terang dan gelap untuk setiap halaman tamu (`landing`, `guest-pages`, `auth` spec). Halaman baru memakai helper `e2e/support/a11y.ts`.

## 8. Teks

- Bahasa Indonesia baku yang ramah ("Anda"). Bahasa Inggris memakai sentence case.
- Semua teks lewat `getT()` / `t()` dengan key di kedua file terjemahan ([.claude/rules/i18n.md](../.claude/rules/i18n.md)).
- Nama aksi konsisten di seluruh situs: **Coba gratis** (daftar), **Masuk**, **Cek sertifikat**, **Buka dashboard**.
- Tidak ada angka, logo pelanggan, atau testimoni karangan. Setiap klaim fitur dicek dulu ke kode.
- Data berulang (langkah, fitur, FAQ, contoh peserta) ada di `features/<fitur>/content.ts`, bukan di JSX.

## 9. Resep: menambah section di landing

1. Buat `src/features/marketing/components/landing/<Nama>.tsx` sebagai Server Component (`async`, `const t = await getT()`).
2. Bungkus dengan `<section aria-labelledby="…">` + `<Container>` + `<SectionHeading>`.
3. Data berulang taruh di `content.ts`, teks di `landing.<nama>.*` (id dan en).
4. Export dari `features/marketing/index.ts`, lalu tempatkan di `src/app/(site)/(main)/page.tsx`.
5. Cek: `pnpm check`, `pnpm build`, `pnpm test:e2e`, lalu lihat di layar 375 px dan mode gelap.

## 10. Aplikasi (dashboard, `src/app/(site)/(app)`)

Dashboard memakai token dan font yang sama dengan situs, tetapi lebih padat. Orang bekerja di sini setiap hari, jadi isinya lebih rapat dari halaman tamu.

- **Shell** (`components/app/`):
  - `AppShell`: area kerja `bg-surface`; panel di atasnya putih (`bg-paper`). Area kerja selebar layar (tanpa `max-w`, padding `px-4 sm:px-5 lg:px-6`). Mulai `lg` ada sidebar putih 17 rem: logo di tengah, `OrgSwitcher`, `AppNavLinks` dalam kelompok (`appNavGroups` di `nav.ts`: tanpa judul, "Desain & data", "Organisasi"), lalu di kaki sidebar tautan Cek sertifikat/Bantuan dan `UserMenu variant="card"`. Di bawah `lg` sidebar menjadi `AppMobileNav` (Sheet dari kiri, isi sama).
  - Menu aktif: latar `bg-brand/10`, teks `ink` tebal, ikon `brand-strong`, garis biru 3 px di tepi kiri.
  - Bilah atas: `AppBreadcrumb` (organisasi › bagian, mulai `lg`), bahasa, tema, dan avatar `UserMenu` (hanya di bawah `lg`).
  - Menu diatur di `components/app/nav.ts`; `roles` menyembunyikan item, tetapi halamannya tetap memeriksa di server.
- **Judul halaman:** `AppPageHeader` (satu `h1` tebal 1,75–2 rem, satu kalimat penjelas, aksi di kanan). Ringkasan memakai salam sesuai jam WIB dengan nama lengkap akun dan tanggal hari ini.
- **Panel:** `components/app/Panel.tsx` (`rounded-2xl border border-line bg-paper`, judul `h2` 15 px, keterangan, aksi "Lihat semua" dengan `panelLinkClass`). Daftar dalam panel memakai `flush` dan `divide-y divide-line`. Keadaan kosong: kotak bergaris putus-putus dengan ikon, satu kalimat, dan satu tombol `secondary`.
- **Ringkasan `/org/[org]`** (`features/overview/components/`): `OverviewStats` (empat angka dalam satu panel bergaris, ikon kecil di petak `bg-brand/10`), lalu dua kolom mulai `xl`: kiri `IssuanceChart` (batang 6 bulan, bulan berjalan biru penuh dengan label angka, bulan lain `brand/30`, tooltip saat hover, tabel `sr-only`) dan `RecentCertificates`; kanan `GetStarted` (selama belum selesai; di layar sempit tampil paling atas) atau `QuickActions`, lalu `TemplateShelf`.
- **Akun `/org/[org]/akun`** (`features/profile/components/account/`): halaman akun tampil di dalam `AppShell` supaya sidebar dan bilah atas tetap ada; jalannya lewat kartu akun di kaki sidebar. `/akun` membuka organisasi pertama (tanpa organisasi: `AccountFrame wide`), dan `/profile` lama dialihkan ke `/akun` (308). Kiri: profil (nama, nama pengguna, email hanya-baca) dan kata sandi; kanan: organisasi Anda dan info akun dengan tombol keluar. Simpan profil lewat `PATCH /api/profile`.
- **Bagian organisasi** (rute di `(site)/(app)/org/[org]/(shell)/`, isi di `features/<x>/components/`): `template` (kartu dengan thumbnail, pita "Selesaikan letak data" untuk draf), `penerbitan` (kartu template siap dengan gambar aslinya, yang membuka wizard langsung di langkah Penerima; di bawahnya riwayat penerbitan: sertifikat yang terbit bersamaan dari satu template digabung per sesi, bisa dibuka untuk melihat penerimanya di panel samping) dan `penerbitan/baru` (wizard satu halaman: Template → Penerima → Detail → Tinjau, ringkasan lengket di kanan mulai `xl`, pratinjau penerima pertama dengan renderer penerbitan, lalu progres di halaman; `?template=` dan `?sumber=` memilih awalnya), `sertifikat` (daftar dengan filter template dan status; klik baris atau "Pratinjau" membuka `AppSheet` di kanan berisi gambar, data, tautan cek, dan aksi, tanpa meninggalkan daftar), `penerima` (tambah, ubah, impor Excel dengan unduhan contoh), `tim` (anggota, peran, undangan), `pengaturan` (hanya pemilik). Editor letak `template/[id]` ada di grup `(editor)`: layar penuh tanpa sidebar, dengan bilah atas sendiri.
- **Pola daftar:** cari dan filter lewat form GET (`ListSearch`, `?q=&page=`), halaman lewat tautan (`Pagination`, 20 per halaman, `lib/utils/list-params.ts`). Data diambil di server (`features/<x>/server.ts`), jadi tombol kembali dan tautan langsung bekerja.
- **Dialog dan mutasi:** `AppDialog` (Radix, ukuran `sm`/`md`/`lg`/`xl`), `ConfirmDialog` untuk hapus (tombol `bg-danger`), `EmptyState` untuk daftar kosong, `fields.tsx` untuk textarea dan select. Simpan lewat Server Action di `features/<x>/actions.ts` (`organizationForAction(slug, roles)` dulu, lalu zod, lalu `refresh()`); form memakai `useActionState` + `useActionDone`, dan isinya dipasang hanya saat dialog terbuka supaya keadaan lama tidak tersisa.
- **Panel samping:** `components/app/AppSheet.tsx` (Radix, dari kanan, selebar layar di ponsel, `sm:max-w-xl`) untuk melihat satu data dari daftar; aksi di kaki panel. Gambar yang perlu diperiksa detailnya dibuka di `ImageLightbox` (layar penuh, zoom, geser, sisi depan/belakang).
- **Bagian lama yang dipakai ulang:** kanvas editor (`templates/components/configure/`), dialog ubah sertifikat, dan potong foto profil masih bergaya lama. Mesin penerbitan (`useCertificateGenerate`) dipakai wizard baru dalam mode `silent` dengan `onProgress`; modal penerbitan lama hanya untuk `(legacy)`.
- **Kepadatan:** area kerja `pt-5 lg:pt-6`, judul halaman → isi `mb-6`, jarak antar panel `gap-5`, isi panel `px-5` dengan header `pt-4`, baris daftar `py-2.5`–`py-3`. Isi `text-sm`/`text-[0.9375rem]`, panel `rounded-2xl border border-line bg-paper`, tabel dan daftar dipisah `divide-y divide-line`. Tanpa bayangan, kecuali menu yang melayang (`Menu`) dan tooltip grafik.
- **Angka:** angka asli dari database saja (`Intl.NumberFormat("id-ID")`). Beberapa angka digabung dalam satu panel bergaris, bukan kartu-kartu identik.
- **Langkah berurutan** (checklist "Mulai di sini", wizard penerbitan) memakai nomor dalam lingkaran yang disambung garis; langkah berikutnya biru penuh, selesai = lingkaran `verified` dengan centang.
- **Menu tarik-turun:** `components/app/Menu.tsx` (Radix, warna dari token). `ui/dropdown-menu` masih berwarna lama sampai R6.
- **Ciri khas:** thumbnail sertifikat asli di kartu template, baris batch, dan pratinjau. Bagian lain tenang.
