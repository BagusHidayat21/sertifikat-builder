import { ArrowUpRight, BadgeCheck, Building2, CalendarX2 } from "lucide-react";
import Link from "next/link";
import { getLanguage, getT } from "@/contexts/language/server";
import type { Certificate } from "@/features/certificates";
import {
  certificateVerifyCode,
  checkPath,
  formatCertificateDate,
  isCertificateExpired,
} from "@/features/verification";
import { cn } from "@/lib/utils";

interface SearchMatchesListProps {
  term: string;
  certificates: Certificate[];
}

/**
 * Shown on /search when multiple organizations issued certificates with the same human
 * `certificate_no`. Each row links directly to the globally-unique `/verify/<check_number>`.
 */
export async function SearchMatchesList({ term, certificates }: SearchMatchesListProps) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const today = new Date();

  return (
    <section
      aria-labelledby="search-matches-title"
      className="overflow-hidden rounded-2xl border border-line bg-paper/95 shadow-[0_14px_34px_-22px_rgb(11_18_32/0.16)] backdrop-blur-md"
    >
      <div
        aria-hidden="true"
        className="h-[2.5px] w-full bg-gradient-to-r from-brand-strong via-brand to-verified"
      />

      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
            <Building2 className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="search-matches-title"
              className="text-[0.9375rem] font-bold leading-snug tracking-[-0.02em] text-ink sm:text-base"
            >
              {t("searchPage.multiple.title", { count: certificates.length })}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft sm:text-sm">
              {t("searchPage.multiple.lead")}
            </p>
            <p className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-medium text-ink-soft">
              <span>{t("searchPage.answer.searched")}</span>
              <span className="break-all rounded-md bg-surface px-2 py-0.5 font-mono text-xs font-semibold text-ink ring-1 ring-line">
                {term}
              </span>
            </p>
          </div>
        </div>

        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
          {certificates.map((cert) => {
            const expired = isCertificateExpired(cert.expired_date, today);
            const issued = formatCertificateDate(cert.issue_date, language);
            const issuer =
              cert.issuer_name?.trim() ||
              cert.templates?.name ||
              cert.category ||
              cert.certificate_no;
            const program = cert.category || cert.templates?.name || null;

            return (
              <li key={cert.id}>
                <Link
                  href={checkPath(certificateVerifyCode(cert))}
                  className="group flex items-center justify-between gap-3 px-3.5 py-3 transition-colors hover:bg-surface/70 sm:px-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink transition-colors group-hover:text-brand-strong">
                      {issuer}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-soft">
                      {[program && program !== issuer ? program : null, issued]
                        .filter(Boolean)
                        .join(" · ") || cert.certificate_no}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span
                      className={cn(
                        "hidden items-center gap-1 rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold sm:inline-flex",
                        expired ? "bg-danger/10 text-danger" : "bg-verified/10 text-verified",
                      )}
                    >
                      {expired ? (
                        <CalendarX2 className="size-3" aria-hidden="true" />
                      ) : (
                        <BadgeCheck className="size-3" aria-hidden="true" />
                      )}
                      {t(expired ? "searchPage.results.expired" : "searchPage.results.valid")}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-strong">
                      <span className="hidden sm:inline">{t("searchPage.multiple.open")}</span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-4 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transform-none"
                      />
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
