import Link from "next/link";
import { FileBadge, Stamp } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { EmptyState } from "@/components/app/EmptyState";
import { ListSearch } from "@/components/app/ListSearch";
import { Pagination } from "@/components/app/Pagination";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import { imageSrc } from "@/features/verification";
import { hasOrgRole, type Organization } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";
import { getSiteUrl } from "@/lib/utils/site-url";
import {
  type CertificateFilters,
  type CertificateRow,
  listCertificateIds,
  listCertificates,
  listTemplateOptions,
  SELECT_ALL_LIMIT,
} from "../../server";
import { CertificateActions, CertificatePreviewTrigger } from "./CertificateActions";
import { CertificatePanelProvider } from "./CertificatePanelProvider";
import { CertificateCheckbox, CertificateSelectionBar } from "./CertificateSelection";
import { toCertificateView } from "./to-view";

const filterSelect =
  "h-10 rounded-[10px] border border-line bg-paper px-3 pr-8 text-sm text-ink hover:border-ink/30 focus:border-brand";

/** /org/[org]/sertifikat: every certificate issued by the organization, searchable and filterable. */
export async function CertificatesContent({
  organization,
  filters,
}: {
  organization: Organization;
  filters: CertificateFilters;
}) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const canManage = hasOrgRole(organization.role, ["owner", "manager"]);
  const [{ rows, total }, templates, matchIds] = await Promise.all([
    listCertificates(organization.id, filters),
    listTemplateOptions(organization.id),
    // For "select every match" (print version, owners and managers only).
    canManage ? listCertificateIds(organization.id, filters) : Promise.resolve(null),
  ]);
  const allIds = matchIds && total <= SELECT_ALL_LIMIT ? matchIds : null;
  const origin = getSiteUrl();
  const date = new Intl.DateTimeFormat(language === "id" ? "id-ID" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const view = (row: CertificateRow) => toCertificateView(row, origin);
  const filtered = Boolean(filters.q || filters.template || filters.status);
  const keep = {
    q: filters.q || undefined,
    template: filters.template || undefined,
    status: filters.status || undefined,
  };

  const issueButton = (
    <Link
      href={orgHref(organization.slug, "penerbitan/baru")}
      className={buttonStyles({ size: "sm" })}
    >
      <Stamp aria-hidden="true" />
      {t("app.action.issue")}
    </Link>
  );

  return (
    <>
      <AppPageHeader
        title={t("app.nav.certificates")}
        description={t("app.certs.lead")}
        actions={issueButton}
      />

      <section
        aria-label={t("app.nav.certificates")}
        className="overflow-hidden rounded-2xl border border-line bg-paper"
      >
        <ListSearch q={filters.q} placeholder={t("app.certs.search")}>
          <label className="sm:w-48">
            <span className="sr-only">{t("app.certs.filter.template")}</span>
            <select
              name="template"
              defaultValue={filters.template}
              className={cn(filterSelect, "w-full")}
            >
              <option value="">{t("app.certs.filter.allTemplates")}</option>
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sm:w-40">
            <span className="sr-only">{t("app.certs.filter.status")}</span>
            <select
              name="status"
              defaultValue={filters.status}
              className={cn(filterSelect, "w-full")}
            >
              <option value="">{t("app.certs.filter.allStatus")}</option>
              <option value="valid">{t("app.recent.valid")}</option>
              <option value="expired">{t("app.recent.expired")}</option>
            </select>
          </label>
        </ListSearch>

        {rows.length === 0 ? (
          filtered ? (
            <EmptyState
              icon={FileBadge}
              title={t("app.certs.noMatch")}
              body={t("app.list.noMatchBody")}
              action={
                <Link
                  href={orgHref(organization.slug, "sertifikat")}
                  className={buttonStyles({ variant: "secondary", size: "sm" })}
                >
                  {t("app.certs.clearFilters")}
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={FileBadge}
              title={t("app.certs.emptyTitle")}
              body={t("app.certs.emptyBody")}
              action={issueButton}
            />
          )
        ) : (
          <CertificatePanelProvider slug={organization.slug} canManage={canManage}>
            <CertificateSelectionBar
              pageIds={rows.map((row) => row.id)}
              allIds={allIds}
              total={total}
            />
            <ul className="divide-y divide-line">
              {rows.map((row) => {
                const certificate = view(row);
                const expired = certificate.expired;
                const thumbnail = imageSrc(row.thumbnailUrl ?? row.imageUrl);
                return (
                  <li
                    key={row.id}
                    className="flex items-center gap-4 px-5 py-3 hover:bg-surface/50"
                  >
                    <CertificateCheckbox id={row.id} number={row.certificateNo} />
                    <CertificatePreviewTrigger certificate={certificate} thumbnail={thumbnail}>
                      <span className="font-mono text-[0.8125rem]">{row.certificateNo}</span>
                      {row.templateName && <> · {row.templateName}</>}
                    </CertificatePreviewTrigger>
                    <div className="hidden shrink-0 text-right text-sm md:block">
                      <p className="text-ink">{date.format(new Date(row.issueDate))}</p>
                      <p className="text-ink-soft">
                        {row.expiredDate
                          ? t("app.certs.until", { date: date.format(new Date(row.expiredDate)) })
                          : t("app.certs.noExpiry")}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "hidden shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold sm:inline",
                        expired ? "bg-danger/10 text-danger" : "bg-verified/10 text-verified",
                      )}
                    >
                      {t(expired ? "app.recent.expired" : "app.recent.valid")}
                    </span>
                    <CertificateActions certificate={certificate} />
                  </li>
                );
              })}
            </ul>
          </CertificatePanelProvider>
        )}

        <Pagination
          path={orgHref(organization.slug, "sertifikat")}
          page={filters.page}
          total={total}
          params={keep}
        />
      </section>
    </>
  );
}
