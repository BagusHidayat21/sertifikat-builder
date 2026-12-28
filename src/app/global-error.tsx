"use client";

import "./(site)/site.css";
import { HelpCircle, Home, LayoutDashboard, RotateCw, ScanSearch } from "lucide-react";
import { StatusArtwork } from "@/components/site/StatusArtwork";
import { ThemeInitScript } from "@/components/site/ThemeInitScript";
import { buttonStyles } from "@/components/site/button-styles";
import { siteFontVariables } from "@/components/site/fonts";
import { cn } from "@/lib/utils";

const QUICK_LINKS = [
  { href: "/", label: "Beranda", icon: Home },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/search", label: "Cek sertifikat", icon: ScanSearch },
  { href: "/faq", label: "FAQ", icon: HelpCircle },
] as const;

const HINTS = [
  "Tekan Coba lagi atau muat ulang halaman beberapa saat lagi.",
  "Kembali ke beranda atau dashboard bila gangguan hanya terjadi di halaman ini.",
  "Catat ID Referensi bila muncul di atas saat melaporkan gangguan ke tim kami.",
] as const;

/**
 * Last-resort boundary: replaces the root layout when it fails (no React context/i18n providers),
 * while matching `StatusFrame` + `StatusMessage` with `site.css` tokens and `ThemeInitScript`.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest =
    error && typeof error === "object" && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;
  const year = new Date().getFullYear();

  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <title>500 | Certify</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <ThemeInitScript />
      </head>
      <body className={siteFontVariables}>
        <div className="flex min-h-dvh flex-col bg-surface text-ink">
          <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur-md sm:px-6">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- root boundary requires full document navigation */}
            <a href="/" className="inline-flex shrink-0 items-center rounded-md">
              {/* eslint-disable-next-line @next/next/no-img-element -- root boundary avoids next/image runtime */}
              <img
                src="/headerdark.png"
                alt="Certify"
                width={1174}
                height={396}
                className="h-7 w-auto"
              />
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- root boundary requires full document navigation */}
            <a href="/" className={buttonStyles({ variant: "secondary", size: "sm" })}>
              Beranda
            </a>
          </header>

          <main className="relative isolate flex flex-1 flex-col items-center justify-center overflow-hidden bg-surface px-4 py-6 sm:px-6 sm:py-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(rgb(var(--c-ink)/0.07)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_80%_70%_at_50%_45%,#000_45%,transparent_100%)]"
            />

            <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-paper">
              <div className="border-b border-line bg-surface/55 px-5 py-6 text-center sm:px-8 sm:py-7">
                <StatusArtwork code="500" variant="error" />

                <div className="mt-4 flex justify-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-danger/30 bg-danger/10 px-3 py-1 text-xs font-semibold text-danger">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-danger" />
                    Gangguan sistem
                  </span>
                </div>

                <h1 className="mt-4 text-balance text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[1.75rem]">
                  Terjadi kesalahan
                </h1>
                <p className="mx-auto mt-2.5 max-w-[48ch] text-sm leading-relaxed text-ink-soft sm:text-[0.9375rem]">
                  Halaman ini gagal dimuat. Silakan coba lagi atau kembali ke beranda.
                </p>
                <p lang="en" className="mx-auto mt-1 max-w-[48ch] text-xs leading-relaxed text-ink-soft">
                  Something went wrong while loading this page. Please try again.
                </p>

                <div className="mt-6 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                  <button
                    type="button"
                    onClick={() => retry()}
                    className={cn(
                      buttonStyles({ variant: "primary", size: "md" }),
                      "w-full sm:w-auto",
                    )}
                  >
                    <RotateCw aria-hidden="true" />
                    Coba lagi
                  </button>
                  {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- root boundary requires full document navigation */}
                  <a
                    href="/"
                    className={cn(
                      buttonStyles({ variant: "secondary", size: "md" }),
                      "w-full sm:w-auto",
                    )}
                  >
                    <Home aria-hidden="true" />
                    Ke Beranda
                  </a>
                </div>

                {digest && (
                  <div className="mt-5 flex justify-center">
                    <p className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-0.5 break-all rounded-lg border border-line bg-paper px-3 py-1.5 font-mono text-xs text-ink-soft">
                      <span>ID Referensi:</span>
                      <span className="font-semibold text-ink">{digest}</span>
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-5 px-5 py-5 sm:px-8 sm:py-6">
                <div>
                  <h2 className="text-xs font-semibold text-ink-soft">Yang bisa Anda lakukan</h2>
                  <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-surface/40">
                    {HINTS.map((hint) => (
                      <li
                        key={hint}
                        className="flex items-start gap-3 px-4 py-2.5 text-left text-sm leading-relaxed text-ink-soft"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-2 size-1.5 shrink-0 rounded-full bg-danger"
                        />
                        <span>{hint}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <nav aria-label="Tautan cepat">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {QUICK_LINKS.map(({ href, label, icon: Icon }) => (
                      <a
                        key={href}
                        href={href}
                        className="flex items-center gap-2.5 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-brand/40 hover:bg-surface hover:text-brand-strong"
                      >
                        <Icon className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
                        <span>{label}</span>
                      </a>
                    ))}
                  </div>
                </nav>
              </div>
            </div>
          </main>

          <footer className="shrink-0 border-t border-line bg-paper/80 px-4 py-3.5 text-center text-xs text-ink-soft">
            © {year} Certify
          </footer>
        </div>
      </body>
    </html>
  );
}
