import type { Route } from "next";
import Link from "next/link";
import { Award, HelpCircle, Home, Info, LayoutDashboard, ScanSearch } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { StatusArtwork, type StatusVariant } from "./StatusArtwork";

export type StatusLinkIcon = "home" | "dashboard" | "verify" | "certificates" | "about" | "faq";

export interface StatusQuickLink {
  href: Route;
  label: string;
  icon?: StatusLinkIcon;
}

export interface StatusMessageProps {
  code: string;
  variant?: StatusVariant;
  /**
   * - "standalone": inside `StatusFrame` (fills remaining viewport height)
   * - "embedded": inside `(main)` layout between `SiteHeader` and `SiteFooter`
   * - "compact": inside `(auth)` narrow column (`max-w-sm`)
   */
  layout?: "standalone" | "embedded" | "compact";
  badge?: string;
  title: string;
  description: string;
  /** Primary & secondary buttons rendered stacked on mobile and inline on `sm+`. */
  actions: ReactNode;
  /** Optional diagnostic reference ID (e.g. Next.js `error.digest` on 500 screens). */
  digest?: string | null;
  digestLabel?: string;
  /** Structured guidance rows ("What you can do"). */
  guidanceTitle?: string;
  hints?: string[];
  /** Bottom quick-navigation tiles. */
  quickLinksLabel?: string;
  links?: StatusQuickLink[];
}

function QuickLinkIcon({ icon }: { icon?: StatusLinkIcon }) {
  const cls = "size-4 shrink-0 text-ink-soft";
  switch (icon) {
    case "home":
      return <Home className={cls} aria-hidden="true" />;
    case "dashboard":
      return <LayoutDashboard className={cls} aria-hidden="true" />;
    case "verify":
      return <ScanSearch className={cls} aria-hidden="true" />;
    case "certificates":
      return <Award className={cls} aria-hidden="true" />;
    case "about":
      return <Info className={cls} aria-hidden="true" />;
    case "faq":
      return <HelpCircle className={cls} aria-hidden="true" />;
    default:
      return null;
  }
}

function getAccentClasses(variant: StatusVariant) {
  if (variant === "error") {
    return {
      badge: "border-danger/30 bg-danger/10 text-danger",
      dot: "bg-danger",
    };
  }
  if (variant === "forbidden" || variant === "unauthorized" || variant === "unavailable") {
    return {
      badge: "border-warning/30 bg-warning/10 text-warning",
      dot: "bg-warning",
    };
  }
  return {
    badge: "border-line bg-paper text-ink-soft",
    dot: "bg-brand",
  };
}

function resolveDefaultVariant(code: string): StatusVariant {
  if (code === "404") return "not-found";
  if (code === "403") return "forbidden";
  if (code === "401") return "unauthorized";
  if (code === "503") return "unavailable";
  return "error";
}

/**
 * Centered status card for 404, 403, 401, 500, and 503 screens using Certify's semantic tokens.
 * Pure props (no hooks), so both Server Components (`not-found.tsx`, `global-not-found.tsx`) and
 * Client Components (`error.tsx`) can render it.
 */
