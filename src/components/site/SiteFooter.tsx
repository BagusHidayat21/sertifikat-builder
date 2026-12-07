import Link from "next/link";
import { getT } from "@/contexts/language/server";
import { Container } from "./Container";
import { Logo } from "./Logo";
import { footerNav } from "./nav";

/** Bottom of every (site) page. Link columns come from `footerNav` in ./nav.ts. */
export async function SiteFooter() {
  const t = await getT();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-line bg-surface">
      <Container className="grid grid-cols-1 gap-8 py-8 md:grid-cols-[minmax(0,1.4fr)_minmax(0,3fr)] md:gap-10 md:py-10">
        <div className="max-w-xs">
          <Logo label={t("site.logo.home")} />
          <p className="mt-3 text-sm leading-relaxed text-ink-soft md:mt-4">
            {t("site.footer.tagline")}
          </p>
        </div>

        {/* Two columns on narrow phones, three side-by-side from 420px up so the footer stays compact. */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 min-[420px]:grid-cols-3 sm:gap-x-8">
          {footerNav.map((group) => (
            <nav key={group.title} aria-label={t(group.title)}>
              <h2 className="text-sm font-semibold text-ink">{t(group.title)}</h2>
              <ul className="mt-3 space-y-2.5 md:mt-4 md:space-y-3">
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-ink-soft transition-colors hover:text-ink"
                    >
                      {t(link.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </Container>

      <div className="border-t border-line">
        <Container className="py-5 text-sm text-ink-soft md:py-6">
          {t("site.footer.copyright", { year })}
        </Container>
      </div>
    </footer>
  );
}
