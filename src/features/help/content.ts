import type { AppLanguage } from "@/lib/i18n/format";

export type HelpCategoryId =
  | "getting-started"
  | "templates"
  | "issuance"
  | "print"
  | "billing"
  | "team";

export interface HelpCategory {
  id: HelpCategoryId;
  title: Record<AppLanguage, string>;
  summary: Record<AppLanguage, string>;
}

export interface HelpArticle {
  id: string;
  category: HelpCategoryId;
  title: Record<AppLanguage, string>;
  summary: Record<AppLanguage, string>;
  steps: Record<AppLanguage, string[]>;
  /** Optional org-relative route segment for a direct quick action button. */
  actionSegment?: string;
  actionLabel?: Record<AppLanguage, string>;
  keywords: string[];
}

export const HELP_CATEGORIES: readonly HelpCategory[] = [
  {
    id: "getting-started",
    title: { id: "Mulai Cepat", en: "Getting Started" },
    summary: { id: "Alur dasar dari template sampai terbit", en: "Core workflow from design to issue" },
  },
  {
    id: "templates",
    title: { id: "Desain & Template", en: "Templates & Editor" },
    summary: { id: "Tata letak teks, QR, dan halaman belakang", en: "Text layers, QR placement & dual side" },
  },
  {
    id: "issuance",
    title: { id: "Penerbitan & Excel", en: "Issuance & Excel" },
    summary: { id: "Terbitkan massal, impor spreadsheet & email", en: "Bulk issue, spreadsheets & email" },
  },
  {
    id: "print",
    title: { id: "Cetak Blanko & PDF", en: "Blanko Print & PDF" },
    summary: { id: "Kalibrasi offset dan cetak di kertas blanko", en: "Offset calibration & pre-printed paper" },
  },
  {
    id: "billing",
    title: { id: "Saldo & Billing", en: "Credits & Billing" },
    summary: { id: "Top-up kredit, promo, dan masa retensi", en: "Top-ups, promo codes & retention" },
  },
  {
    id: "team",
    title: { id: "Tim & Keamanan", en: "Team & Security" },
    summary: { id: "Peran anggota, undangan, dan verifikasi", en: "Member roles, invites & verification" },
  },
];