export function StatusMessage({
  code,
  variant,
  layout = "standalone",
  badge,
  title,
  description,
  actions,
  digest,
  digestLabel = "Error ID",
  guidanceTitle,
  hints,
  quickLinksLabel = "Quick links",
  links,
}: StatusMessageProps) {
  const resolvedVariant = variant ?? resolveDefaultVariant(code);
  const accent = getAccentClasses(resolvedVariant);
  const hasHints = Boolean(hints && hints.length > 0);
  const hasLinks = Boolean(links && links.length > 0);

  if (layout === "compact") {
    return (
      <section className="w-full">
        <div className="w-full overflow-hidden rounded-2xl border border-line bg-paper p-6 text-center">
          <StatusArtwork code={code} variant={resolvedVariant} compact />

          {badge && (
            <div className="mt-4 flex justify-center">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                  accent.badge,
                )}
              >
                <span aria-hidden="true" className={cn("size-1.5 rounded-full", accent.dot)} />
                {badge}
              </span>
            </div>
          )}

          <h1 className="mt-4 text-balance text-xl font-bold tracking-[-0.02em] text-ink">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{description}</p>

          <div className="mt-5 flex flex-col gap-2.5">{actions}</div>

          {digest && (
            <div className="mt-4 flex justify-center">
              <p className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-0.5 break-all rounded-lg border border-line bg-surface px-3 py-1.5 font-mono text-xs text-ink-soft">
                <span>{digestLabel}:</span>
                <span className="font-semibold text-ink">{digest}</span>
              </p>
            </div>
          )}

          {hasHints && (
            <ul className="mt-5 divide-y divide-line rounded-xl border border-line bg-surface/40 text-left">
              {hints!.map((hint) => (
                <li
                  key={hint}
                  className="flex items-start gap-2.5 px-3.5 py-2.5 text-xs leading-relaxed text-ink-soft"
                >
                  <span
                    aria-hidden="true"
                    className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", accent.dot)}
                  />
                  <span>{hint}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      className={cn(
        "relative isolate flex w-full flex-col items-center justify-center overflow-hidden bg-surface px-4 sm:px-6",
        layout === "standalone"
          ? "flex-1 py-6 sm:py-8"
          : "min-h-[calc(100dvh-var(--site-header-height))] py-8 sm:py-12",
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(rgb(var(--c-ink)/0.07)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_80%_70%_at_50%_45%,#000_45%,transparent_100%)]"
      />

      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-paper">
        <div
          className={cn(
            "bg-surface/55 px-5 py-6 text-center sm:px-8 sm:py-7",
            (hasHints || hasLinks) && "border-b border-line",
          )}
        >
          <StatusArtwork code={code} variant={resolvedVariant} />

          {badge && (
            <div className="mt-4 flex justify-center">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                  accent.badge,
                )}
              >
                <span aria-hidden="true" className={cn("size-1.5 rounded-full", accent.dot)} />
                {badge}
              </span>
            </div>
          )}

          <h1 className="mt-4 text-balance text-2xl font-bold tracking-[-0.02em] text-ink sm:text-[1.75rem]">
            {title}
          </h1>
          <p className="mx-auto mt-2.5 max-w-[48ch] text-sm leading-relaxed text-ink-soft sm:text-[0.9375rem]">
            {description}
          </p>

          <div className="mt-6 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            {actions}
          </div>

          {digest && (
            <div className="mt-5 flex justify-center">
              <p className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-0.5 break-all rounded-lg border border-line bg-paper px-3 py-1.5 font-mono text-xs text-ink-soft">
                <span>{digestLabel}:</span>
                <span className="font-semibold text-ink">{digest}</span>
              </p>
            </div>
          )}
        </div>

        {(hasHints || hasLinks) && (
          <div className="space-y-5 px-5 py-5 sm:px-8 sm:py-6">
            {hasHints && (
              <div>
                {guidanceTitle && (
                  <h2 className="text-xs font-semibold text-ink-soft">{guidanceTitle}</h2>
                )}
                <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-surface/40">
                  {hints!.map((hint) => (
                    <li
                      key={hint}
                      className="flex items-start gap-3 px-4 py-2.5 text-left text-sm leading-relaxed text-ink-soft"
                    >
                      <span
                        aria-hidden="true"
                        className={cn("mt-2 size-1.5 shrink-0 rounded-full", accent.dot)}
                      />
                      <span>{hint}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {hasLinks && (
              <nav aria-label={quickLinksLabel}>
                <div
                  className={cn(
                    "grid grid-cols-1 gap-2.5",
                    links!.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2",
                  )}
                >
                  {links!.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center gap-2.5 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-brand/40 hover:bg-surface hover:text-brand-strong"
                    >
                      <QuickLinkIcon icon={item.icon} />
                      <span>{item.label}</span>
                    </Link>
                  ))}
                </div>
              </nav>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
