import type { Route } from "next";
import { ArrowUpRight, Construction } from "lucide-react";
import type { TranslationKey } from "@/contexts/language/translations/id";
import { buttonStyles } from "@/components/site/button-styles";
import { getT } from "@/contexts/language/server";
import type { Organization } from "@/lib/auth/session-types";
import { AppPageHeader } from "./AppPageHeader";

interface MovingSection {
  title: TranslationKey;
  legacy: Route;
}

/** TEMPORARY (R5): sections still served by the old dashboard, keyed by URL segment. */
export const movingSections: Record<string, MovingSection> = {
  penerbitan: { title: "app.nav.batches", legacy: "/certificates" },
  sertifikat: { title: "app.nav.certificates", legacy: "/certificates" },
  template: { title: "app.nav.templates", legacy: "/templates" },
  penerima: { title: "app.nav.recipients", legacy: "/data" },
  tim: { title: "app.nav.team", legacy: "/tenants" },
  pengaturan: { title: "app.nav.settings", legacy: "/tenants" },
};

/** "This part is moving to the new dashboard": a plain link to the old page meanwhile. */
export async function SectionMoving({
  section,
}: {
  organization: Organization;
  section: MovingSection;
}) {
  const t = await getT();
  return (
    <>
      <AppPageHeader title={t(section.title)} />
      <div className="flex flex-col items-center rounded-2xl border border-line bg-paper px-6 py-12 text-center sm:py-14">
        <span
          aria-hidden="true"
          className="grid size-12 place-items-center rounded-2xl bg-brand/10 text-brand-strong"
        >
          <Construction className="size-6" />
        </span>
        <h2 className="mt-4 text-lg font-semibold text-ink">{t("app.moving.title")}</h2>
        <p className="mt-2 max-w-[46ch] text-[0.9375rem] leading-relaxed text-ink-soft">
          {t("app.moving.body")}
        </p>
        {/* A plain <a>: the old dashboard has its own root layout, so this is a full page load. */}
        <a href={section.legacy} className={buttonStyles({ size: "sm", className: "mt-6" })}>
          {t("app.moving.open")}
          <ArrowUpRight aria-hidden="true" />
        </a>
      </div>
    </>
  );
}