export const HELP_ARTICLES: readonly HelpArticle[] = [
  {
    id: "first-certificate",
    category: "getting-started",
    title: {
      id: "Cara menerbitkan sertifikat pertama dalam 3 menit",
      en: "Issue your first certificate in 3 minutes",
    },
    summary: {
      id: "Langkah lengkap mulai dari unggah desain hingga mengirim sertifikat ke peserta.",
      en: "End-to-end steps from uploading a template to sending certificates.",
    },
    steps: {
      id: [
        "Buka menu Template lalu unggah gambar latar sertifikat (PNG/JPG/WebP).",
        "Atur posisi nama penerima, nomor sertifikat, tanggal, dan kode QR di Editor, lalu Simpan.",
        "Buka menu Penerbitan → Terbitkan sertifikat, pilih template, masukkan peserta, lalu terbitkan.",
      ],
      en: [
        "Open Templates and upload your certificate background (PNG/JPG/WebP).",
        "Place recipient name, certificate number, date, and QR layers in the Editor, then Save.",
        "Open Issuance → Issue certificates, choose your template, add recipients, and issue.",
      ],
    },
    actionSegment: "issuance/new",
    actionLabel: { id: "Mulai terbitkan", en: "Start issuing" },
    keywords: ["mulai", "awal", "pertama", "start", "guide", "tutorial"],
  },
  {
    id: "public-qr-verify",
    category: "getting-started",
    title: {
      id: "Bagaimana penerima mengecek keaslian sertifikat & QR?",
      en: "How recipients verify authenticity & QR codes",
    },
    summary: {
      id: "Setiap sertifikat otomatis punya tautan publik dan kode QR yang dapat dicek tanpa login.",
      en: "Every certificate gets a public verification link and QR code accessible without login.",
    },
    steps: {
      id: [
        "Buka menu Sertifikat dan klik ikon tautan pada baris atau kartu sertifikat untuk menyalin URL verifikasi.",
        "Penerima dapat memindai QR tercetak atau mencari nomor sertifikat di halaman Cek Sertifikat.",
        "Sertifikat yang sudah lewat tanggal masa berlaku tetap tercatat asli dengan status Kedaluwarsa.",
      ],
      en: [
        "Open Certificates and click the link icon on any row or card to copy its verification URL.",
        "Recipients can scan the printed QR code or look up the number on the Verify page.",
        "Expired certificates remain verifiable as authentic with an Expired status badge.",
      ],
    },
    actionSegment: "certificates",
    actionLabel: { id: "Buka daftar sertifikat", en: "Open certificates" },
    keywords: ["qr", "verifikasi", "cek", "asli", "verify", "link", "tautan"],
  },
  {
    id: "dual-sided-template",
    category: "templates",
    title: {
      id: "Mengaktifkan sertifikat 2 halaman (transkrip / nilai)",
      en: "Enabling 2-sided templates (transcript / scores)",
    },
    summary: {
      id: "Tambahkan halaman belakang untuk daftar nilai, kompetensi, atau materi pelatihan.",
      en: "Add a back page for scores, competencies, or syllabus details.",
    },
    steps: {
      id: [
        "Saat membuat atau mengedit detail template, aktifkan opsi 2 halaman dan unggah gambar belakang.",
        "Di Editor Template, gunakan tab Depan / Belakang untuk menempatkan kolom nilai.",
        "Saat penerbitan dari Excel, kolom nilai akan otomatis dipetakan ke halaman belakang.",
      ],
      en: [
        "When creating or editing a template, enable 2-sided and upload the back background.",
        "In the Template Editor, switch between Front / Back tabs to place score fields.",
        "During Excel issuance, score columns map automatically to the back page.",
      ],
    },
    actionSegment: "templates",
    actionLabel: { id: "Kelola template", en: "Manage templates" },
    keywords: ["template", "2 halaman", "dual", "nilai", "transkrip", "score", "editor"],
  },
  {
    id: "custom-numbering",
    category: "templates",
    title: {
      id: "Mengatur format penomoran sertifikat otomatis",
      en: "Configuring automatic certificate numbering",
    },
    summary: {
      id: "Gunakan token {SEQ:3}, {YYYY}, {MM}, dan kode organisasi untuk nomor urut konsisten.",
      en: "Use {SEQ:3}, {YYYY}, {MM}, and org code tokens for consistent serial numbers.",
    },
    steps: {
      id: [
        "Buka Editor Template lalu buka panel Pengaturan Penomoran.",
        "Masukkan pola seperti SERKOM/{YYYY}/{MM}/{SEQ:3} dan cek pratinjau hasil langsung.",
        "Nomor urut akan otomatis bertambah aman tanpa duplikat saat penerbitan massal.",
      ],
      en: [
        "Open the Template Editor and expand Numbering Settings.",
        "Enter a pattern like CERT/{YYYY}/{MM}/{SEQ:3} and check the live preview.",
        "Sequence numbers increment automatically without duplicates during bulk runs.",
      ],
    },
    actionSegment: "templates",
    actionLabel: { id: "Buka template", en: "Open templates" },
    keywords: ["nomor", "penomoran", "seq", "format", "numbering", "token"],
  },
  {
    id: "excel-bulk-import",
    category: "issuance",
    title: {
      id: "Impor data peserta massal dari Excel atau tempel spreadsheet",
      en: "Bulk import recipients from Excel or clipboard paste",
    },
    summary: {
      id: "Dukung hingga 2.000 baris per penerbitan lengkap dengan pencocokan kolom otomatis.",
      en: "Supports up to 2,000 rows per batch with automatic column matching.",
    },
    steps: {
      id: [
        "Siapkan file .xlsx, .xls, atau .csv dengan baris pertama berisi nama kolom (Nama, Email, dll).",
        "Di langkah Penerima, unggah file Excel atau tempel langsung dari Google Sheets / Excel.",
        "Periksa pemetaan kolom dan pratinjau nama terpanjang di langkah Tinjau sebelum menerbitkan.",
      ],
      en: [
        "Prepare an .xlsx, .xls, or .csv file with column headers on row 1 (Name, Email, etc.).",
        "In the Recipients step, upload your file or paste directly from Google Sheets / Excel.",
        "Check column mapping and longest-name preview in Review before issuing.",
      ],
    },
    actionSegment: "issuance/new",
    actionLabel: { id: "Terbitkan massal", en: "Bulk issue" },
    keywords: ["excel", "csv", "massal", "impor", "import", "paste", "spreadsheet", "batch"],
  },
  {
    id: "bulk-email-delivery",
    category: "issuance",
    title: {
      id: "Mengirim sertifikat ke email peserta secara massal",
      en: "Sending certificates to recipients via bulk email",
    },
    summary: {
      id: "Saring sertifikat yang belum terkirim lalu kirim sekaligus dalam satu klik.",
      en: "Filter unsent certificates and deliver them in one batch action.",
    },
    steps: {
      id: [
        "Buka menu Sertifikat lalu klik Filter → Status pengiriman email → Belum dikirim.",
        "Centang checkbox di header tabel untuk memilih seluruh halaman atau semua hasil cocok.",
        "Klik Kirim email pada bar aksi untuk mengirim sertifikat beserta tautan verifikasi.",
      ],
      en: [
        "Open Certificates, click Filter → Email delivery status → Not sent.",
        "Tick the header checkbox to select the page or all matching records.",
        "Click Send email in the action bar to deliver certificates with verification links.",
      ],
    },
    actionSegment: "certificates",
    actionLabel: { id: "Buka sertifikat", en: "Open certificates" },
    keywords: ["email", "kirim", "send", "massal", "terkirim", "delivery"],
  },
  {
    id: "blanko-overlay-print",
    category: "print",
    title: {
      id: "Cetak isi di atas kertas blanko & kalibrasi posisi (offset)",
      en: "Overlay printing on blanko paper & offset calibration",
    },
    summary: {
      id: "Cetak teks, QR, dan nomor saja tanpa latar agar presisi di atas kertas sertifikat cetak.",
      en: "Print text, QR, and numbers only onto pre-printed certificate stock.",
    },
    steps: {
      id: [
        "Di Editor Template → Pengaturan Cetak, atur offset X/Y (mm) bila hasil cetak sedikit bergeser.",
        "Buka menu Sertifikat, pilih satu atau banyak sertifikat, lalu pilih Unduh cetak blanko.",
        "Uji cetak 1 lembar terlebih dahulu pada kertas biasa sebelum mencetak seluruh tumpukan.",
      ],
      en: [
        "In Template Editor → Print Settings, fine-tune X/Y offset (mm) if alignment shifts.",
        "Open Certificates, select one or more certificates, and choose Blanko print download.",
        "Test-print 1 sheet on plain paper before running the full stack.",
      ],
    },
    actionSegment: "certificates",
    actionLabel: { id: "Buka sertifikat", en: "Open certificates" },
    keywords: ["blanko", "cetak", "print", "overlay", "pdf", "offset", "kalibrasi"],
  },
  {
    id: "credits-and-topup",
    category: "billing",
    title: {
      id: "Cara kerja saldo kredit, top-up, dan masa retensi 10 tahun",
      en: "How credits, top-ups, and 10-year retention work",
    },
    summary: {
      id: "Bayar sesuai pemakaian tanpa langganan bulanan; setiap sertifikat mencakup penyimpanan 10 tahun.",
      en: "Pay-as-you-go with no monthly fee; every issued certificate includes 10-year storage.",
    },
    steps: {
      id: [
        "Buka Saldo & Billing untuk melihat sisa kredit, estimasi kapasitas terbit, dan riwayat mutasi.",
        "Pemilik organisasi dapat memilih paket top-up (QRIS / Virtual Account / PayPal) serta memasukkan kode promo.",
        "Sertifikat yang mendekati batas retensi dapat diperpanjang massal langsung dari halaman Sertifikat.",
      ],
      en: [
        "Open Credits & Billing to check remaining balance, estimated capacity, and ledger history.",
        "Organization owners can top up packages (QRIS / VA / PayPal) and apply promo codes.",
        "Certificates nearing storage retention expiry can be renewed in bulk from Certificates.",
      ],
    },
    actionSegment: "billing",
    actionLabel: { id: "Cek saldo & billing", en: "Open billing" },
    keywords: ["saldo", "kredit", "billing", "topup", "top-up", "bayar", "promo", "retensi"],
  },
  {
    id: "team-roles-invites",
    category: "team",
    title: {
      id: "Perbedaan peran Pemilik, Pengelola, dan Staf",
      en: "Differences between Owner, Manager, and Staff roles",
    },
    summary: {
      id: "Kelola siapa yang dapat mendesain template, menghapus data, atau mengelola saldo.",
      en: "Control who can edit templates, delete records, or manage billing.",
    },
    steps: {
      id: [
        "Pemilik memiliki akses penuh termasuk Pengaturan organisasi, top-up saldo, dan ubah peran anggota.",
        "Pengelola dapat membuat/edit template, menerbitkan sertifikat, mengundang staf, dan aksi massal.",
        "Staf dapat menerbitkan sertifikat memakai template yang sudah siap dan melihat daftar peserta.",
      ],
      en: [
        "Owners have full access including organization Settings, billing top-ups, and role changes.",
        "Managers can design templates, issue certificates, invite staff, and run bulk actions.",
        "Staff can issue certificates from ready templates and view recipient lists.",
      ],
    },
    actionSegment: "team",
    actionLabel: { id: "Kelola tim", en: "Manage team" },
    keywords: ["tim", "team", "peran", "role", "staf", "pengelola", "pemilik", "undang", "invite"],
  },
];
