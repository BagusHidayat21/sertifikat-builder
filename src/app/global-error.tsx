"use client";

import "./(site)/site.css";
import { RotateCw } from "lucide-react";
import { ThemeInitScript } from "@/components/site/ThemeInitScript";
import { buttonStyles } from "@/components/site/button-styles";
import { siteFontVariables } from "@/components/site/fonts";

/**
 * Last-resort boundary: replaces the root layout when it fails (no React context/i18n providers),
 * while still reusing `site.css` semantic tokens and `ThemeInitScript` so no inline CSS is duplicated.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest =
    error && typeof error === "object" && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <title>500 | Certify</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <ThemeInitScript />
      </head>
      <body className={siteFontVariables}>
        <div className="flex min-h-dvh flex-col bg-paper text-ink">
          <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur-md sm:px-6">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- root boundary requires full document navigation */}
            <a href="/" className="inline-flex items-center gap-2.5 text-base font-bold text-ink">
              <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <rect width="28" height="28" rx="7" className="fill-brand-strong" />
                <path
                  d="M17.5 10.5a5 5 0 1 0 0 7"
                  className="stroke-brand-on"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              </svg>
              <span>Certify</span>
            </a>
          </header>

          <main className="relative isolate flex flex-1 flex-col items-center justify-center overflow-hidden bg-surface/50 px-5 py-14">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(rgb(var(--c-ink)/0.09)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_45%,#000_40%,transparent_100%)]"
            />
            <div className="w-full max-w-lg rounded-2xl border border-line bg-paper p-7 text-center sm:p-9">
              <p className="select-none text-[clamp(3rem,8vw,4.5rem)] font-extrabold leading-none tracking-[-0.04em] tabular-nums text-danger">
                500
              </p>
              <div className="mt-4 flex justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-danger/30 bg-danger/10 px-3 py-1 text-xs font-semibold text-danger">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-danger" />
                  Server Error · Gangguan Sistem
                </span>
              </div>
              <h1 className="mt-4 text-2xl font-bold tracking-[-0.02em] text-ink">
                Terjadi kesalahan
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                Halaman ini gagal dimuat. Silakan coba lagi atau kembali ke beranda.
              </p>
              <p lang="en" className="mt-1 text-xs leading-relaxed text-ink-soft">
                Something went wrong while loading this page. Please try again.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => retry()}
                  className={buttonStyles({ size: "sm" })}
                >
                  <RotateCw aria-hidden="true" />
                  Coba lagi / Try again
                </button>
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- root boundary requires full document navigation */}
                <a href="/" className={buttonStyles({ variant: "secondary", size: "sm" })}>
                  Ke Beranda / Home
                </a>
              </div>

              {digest && (
                <p className="mt-5 inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 font-mono text-xs text-ink-soft">
                  <span>Error ID:</span>
                  <span className="font-semibold text-ink">{digest}</span>
                </p>
              )}

              <nav
                aria-label="Quick links"
                className="mt-7 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-line pt-5 text-xs font-medium text-ink-soft"
              >
                {/* eslint-disable @next/next/no-html-link-for-pages -- root boundary requires full document navigation */}
                <a href="/" className="hover:text-brand-strong hover:underline underline-offset-4">
                  Beranda
                </a>
                <a
                  href="/search"
                  className="hover:text-brand-strong hover:underline underline-offset-4"
                >
                  Cek sertifikat
                </a>
                <a
                  href="/dashboard"
                  className="hover:text-brand-strong hover:underline underline-offset-4"
                >
                  Dashboard
                </a>
                <a
                  href="/faq"
                  className="hover:text-brand-strong hover:underline underline-offset-4"
                >
                  FAQ
                </a>
                {/* eslint-enable @next/next/no-html-link-for-pages */}
              </nav>
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
