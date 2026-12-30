import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { FileImage, LayoutTemplate, PenSquare } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { EmptyState } from "@/components/app/EmptyState";
import { ListSearch } from "@/components/app/ListSearch";
import { ViewModeFrame } from "@/components/app/ViewModeToggle";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { hasOrgRole, type Organization } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";
import { listTemplates } from "../../server";
import { NewTemplateButton } from "./NewTemplateButton";
import { TemplateActions } from "./TemplateActions";

/** /org/[org]/template: the organization's certificate designs as a grid of cards. */
export async function TemplatesContent({
  organization,
  q,
  openNew = false,
}: {
  organization: Organization;
  q: string;
  openNew?: boolean;
}) {
  const t = await getT();
  const templates = await listTemplates(organization.id, q);
  const canDelete = hasOrgRole(organization.role, ["owner", "manager"]);
  const editorHref = (slugOrId: string) => orgHref(organization.slug, `templates/${slugOrId}`);
  const issueHref = (id: string) =>
    // The id comes from the database; penerbitan/baru is a real route.
    `${orgHref(organization.slug, "issuance/new")}?template=${id}` as Route;

  return (
    <>
      <AppPageHeader
        title={t("app.nav.templates")}
        actions={<NewTemplateButton slug={organization.slug} autoOpen={openNew} />}
      />

      <section
        aria-label={t("app.nav.templates")}
        className="overflow-hidden rounded-2xl border border-line bg-paper"
      >
        <ListSearch
          q={q}
          placeholder={t("app.templates.search")}
          hasActiveFilters={Boolean(q)}
          resetHref={orgHref(organization.slug, "templates")}
        />
        {templates.length === 0 ? (
          q ? (
            <EmptyState
              icon={LayoutTemplate}
              title={t("app.list.noMatch", { q })}
              body={t("app.list.noMatchBody")}
              action={
                <Link
                  href={orgHref(organization.slug, "templates")}
                  className={buttonStyles({ variant: "secondary", size: "sm" })}
                >
                  {t("app.list.resetFilters")}
                </Link>
              }
            />
          ) : (
            <EmptyState
              icon={LayoutTemplate}
              title={t("app.templates.emptyTitle")}
              body={t("app.templates.emptyBody")}
              action={<NewTemplateButton slug={organization.slug} variant="secondary" />}
            />
          )
        ) : (
          <ViewModeFrame
            storageKey="templates"
            defaultMode="card"
            meta={t("app.list.count", { count: templates.length })}
            card={
              <ul className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3 2xl:grid-cols-4">
                {templates.map((template) => (
                  <li
                    key={template.id}
                    className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-paper transition-all hover:border-ink/25 hover:shadow-[0_12px_32px_-20px_rgb(14_42_71/0.45)]"
                  >
                    <Link
                      href={editorHref(template.slug)}
                      className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-surface p-3"
                      aria-label={t("app.templates.openEditor", { name: template.name })}
                    >
                      {template.image ? (
                        <Image
                          src={template.image}
                          alt=""
                          width={0}
                          height={0}
                          sizes="(min-width: 1536px) 22vw, (min-width: 1280px) 28vw, (min-width: 640px) 45vw, 90vw"
                          unoptimized
                          className="h-auto max-h-full w-auto max-w-full rounded-[4px] border border-line bg-paper object-contain shadow-[0_6px_16px_-6px_rgb(14_42_71/0.22)] transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
                        />
                      ) : (
                        <FileImage className="size-7 text-ink-soft" aria-hidden="true" />
                      )}
                      <span className="absolute left-3 top-3 flex gap-1.5">
                        <span
                          className={cn(
                            "flex items-center gap-1.5 rounded-full bg-paper/95 px-2 py-0.5 text-xs font-semibold shadow-sm",
                            template.ready ? "text-verified" : "text-ink-soft",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-1.5 rounded-full",
                              template.ready ? "bg-verified" : "bg-ink-soft/60",
                            )}
                          />
                          {t(template.ready ? "app.shelf.ready" : "app.shelf.draft")}
                        </span>
                        {template.dual && (
                          <span className="rounded-full bg-paper/95 px-2 py-0.5 text-xs font-semibold text-ink-soft shadow-sm">
                            {t("app.templates.dualBadge")}
                          </span>
                        )}
                      </span>
                    </Link>
                    <div className="flex items-start gap-2 border-t border-line px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-ink">{template.name}</p>
                        <p className="truncate text-sm text-ink-soft">
                          {template.category} · {t(`app.templates.${template.orientation}`)} ·{" "}
                          {t("app.recipients.certCount", { count: template.certificates })}
                        </p>
                      </div>
                      <TemplateActions
                        slug={organization.slug}
                        template={{
                          id: template.id,
                          name: template.name,
                          category: template.category,
                          orientation: template.orientation,
                          dual: template.dual,
                          image: template.image,
                          scoreImage: template.scoreImage,
                        }}
                        editorHref={editorHref(template.slug)}
                        issueHref={template.ready ? issueHref(template.id) : null}
                        canDelete={canDelete}
                      />
                    </div>
                    {!template.ready && (
                      <Link
                        href={editorHref(template.slug)}
                        className="flex items-center gap-2 border-t border-line bg-brand/5 px-4 py-2 text-sm font-semibold text-brand-strong transition-colors hover:bg-brand/10"
                      >
                        <PenSquare className="size-4" aria-hidden="true" />
                        {t("app.templates.finishLayout")}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            }
            list={
              <ul className="divide-y divide-line">
                {templates.map((template) => (
                  <li
                    key={template.id}
                    className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface/50 sm:gap-4 sm:px-4"
                  >
                    <Link
                      href={editorHref(template.slug)}
                      aria-label={t("app.templates.openEditor", { name: template.name })}
                      className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface p-1"
                    >
                      {template.image ? (
                        <Image
                          src={template.image}
                          alt=""
                          width={0}
                          height={0}
                          sizes="64px"
                          unoptimized
                          className="h-auto max-h-full w-auto max-w-full rounded-[2px] border border-line bg-paper object-contain shadow-sm"
                        />
                      ) : (
                        <FileImage className="size-4 text-ink-soft" aria-hidden="true" />
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={editorHref(template.slug)}
                        className="block truncate font-semibold text-ink hover:text-brand-strong"
                      >
                        {template.name}
                      </Link>
                      <p className="truncate text-xs text-ink-soft sm:text-sm">
                        {template.category} · {t(`app.templates.${template.orientation}`)} ·{" "}
                        {t("app.recipients.certCount", { count: template.certificates })}
                      </p>
                    </div>
                    <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
                      {template.dual && (
                        <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-xs font-medium text-ink-soft">
                          {t("app.templates.dualBadge")}
                        </span>
                      )}
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                          template.ready
                            ? "bg-verified/10 text-verified"
                            : "bg-surface text-ink-soft",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "size-1.5 rounded-full",
                            template.ready ? "bg-verified" : "bg-ink-soft/60",
                          )}
                        />
                        {t(template.ready ? "app.shelf.ready" : "app.shelf.draft")}
                      </span>
                    </div>
                    {!template.ready && (
                      <Link
                        href={editorHref(template.slug)}
                        className="hidden shrink-0 items-center gap-1.5 rounded-lg bg-brand/10 px-2.5 py-1 text-xs font-semibold text-brand-strong hover:bg-brand/15 md:inline-flex"
                      >
                        <PenSquare className="size-3.5" aria-hidden="true" />
                        {t("app.templates.finishLayout")}
                      </Link>
                    )}
                    <TemplateActions
                      slug={organization.slug}
                      template={{
                        id: template.id,
                        name: template.name,
                        category: template.category,
                        orientation: template.orientation,
                        dual: template.dual,
                        image: template.image,
                        scoreImage: template.scoreImage,
                      }}
                      editorHref={editorHref(template.slug)}
                      issueHref={template.ready ? issueHref(template.id) : null}
                      canDelete={canDelete}
                    />
                  </li>
                ))}
              </ul>
            }
          />
        )}
      </section>
    </>
  );
}
