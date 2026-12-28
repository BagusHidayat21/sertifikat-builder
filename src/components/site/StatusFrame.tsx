import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { buttonStyles } from "./button-styles";

interface StatusFrameProps {
  logoHref?: Route;
  logoLabel: string;
  topAction?: { href: Route; label: string };
  footerText?: string;
  children: ReactNode;
}

/**
 * Full-viewport frame for standalone status routes (`global-not-found.tsx`, `(app)/not-found.tsx`,
 * `(app)/error.tsx`). Keeps at most one action in the top bar so narrow mobile screens never wrap
 * or overflow. Pure Server-compatible component.
 */
export function StatusFrame({
  logoHref = "/",
  logoLabel,
  topAction,
  footerText,
  children,
}: StatusFrameProps) {
  const year = new Date().getFullYear();

  return (
    <div className="flex min-h-dvh flex-col bg-surface text-ink">
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur-md sm:px-6">
        <Logo label={logoLabel} href={logoHref} />
        {topAction && (
          <Link
            href={topAction.href}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            {topAction.label}
          </Link>
        )}
      </header>

      <main id="konten" className="flex flex-1 flex-col">
        {children}
      </main>

      <footer className="shrink-0 border-t border-line bg-paper/80 px-4 py-3.5 text-center text-xs text-ink-soft">
        {footerText ?? `© ${year} Certify`}
      </footer>
    </div>
  );
}
