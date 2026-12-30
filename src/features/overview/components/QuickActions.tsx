import Link from "next/link";
import { ChevronRight, LayoutTemplate, Stamp, Users, UsersRound } from "lucide-react";
import { Panel } from "@/components/app/Panel";
import { orgHref } from "@/components/app/nav";
import { getT } from "@/contexts/language/server";
import { quickActions } from "../content";

const icons = { issue: Stamp, template: LayoutTemplate, recipients: Users, team: UsersRound };

/** Shortcuts to the daily work, once the organization is set up. */
export async function QuickActions({ slug, canDesign }: { slug: string; canDesign: boolean }) {
  const t = await getT();

  return (
    <Panel id="quick-title" title={t("app.quick.title")} flush className="h-full">
      <ul className="flex h-full flex-col divide-y divide-line border-t border-line">
        {quickActions
          .filter((action) => canDesign || !action.designOnly)
          .map((action) => {
            const Icon = icons[action.icon];
            return (
              <li key={action.segment} className="flex flex-1">
                <Link
                  href={orgHref(slug, action.segment)}
                  className="group flex w-full items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-surface/70"
                >
                  <span
                    aria-hidden="true"
                    className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-line bg-paper text-brand-strong transition-colors group-hover:border-brand/40"
                  >
                    <Icon className="size-[1.125rem]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">{t(action.title)}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
                      {t(action.body)}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-ink-soft transition-transform motion-safe:group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
      </ul>
    </Panel>
  );
}
