---
name: server-page
description: Create or convert a Certify page into a Next.js 16 Server Component with a client island, a server DAL function (public or session-authenticated), generateMetadata, and notFound()/redirect(). Use when creating a new page, adding SSR/SEO metadata to a route, or wiring Server Component data loading.
---

# /server-page — halaman server-first

Semua halaman berada di `src/app/(site)/` (`(main)`, `(auth)`, `(app)`) dan mengikuti `.claude/rules/site-design.md` + `docs/DESIGN_SYSTEM.md`. Aturan App Router & metadata: `.claude/rules/app-router.md`.

Contoh yang sudah jadi:
- Tampilan + teks server: `src/app/(site)/(main)/page.tsx` + `features/marketing/components/landing/*` (section Server Component dengan `getT()`, data di `content.ts`, island kecil `SpecimenShowcase`).
- Data dari DAL + `notFound()`: `src/app/(site)/(main)/verify/[...certificate_no]/page.tsx` + `features/verification/server.ts` + `CertificateCheck.tsx` (server) dengan client island `CertificateDownloads`.
- Data dari `searchParams` + `redirect()`: `src/app/(site)/(main)/search/page.tsx` + `features/search/server.ts`.

Sebelum mulai, baca `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md` dan `docs/NEXTJS_BEST_PRACTICES.md`.

## 0. Pilih client server yang sesuai

| Halaman butuh… | Client di `@/lib/supabase/server` |
|---|---|
| Data publik (anon + RLS) | `createPublicServerClient()` |
| Data milik user login / tenant (ADR 0007) | `createSessionServerClient()` (`src/proxy.ts` sudah me-refresh session cookie) |
| Hanya teks/terjemahan statis | Tidak perlu client; panggil `const t = await getT()` (halaman jadi dinamis karena membaca cookie bahasa) |

## 1. DAL server

Di `src/features/<fitur>/server.ts` (aturan lengkap: `.claude/rules/server-data.md`):

```ts
import "server-only";
import { cache } from "react";
import {
  createPublicServerClient,
  createSessionServerClient,
} from "@/lib/supabase/server";

export const getPublicThing = cache(async (id: string): Promise<Thing | null> => {
  const { data, error } = await createPublicServerClient()
    .from("things")
    .select(THING_SELECT_PUBLIC)
    .eq("id", id)
    .maybeSingle<Thing>();
  if (error) throw new Error(`Failed to fetch thing: ${error.message}`);
  return data ?? null;
});

export const getUserThing = cache(async (id: string): Promise<Thing | null> => {
  const supabase = await createSessionServerClient();
  const { data, error } = await supabase
    .from("things")
    .select(THING_SELECT)
    .eq("id", id)
    .maybeSingle<Thing>();
  if (error) throw new Error(`Failed to fetch thing: ${error.message}`);
  return data ?? null;
});
```

Kolom select diambil dari modul murni (`selects.ts`), jangan dari `queries.ts`.

## 2. Client island

Biarkan bagian non-interaktif tetap Server Component (contoh: `CertificateCheck.tsx`). Pindahkan hanya interaksi browser (tombol unduh, salin, bagikan, form) ke client island (`"use client"`) di `features/<fitur>/components/` (contoh: `CertificateDownloads.tsx`):

```tsx
"use client";

export function CertificateDownloads({ certificate }: { certificate: DownloadableCertificate }) {
  const { t } = useLanguage();
  const { busy, downloadPdf, downloadPng } = useCertificateDownloads(certificate);
  // ...
}
```

## 3. page.tsx server

Contoh mengikuti pola `src/app/(site)/(main)/verify/[...certificate_no]/page.tsx`:

```tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getT } from "@/contexts/language/server";
import { CertificateCheck, checkPath } from "@/features/verification";
import { getPublicCertificate } from "@/features/verification/server";

type Props = PageProps<"/verify/[...certificate_no]">;

async function identifierFrom(params: Props["params"]): Promise<string> {
  const { certificate_no } = await params;
  return certificate_no.join("/");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getT();
  const certificate = await getPublicCertificate(await identifierFrom(params)); // cache()
  if (!certificate) return { title: t("checkPage.notFound.title"), robots: { index: false } };

  const name = certificate.members?.name || certificate.name;
  return {
    title: t("checkPage.metaTitle", { name }),
    robots: { index: false, follow: false }, // data orang tidak diindeks
    openGraph: { url: checkPath(certificate.certificate_no) },
  };
}

export default async function CheckPage({ params }: Props) {
  const certificate = await getPublicCertificate(await identifierFrom(params));
  if (!certificate) notFound();
  return <CertificateCheck certificate={certificate} checkedAt={new Date()} />;
}
```

- Tidak ada `"use client"` di `page.tsx`.
- 404 khusus segmen → `not-found.tsx` di folder yang sama.
- **Jangan** menambah `loading.tsx` bila rute harus mengembalikan 404 asli.
- Redirect → `redirect("/tujuan")`.

## 4. Bersihkan & Verifikasi

- Hapus file/komponen lama yang tidak terpakai (`pnpm find:unused`).
- Teks baru → `translations/id.ts` + `translations/en.ts`.
- Bila halaman masuk sitemap publik → `src/app/sitemap.ts`.
- Tambah `e2e/<halaman>.spec.ts` dengan axe (terang & gelap).
- Jalankan `/verify`. Minimal: build menunjukkan rute `ƒ` (dinamis) atau `○` (statis); `curl` memperlihatkan data di HTML; ID tak dikenal → 404.
