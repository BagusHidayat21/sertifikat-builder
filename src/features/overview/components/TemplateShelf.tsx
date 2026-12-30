import Image from "next/image";
import Link from "next/link";
import { ArrowRight, LayoutTemplate } from "lucide-react";
import { Panel, panelLinkClass } from "@/components/app/Panel";
import { orgHref } from "@/components/app/nav";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import { cn } from "@/lib/utils";
import type { RecentTemplate } from "../server";
import { templateImageSrc } from "../service";

interface TemplateShelfProps {
  slug: string;
  templates: RecentTemplate[];
  /** The viewer may upload templates (owner or manager). */
  canDesign: boolean;
}

/** The templates worked on last, as small sheets of paper with their layout status. */
export async function TemplateShelf({ slug, templates, canDesign }: TemplateShelfProps) {
  const t = await getT();

  return (
    <Panel
      id="shelf-title"
      title={t("app.shelf.title")}
      className="h-full"
      action={
        templates.length > 0 && (
          <Link href={orgHref(slug, "templates")} className={panelLinkClass}>
            {t("app.shelf.manage")}
            <ArrowRight aria-hidden="true" />
          </Link>
        )
      }
    >
      {templates.length === 0 ? (
        <div className="flex h-full min-h-[12rem] flex-col items-center justify-center rounded-xl border border-dashed border-line px-5 py-7 text-center">
          <LayoutTemplate className="size-6 text-ink-soft" aria-hidden="true" />
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">{t("app.shelf.empty")}</p>
          {canDesign && (
            <Link
              href={orgHref(slug, "templates/new")}
              className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-5" })}
            >
              {t("app.shelf.upload")}
            </Link>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3">
          {templates.map((template) => {
            const src = templateImageSrc(template);
            return (
              <li key={template.id} className="min-w-0">
                <Link
                  href={orgHref(slug, "templates")}
                  className="group flex h-full flex-col rounded-xl border border-line p-2 transition-colors hover:border-brand/50 hover:bg-surface/60"
                >
                  <span className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg bg-surface p-2">
                    {src ? (
                      <Image
                        src={src}
                        alt=""
                        width={0}
                        height={0}
                        sizes="160px"
                        unoptimized
                        className="h-auto max-h-full w-auto max-w-full rounded-[3px] border border-line bg-paper object-contain shadow-[0_4px_12px_-4px_rgb(14_42_71/0.22)] transition-transform duration-200 motion-safe:group-hover:scale-[1.03]"
                      />
                    ) : (
                      <LayoutTemplate className="size-5 text-ink-soft" aria-hidden="true" />
                    )}
                  </span>
                  <span className="mt-2 line-clamp-2 min-h-[2.25rem] px-0.5 text-[0.8125rem] font-medium leading-snug text-ink">
                    {template.name}
                  </span>
                  <span className="mt-auto flex items-center gap-1.5 px-0.5 pt-1 text-xs text-ink-soft">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-1.5 rounded-full",
                        template.ready ? "bg-verified" : "bg-warning",
                      )}
                    />
                    {t(template.ready ? "app.shelf.ready" : "app.shelf.draft")}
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
