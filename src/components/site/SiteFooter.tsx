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
      <Container className="grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <Logo label={t("site.logo.home")} />
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">{t("site.footer.tagline")}</p>
        </div>

        {footerNav.map((group) => (
          <nav key={group.title} aria-label={t(group.title)}>
            <h2 className="text-sm font-semibold text-ink">{t(group.title)}</h2>
            <ul className="mt-4 space-y-3">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-ink-soft hover:text-ink">
                    {t(link.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </Container>

      <div className="border-t border-line">
        <Container className="py-6 text-sm text-ink-soft">
          {t("site.footer.copyright", { year })}
        </Container>
      </div>
    </footer>
  );
}
