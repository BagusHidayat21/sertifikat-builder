import type { Route } from "next";
import Link from "next/link";
import { Home } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { buttonStyles } from "./button-styles";

export interface StatusQuickLink {
  href: Route;
  label: string;
}

interface StatusMessageProps {
  code: string;
  variant?: "not-found" | "error";
  badge?: string;
  title: string;
  description: string;
  homeLabel: string;
  homeHref?: Route;
  /** Optional diagnostic reference ID (e.g. Next.js `error.digest` on 500 screens). */
  digest?: string | null;
  digestLabel?: string;
  /** Bottom quick-navigation strip (GitHub 404/500 style). */
  links?: StatusQuickLink[];
  /** Extra actions, e.g. a "Try again" button on error pages. */
  children?: ReactNode;
}

function StatusArtwork({ code, variant }: { code: string; variant: "not-found" | "error" }) {
  const isError = variant === "error";
  return (
    <div
      className="relative mx-auto flex items-center justify-center gap-4 sm:gap-6"
      aria-hidden="true"
    >
      <div className="relative flex items-center justify-center">
        <div
          className={cn(
            "absolute -inset-4 rounded-full blur-2xl",
            isError ? "bg-danger/15" : "bg-brand/15",
          )}
        />
        <svg
          viewBox="0 0 144 108"
          className="relative h-24 w-32 drop-shadow-sm sm:h-28 sm:w-36"
          fill="none"
        >
          {/* Back sheet */}
          <rect
            x="22"
            y="14"
            width="108"
            height="78"
            rx="10"
            className="fill-surface stroke-line"
            strokeWidth="1.5"
            transform="rotate(4 76 53)"
          />
          {/* Front dashed certificate blueprint */}
          <rect
            x="14"
            y="12"
            width="108"
            height="78"
            rx="10"
            className="fill-paper stroke-line"
            strokeWidth="1.5"
            strokeDasharray={isError ? undefined : "5 4"}
          />
          {/* Header guilloche rule */}
          <rect
            x="26"
            y="26"
            width="46"
            height="6"
            rx="3"
            className={isError ? "fill-danger/25" : "fill-brand/25"}
          />
          <rect x="26" y="38" width="70" height="4" rx="2" className="fill-line" />
          <rect x="26" y="47" width="54" height="4" rx="2" className="fill-line" />
          <rect x="26" y="56" width="38" height="4" rx="2" className="fill-line" />
          {/* Official seal / alert emblem */}
          <circle
            cx="96"
            cy="64"
            r="16"
            className={cn(isError ? "fill-danger/10 stroke-danger" : "fill-brand/10 stroke-brand")}
            strokeWidth="1.75"
          />
          <circle
            cx="96"
            cy="64"
            r="11.5"
            className={isError ? "stroke-danger/45" : "stroke-brand/45"}
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
          />
          {isError ? (
            <>
              <path
                d="M96 57.5v7"
                className="stroke-danger"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle cx="96" cy="69.5" r="1.4" className="fill-danger" />
            </>
          ) : (
            <>
              <circle
                cx="94.5"
                cy="62.5"
                r="4.75"
                className="stroke-brand-strong"
                strokeWidth="2"
              />
              <path
                d="M98 66l4 4"
                className="stroke-brand-strong"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </>
          )}
        </svg>
      </div>

      <p
        className={cn(
          "select-none text-[clamp(3.75rem,9vw,5.75rem)] font-extrabold leading-none tracking-[-0.04em] tabular-nums",
          isError ? "text-danger" : "text-ink",
        )}
      >
        {code}
      </p>
    </div>
  );
}

/**
 * GitHub-inspired status screen for 404 and error routes, styled with Certify's semantic tokens.
 * Pure props (no hooks), so both Server Components (`not-found.tsx`, `global-not-found.tsx`) and
 * Client Components (`error.tsx`) can render it.
 */
export function StatusMessage({
  code,
  variant = code === "404" ? "not-found" : "error",
  badge,
  title,
  description,
  homeLabel,
  homeHref = "/",
  digest,
  digestLabel = "Error ID",
  links,
  children,
}: StatusMessageProps) {
  const isError = variant === "error";

  return (
    <section className="relative isolate flex min-h-[70dvh] w-full flex-1 flex-col items-center justify-center overflow-hidden bg-surface/50 px-5 py-14 sm:py-20">
      {/* Subtle architectural dot grid (matches landing hero stage) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(rgb(var(--c-ink)/0.09)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_45%,#000_40%,transparent_100%)]"
      />

      <div className="w-full max-w-xl text-center">
        <StatusArtwork code={code} variant={variant} />

        {badge && (
          <div className="mt-5 flex justify-center">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                isError
                  ? "border-danger/30 bg-danger/10 text-danger"
                  : "border-line bg-paper text-ink-soft",
              )}
            >
              <span
                aria-hidden="true"
                className={cn("size-1.5 rounded-full", isError ? "bg-danger" : "bg-brand")}
              />
              {badge}
            </span>
          </div>
        )}

        <h1 className="mt-4 text-balance text-2xl font-bold tracking-[-0.02em] text-ink sm:text-3xl">
          {title}
        </h1>
        <p className="mx-auto mt-3 max-w-[48ch] text-sm leading-relaxed text-ink-soft sm:text-base">
          {description}
        </p>

        {/* Primary & secondary actions */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          {children}
          <Link href={homeHref} className={buttonStyles({ size: "sm" })}>
            <Home aria-hidden="true" />
            {homeLabel}
          </Link>
        </div>

        {/* Optional diagnostic ID chip on 500 */}
        {digest && (
          <p className="mt-5 inline-flex items-center gap-2 rounded-lg border border-line bg-paper px-3 py-1.5 font-mono text-xs text-ink-soft">
            <span>{digestLabel}:</span>
            <span className="font-semibold text-ink">{digest}</span>
          </p>
        )}

        {/* GitHub-style footer quick links */}
        {links && links.length > 0 && (
          <nav
            aria-label="Quick links"
            className="mt-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t border-line pt-6 text-xs font-medium text-ink-soft"
          >
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-brand-strong hover:underline underline-offset-4"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </section>
  );
}
