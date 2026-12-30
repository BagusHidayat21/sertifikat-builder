import { ArrowUpRight } from "lucide-react";
import { getT } from "@/contexts/language/server";
import { Container } from "./Container";
import { HashLink } from "./HashLink";
import { Logo } from "./Logo";
import { footerNav } from "./nav";

/**
 * Compact editorial architectural footer matching the Hero & Header visual language:
 * - Tight, balanced spacing (3 balanced columns side-by-side cleanly on mobile & desktop)
 * - Proportionally scaled subtle CERTIVO wordmark
 * - Clean centered copyright colophon
 */
export async function SiteFooter() {
  const t = await getT();
  const year = new Date().getFullYear();

  return (
    <footer className="relative overflow-hidden border-t border-line/85 bg-paper text-ink">
      {/* Subtle top Cobalt/Emerald ambient studio glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-44 w-[min(90vw,720px)] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgb(var(--c-brand) / 0.08) 0%, rgb(var(--c-verified) / 0.04) 55%, transparent 75%)",
        }}
      />

      <Container className="relative z-10 pt-10 lg:pt-12">
        {/* Main Tight Asymmetric Grid */}
        <div className="grid grid-cols-1 gap-8 pb-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1.55fr)] lg:items-start lg:gap-12 lg:pb-10">
          {/* Left: Brand identity */}
          <div className="flex flex-col items-start">
            <Logo label={t("site.logo.home")} />

            <p className="mt-3 max-w-[40ch] text-sm leading-relaxed text-ink-soft">
              {t("site.footer.tagline")}
            </p>
          </div>

          {/* Right: 3 Balanced Columns (side-by-side cleanly on mobile & desktop) */}
          <div className="grid grid-cols-3 gap-x-4 gap-y-6 sm:gap-x-8 lg:justify-items-end">
            {footerNav.map((group) => (
              <nav
                key={group.title}
                aria-label={t(group.title)}
                className="w-full lg:w-auto lg:min-w-[132px]"
              >
                <h2 className="text-[0.6875rem] font-bold uppercase tracking-[0.12em] text-ink sm:text-xs">
                  {t(group.title)}
                </h2>
                <ul className="mt-3 space-y-2">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <HashLink
                        href={link.href}
                        className="group inline-flex items-center gap-1 text-[0.8125rem] font-medium text-ink-soft transition-colors duration-200 hover:text-brand sm:text-sm"
                      >
                        <span>{t(link.label)}</span>
                        <ArrowUpRight
                          aria-hidden="true"
                          className="hidden size-3 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100 sm:inline-block"
                        />
                      </HashLink>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        {/* Proportionally Scaled Subtle Editorial Wordmark */}
        <div
          aria-hidden="true"
          className="pointer-events-none -mb-1 select-none overflow-hidden text-center"
        >
          <p className="bg-gradient-to-b from-ink/10 via-ink/5 to-transparent bg-clip-text text-[clamp(3.25rem,11vw,8.5rem)] font-extrabold leading-[0.84] tracking-[-0.06em] text-transparent">
            CERTIVO
          </p>
        </div>
      </Container>

      {/* Clean Centered Copyright Bar */}
      <div className="relative z-10 border-t border-line/80 bg-surface/65">
        <Container className="py-4 text-center">
          <p className="text-xs font-medium text-ink-soft sm:text-sm">
            {t("site.footer.copyright", { year })}
          </p>
        </Container>
      </div>
    </footer>
  );
}
