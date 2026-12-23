import { Globe, Hash, CalendarDays } from "lucide-react";
import { notFound } from "next/navigation";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { Panel } from "@/components/app/Panel";
import { getLanguage, getT } from "@/contexts/language/server";
import type { Organization } from "@/lib/auth/session-types";
import { formatDate } from "@/lib/i18n/format";
import { getUserTimeZone } from "@/lib/i18n/server";
import { getSiteUrl } from "@/lib/utils/site-url";
import { getOrganizationSettings, getTeam } from "../../server";
import { OrganizationSettingsForm } from "./OrganizationSettingsForm";

/** /org/[org]/pengaturan (owner only): the organization's profile and facts about it. */
export async function SettingsContent({ organization }: { organization: Organization }) {
  const [t, language, timeZone] = await Promise.all([getT(), getLanguage(), getUserTimeZone()]);
  const [settings, team] = await Promise.all([
    getOrganizationSettings(organization.id),
    getTeam(organization.id),
  ]);
  if (!settings) notFound();
  const created = formatDate(settings.createdAt, { language, timeZone, month: "long" });
  const facts = [
    {
      icon: Globe,
      label: t("app.settings.address"),
      value: `${getSiteUrl()}/org/${settings.slug}`,
    },
    { icon: Hash, label: t("app.settings.members"), value: String(team.length) },
    { icon: CalendarDays, label: t("app.settings.created"), value: created },
  ];

  return (
    <>
      <AppPageHeader title={t("app.nav.settings")} description={t("app.settings.lead")} />
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22.5rem]">
        <Panel
          id="settings-profile"
          title={t("app.settings.profileTitle")}
          description={t("app.settings.profileLead")}
        >
          <OrganizationSettingsForm
            tenantId={organization.id}
            slug={organization.slug}
            code={settings.code}
            name={settings.name}
            type={settings.type}
            description={settings.description}
            logoUrl={settings.logoUrl}
          />
        </Panel>
        <Panel id="settings-facts" title={t("app.settings.factsTitle")}>
          <dl className="space-y-3.5 text-sm">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label}>
                <dt className="flex items-center gap-2 text-ink-soft">
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </dt>
                <dd className="mt-0.5 break-all font-semibold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-ink-soft">
            {t("app.settings.slugNote")}
          </p>
        </Panel>
      </div>
    </>
  );
}
