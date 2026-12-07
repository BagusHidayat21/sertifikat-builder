import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, FileImage, LayoutGrid, LayoutTemplate } from "lucide-react";
import { EmptyState } from "@/components/app/EmptyState";
import { Panel, panelLinkClass } from "@/components/app/Panel";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";

/** Cards shown before the "more templates" tile. */
const SHOWN = 7;

/** A template as this section shows it (fields of the library's template card). */
export interface IssueTemplateCard {
  id: string;
  name: string;
  category: string;
  dual: boolean;
  ready: boolean;
  image: string | null;
  certificates: number;
}

interface IssueTemplatesProps {
  slug: string;
  templates: IssueTemplateCard[];
}

/**
 * "Start from a template": every ready template as its real design. A card opens the issue page
 * on the recipients step with that template already chosen.
 */
export async function IssueTemplates({ slug, templates }: IssueTemplatesProps) {
  const t = await getT();
  const ready = templates.filter((template) => template.ready);
  const notReady = templates.length - ready.length;
  const shown = ready.length > SHOWN + 1 ? ready.slice(0, SHOWN) : ready;
  const hidden = ready.length - shown.length;
  const issueWith = (id: string) => `${orgHref(slug, "penerbitan/baru")}?template=${id}` as Route;

  return (
    <Panel
      id="issue-templates"
      title={t("app.issue.templates.title")}
      description={t("app.issue.templates.lead")}
      action={
        <Link href={orgHref(slug, "template")} className={panelLinkClass}>
          {t("app.issue.templates.manage")}
          <ArrowRight aria-hidden="true" />
        </Link>
      }
    >
      {ready.length === 0 ? (
        <div className="-m-5">
          <EmptyState
            icon={LayoutTemplate}
            title={t("app.issue.template.emptyTitle")}
            body={t("app.issue.noTemplate")}
            action={
              <Link
                href={orgHref(slug, templates.length ? "template" : "template/baru")}
                className={buttonStyles({ variant: "secondary", size: "sm" })}
              >
                {t(templates.length ? "app.issue.finishTemplate" : "app.action.newTemplate")}
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {shown.map((template) => (
            <li key={template.id} className="min-w-0">
              <Link
                href={issueWith(template.id)}
                aria-label={t("app.issue.templates.useNamed", { name: template.name })}
                className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-paper transition-[border-color,box-shadow] hover:border-brand hover:shadow-[0_10px_28px_-18px_rgb(14_42_71/0.45)]"
              >
                <span className="relative grid aspect-[3/2] place-items-center bg-surface">
                  {template.image ? (
                    <Image
                      src={template.image}
                      alt=""
                      fill
                      sizes="(min-width: 1536px) 18rem, (min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
                      unoptimized
                      className="object-contain p-4 drop-shadow-[0_6px_14px_rgb(14_42_71/0.18)] transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                  ) : (
                    <FileImage className="size-6 text-ink-soft" aria-hidden="true" />
                  )}
                  {template.dual && (
                    <span className="absolute left-2.5 top-2.5 rounded-full border border-line bg-paper/90 px-2 py-0.5 text-[0.6875rem] font-semibold text-ink-soft backdrop-blur">
                      {t("app.templates.dualBadge")}
                    </span>
                  )}
                </span>
                <span className="flex flex-1 items-center gap-3 border-t border-line px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {template.name}
                    </span>
                    <span className="block truncate text-xs text-ink-soft">
                      {[
                        template.category,
                        template.certificates > 0
                          ? t("app.issue.templates.issued", { count: template.certificates })
                          : t("app.issue.templates.unused"),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="grid size-8 shrink-0 place-items-center rounded-full bg-brand/10 text-brand-strong transition-colors group-hover:bg-brand-strong group-hover:text-brand-on"
                  >
                    <ArrowRight className="size-4" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
          {hidden > 0 && (
            <li className="min-w-0">
              <Link
                href={orgHref(slug, "penerbitan/baru")}
                className="flex h-full min-h-40 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line px-4 py-6 text-center transition-colors hover:border-brand hover:bg-brand/5"
              >
                <LayoutGrid className="size-5 text-brand-strong" aria-hidden="true" />
                <span className="text-sm font-semibold text-ink">
                  {t("app.issue.templates.more", { count: hidden })}
                </span>
                <span className="text-xs text-ink-soft">{t("app.issue.templates.moreBody")}</span>
              </Link>
            </li>
          )}
        </ul>
      )}

      {ready.length > 0 && notReady > 0 && (
        <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-3 text-xs text-ink-soft">
          {t("app.issue.templates.notReady", { count: notReady })}
          <Link
            href={orgHref(slug, "template")}
            className="font-semibold text-brand-strong hover:text-ink"
          >
            {t("app.issue.finishTemplate")}
          </Link>
        </p>
      )}
    </Panel>
  );
}
