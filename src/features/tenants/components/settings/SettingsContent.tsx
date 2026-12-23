import { CalendarDays, Globe, Hash, Users } from "lucide-react";
import { notFound } from "next/navigation";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { getLanguage, getT } from "@/contexts/language/server";
import type { Organization } from "@/lib/auth/session-types";
import { formatDate } from "@/lib/i18n/format";
import { getUserTimeZone } from "@/lib/i18n/server";
import { getOrganizationSettings, getTeam } from "../../server";
import { OrganizationSettingsForm } from "./OrganizationSettingsForm";

/** /org/[org]/settings (owner only): modern sectioned organization settings & summary strip. */
export async function SettingsContent({ organization }: { organization: Organization }) {
  const [t, language, timeZone] = await Promise.all([getT(), getLanguage(), getUserTimeZone()]);
  const [settings, team] = await Promise.all([
    getOrganizationSettings(organization.id),
    getTeam(organization.id),
  ]);
  if (!settings) notFound();
  const created = formatDate(settings.createdAt, { language, timeZone, month: "short" });
  const facts = [
    {
      icon: Hash,
      label: t("app.settings.code"),
      value: settings.code,
      mono: true,
    },
    {
      icon: Globe,
      label: t("app.settings.address"),
      value: `/org/${settings.slug}`,
      mono: true,
    },
    {
      icon: Users,
      label: t("app.settings.members"),
      value: String(team.length),
      mono: false,
    },
    {
      icon: CalendarDays,
      label: t("app.settings.created"),
      value: created,
      mono: false,
    },
  ];

  return (
    <>
      <AppPageHeader title={t("app.nav.settings")} description={t("app.settings.lead")} />
      <div className="grid w-full grid-cols-1 items-start gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section
          aria-labelledby="settings-profile"
          className="min-w-0 overflow-hidden rounded-2xl border border-line bg-paper"
        >
          <div className="border-b border-line px-4 py-3.5 sm:px-5">
            <h2 id="settings-profile" className="text-[0.9375rem] font-semibold text-ink">
              {t("app.settings.profileTitle")}
            </h2>
            <p className="mt-0.5 text-sm text-ink-soft">{t("app.settings.profileLead")}</p>
          </div>
          <OrganizationSettingsForm
            tenantId={organization.id}
            slug={organization.slug}
            code={settings.code}
            name={settings.name}
            type={settings.type}
            description={settings.description}
            logoUrl={settings.logoUrl}
          />
        </section>

        <aside
          aria-labelledby="settings-facts"
          className="min-w-0 overflow-hidden rounded-2xl border border-line bg-paper"
        >
          <div className="border-b border-line px-4 py-3.5">
            <h2 id="settings-facts" className="text-[0.9375rem] font-semibold text-ink">
              {t("app.settings.factsTitle")}
            </h2>
          </div>
          <dl className="divide-y divide-line text-sm">
            {facts.map(({ icon: Icon, label, value, mono }) => (
              <div key={label} className="min-w-0 px-4 py-3">
                <dt className="flex items-center gap-2 text-xs font-medium text-ink-soft">
                  <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </dt>
                <dd
                  title={value}
                  className={
                    mono
                      ? "mt-1 truncate font-mono text-[0.8125rem] font-semibold text-ink"
                      : "mt-1 truncate font-semibold tabular-nums text-ink"
                  }
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="border-t border-line bg-surface/40 px-4 py-3 text-xs leading-relaxed text-ink-soft">
            {t("app.settings.slugNote")}
          </p>
        </aside>
      </div>
    </>
  );
}
