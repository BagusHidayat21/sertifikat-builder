import type { Route } from "next";
import Link from "next/link";
import { Users } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { EmptyState } from "@/components/app/EmptyState";
import { ListSearch } from "@/components/app/ListSearch";
import { ViewModeFrame } from "@/components/app/ViewModeToggle";
import { Pagination } from "@/components/app/Pagination";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getLanguage, getT } from "@/contexts/language/server";
import { hasOrgRole, type Organization } from "@/lib/auth/session-types";
import { localeForLanguage } from "@/lib/i18n/format";
import { getUserTimeZone } from "@/lib/i18n/server";
import { type ListParams, PAGE_SIZE, withParams } from "@/lib/utils/list-params";
import { listRecipients, type RecipientRow } from "../../server";
import { AddRecipientButton } from "./AddRecipientButton";
import { ExportRecipientsButton } from "./ExportRecipientsButton";
import { ImportRecipientsButton } from "./ImportRecipientsDialog";
import { RecipientActions } from "./RecipientActions";
import { RecipientCardGrid } from "./RecipientCardGrid";
import {
  RecipientCheckbox,
  RecipientPageCheckbox,
  RecipientSelectionBar,
  RecipientSelectionProvider,
} from "./RecipientSelection";
import type { RecipientView } from "./types";

function toView(row: RecipientRow): RecipientView {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    organization: row.organization,
    job: row.job,
    dateOfBirth: row.dateOfBirth,
    address: row.address,
    city: row.city,
    notes: row.notes,
  };
}

