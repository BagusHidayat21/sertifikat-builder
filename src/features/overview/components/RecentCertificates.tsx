import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, CalendarX2, FileBadge, FileImage } from "lucide-react";
import { Panel, panelLinkClass } from "@/components/app/Panel";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import {
  checkPath,
  formatCertificateDate,
  imageSrc,
  isCertificateExpired,
} from "@/features/verification";
import { cn } from "@/lib/utils";
import type { RecentCertificate } from "../server";

interface RecentCertificatesProps {
  slug: string;
  certificates: RecentCertificate[];
}

/** The newest certificates of the organization, each with its real picture and its status. */
export async function RecentCertificates({ slug, certificates }: RecentCertificatesProps) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);

  return (
    <Panel
      id="recent-title"
      title={t("app.recent.title")}
      flush
      className="h-full"
      action={
        certificates.length > 0 && (
          <Link href={orgHref(slug, "certificates")} className={panelLinkClass}>
            {t("app.recent.all")}
            <ArrowRight aria-hidden="true" />
          </Link>
        )
      }
    >
      {certificates.length === 0 ? (
        <div className="mx-5 mb-5 flex h-full min-h-[12rem] flex-col items-center justify-center rounded-xl border border-dashed border-line px-6 py-8 text-center">
          <FileBadge className="size-6 text-ink-soft" aria-hidden="true" />
          <p className="mt-3 max-w-[44ch] text-sm leading-relaxed text-ink-soft">
            {t("app.recent.empty")}
          </p>
          <Link
            href={orgHref(slug, "issuance/new")}
            className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-5" })}
          >
            {t("app.action.issue")}
          </Link>
        </div>
      ) : (
        <ul className="flex h-full flex-col divide-y divide-line border-t border-line">
          {certificates.map((cert) => {
            const expired = isCertificateExpired(cert.expiredDate);
            const thumbnail = imageSrc(cert.thumbnail);
            return (
              <li key={cert.id} className="flex flex-1">
                <Link
                  href={checkPath(cert.checkNumber || cert.certificateNo)}
                  className="group flex w-full items-center gap-4 px-5 py-2.5 transition-colors hover:bg-surface/70"
                >
                  <span className="flex h-11 w-[3.75rem] shrink-0 items-center justify-center overflow-hidden rounded-[4px] bg-surface p-0.5">
                    {thumbnail ? (
                      <Image
                        src={thumbnail}
                        alt=""
                        width={0}
                        height={0}
                        sizes="60px"
                        unoptimized
                        className="h-auto max-h-full w-auto max-w-full rounded-[2px] border border-line bg-paper object-contain shadow-sm"
                      />
                    ) : (
                      <FileImage className="size-4 text-ink-soft" aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {cert.recipient}
                    </span>
                    <span className="mt-0.5 block truncate text-xs tabular-nums text-ink-soft">
                      {cert.certificateNo}
                      {cert.templateName && (
                        <span className="hidden sm:inline"> · {cert.templateName}</span>
                      )}
                    </span>
                  </span>
                  <span className="hidden shrink-0 text-sm tabular-nums text-ink-soft md:block">
                    {formatCertificateDate(cert.issueDate, language)}
                  </span>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
                      expired ? "bg-danger/10 text-danger" : "bg-verified/10 text-verified",
                    )}
                  >
                    {expired ? (
                      <CalendarX2 className="size-3.5" aria-hidden="true" />
                    ) : (
                      <BadgeCheck className="size-3.5" aria-hidden="true" />
                    )}
                    {t(expired ? "app.recent.expired" : "app.recent.valid")}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