/** /org/[org]/penerima: the people certificates are issued to, searchable and paged. */
export async function RecipientsContent({
  organization,
  params,
}: {
  organization: Organization;
  params: ListParams;
}) {
  const [t, language, timeZone] = await Promise.all([getT(), getLanguage(), getUserTimeZone()]);
  const { rows, total } = await listRecipients(
    organization.id,
    params.q,
    params.page,
    params.perPage,
  );
  const canDelete = hasOrgRole(organization.role, ["owner", "manager"]);
  const date = new Intl.DateTimeFormat(localeForLanguage(language), {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  });
  const path = orgHref(organization.slug, "recipients");
  const perPageParam = params.perPage !== PAGE_SIZE ? String(params.perPage) : undefined;
  const resetHref = `${path}${withParams({}, { perPage: perPageParam })}` as Route;

  return (
    <>
      <AppPageHeader
        title={t("app.nav.recipients")}
        actions={
          <>
            <ExportRecipientsButton slug={organization.slug} q={params.q} total={total} />
            <ImportRecipientsButton slug={organization.slug} />
            <AddRecipientButton slug={organization.slug} />
          </>
        }
      />

      <RecipientSelectionProvider canDelete={canDelete}>
        <section
          aria-label={t("app.nav.recipients")}
          className="overflow-hidden rounded-2xl border border-line bg-paper"
        >
          <ListSearch
            q={params.q}
            placeholder={t("app.recipients.search")}
            keep={{ perPage: perPageParam }}
            hasActiveFilters={Boolean(params.q)}
            resetHref={resetHref}
          />

          {rows.length === 0 ? (
            params.q ? (
              <EmptyState
                icon={Users}
                title={t("app.list.noMatch", { q: params.q })}
                body={t("app.list.noMatchBody")}
                action={
                  <Link
                    href={resetHref}
                    className={buttonStyles({ variant: "secondary", size: "sm" })}
                  >
                    {t("app.list.resetFilters")}
                  </Link>
                }
              />
            ) : (
              <EmptyState
                icon={Users}
                title={t("app.recipients.emptyTitle")}
                body={t("app.recipients.emptyBody")}
                action={<AddRecipientButton slug={organization.slug} variant="secondary" />}
              />
            )
          ) : (
            <ViewModeFrame
              storageKey="recipients"
              defaultMode="list"
              meta={t("app.list.count", { count: total })}
              card={
                <>
                  <RecipientSelectionBar
                    slug={organization.slug}
                    q={params.q}
                    pageIds={rows.map((row) => row.id)}
                    total={total}
                  />
                  <div className="flex items-center border-b border-line bg-surface/40 px-4 py-2">
                    <RecipientPageCheckbox
                      pageIds={rows.map((row) => row.id)}
                      label={t("app.recipients.select.page")}
                    />
                  </div>
                  <RecipientCardGrid
                    rows={rows}
                    slug={organization.slug}
                    canDelete={canDelete}
                    toView={toView}
                    certCountLabel={(count) => t("app.recipients.certCount", { count })}
                  />
                </>
              }
              list={
                <>
                  <RecipientSelectionBar
                    slug={organization.slug}
                    q={params.q}
                    pageIds={rows.map((row) => row.id)}
                    total={total}
                  />
                  <table className="hidden w-full text-left text-sm md:table">
                    <thead className="border-b border-line bg-surface/60 text-xs font-semibold text-ink-soft">
                      <tr>
                        <th scope="col" className="w-10 py-2.5 pl-4 pr-2 align-middle">
                          <RecipientPageCheckbox pageIds={rows.map((row) => row.id)} />
                        </th>
                        <th scope="col" className="px-3 py-2.5 font-semibold">
                          {t("app.recipients.field.name")}
                        </th>
                        <th scope="col" className="px-3 py-2.5 font-semibold">
                          {t("app.recipients.field.organization")}
                        </th>
                        <th scope="col" className="hidden px-3 py-2.5 font-semibold lg:table-cell">
                          {t("app.recipients.field.city")}
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                          {t("app.recipients.col.certificates")}
                        </th>
                        <th scope="col" className="hidden px-3 py-2.5 font-semibold xl:table-cell">
                          {t("app.recipients.col.added")}
                        </th>
                        <th scope="col" className="w-12 px-3 py-2.5">
                          <span className="sr-only">{t("app.list.actions")}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {rows.map((row) => (
                        <tr key={row.id} className="transition-colors hover:bg-surface/50">
                          <td className="py-2.5 pl-4 pr-2">
                            <RecipientCheckbox id={row.id} name={row.name} />
                          </td>
                          <td className="max-w-0 px-3 py-2.5">
                            <p className="truncate font-semibold text-ink">{row.name}</p>
                            <p className="truncate text-ink-soft">
                              {row.email ?? row.phone ?? "–"}
                            </p>
                          </td>
                          <td className="max-w-0 px-3 py-2.5">
                            <p className="truncate text-ink">{row.organization ?? "–"}</p>
                            {row.job && <p className="truncate text-ink-soft">{row.job}</p>}
                          </td>
                          <td className="hidden px-3 py-2.5 text-ink lg:table-cell">
                            {row.city ?? "–"}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-ink">
                            {row.certificates}
                          </td>
                          <td className="hidden px-3 py-2.5 text-ink-soft xl:table-cell">
                            {date.format(new Date(row.createdAt))}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <RecipientActions
                              slug={organization.slug}
                              recipient={toView(row)}
                              canDelete={canDelete}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <ul className="divide-y divide-line md:hidden">
                    {rows.map((row) => (
                      <li key={row.id} className="flex items-center gap-2.5 px-3 py-2.5 sm:px-4">
                        <RecipientCheckbox id={row.id} name={row.name} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-ink">{row.name}</p>
                          <p className="truncate text-sm text-ink-soft">
                            {[row.organization, row.email].filter(Boolean).join(" · ") || "–"}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-xs tabular-nums text-ink-soft">
                          {t("app.recipients.certCount", { count: row.certificates })}
                        </span>
                        <RecipientActions
                          slug={organization.slug}
                          recipient={toView(row)}
                          canDelete={canDelete}
                        />
                      </li>
                    ))}
                  </ul>
                </>
              }
            />
          )}

          <Pagination
            path={path}
            page={params.page}
            total={total}
            pageSize={params.perPage}
            params={{ q: params.q || undefined, perPage: perPageParam }}
          />
        </section>
      </RecipientSelectionProvider>
    </>
  );
}
