import Link from "next/link";
import { CalendarDays, ChevronRight, KeyRound } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { OrgMark } from "@/components/app/OrgMark";
import { Panel, panelLinkClass } from "@/components/app/Panel";
import { orgHref } from "@/components/app/nav";
import { getLanguage, getT } from "@/contexts/language/server";
import type { Organization } from "@/lib/auth/session-types";
import type { AccountProfile } from "../../server";
import { AvatarUploader } from "./AvatarUploader";
import { AccountDetailsForm } from "./AccountDetailsForm";
import { PasswordChangeForm } from "./PasswordChangeForm";
import { SignOutButton } from "./SignOutButton";

interface AccountContentProps {
  profile: AccountProfile;
  organizations: Organization[];
}

/**
 * The account page (/org/[org]/akun, or /akun without an organization): profile and password on
 * the left; the organizations and facts about the account on the right.
 */
export async function AccountContent({ profile, organizations }: AccountContentProps) {
  const [t, language] = await Promise.all([getT(), getLanguage()]);
  const name = profile.fullName || profile.email.split("@")[0];
  const joined = profile.createdAt
    ? new Intl.DateTimeFormat(language === "id" ? "id-ID" : "en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Jakarta",
      }).format(new Date(profile.createdAt))
    : null;
  const viaEmail = profile.provider === "email";

  return (
    <>
      <AppPageHeader title={t("app.account.title")} description={t("app.account.lead")} />

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22.5rem]">
        <div className="min-w-0 space-y-5">
          <Panel
            id="account-profile"
            title={t("app.account.profile.title")}
            description={t("app.account.profile.lead")}
          >
            <div className="mb-5 flex flex-wrap items-center gap-4 rounded-xl bg-surface px-4 py-3.5">
              <AvatarUploader profileId={profile.id} name={name} avatarUrl={profile.avatarUrl}>
                <p className="truncate text-lg font-bold text-ink">{name}</p>
                <p className="truncate text-sm text-ink-soft">
                  {profile.username ? `@${profile.username} · ${profile.email}` : profile.email}
                </p>
              </AvatarUploader>
            </div>
            <AccountDetailsForm
              fullName={profile.fullName}
              username={profile.username ?? ""}
              email={profile.email}
            />
          </Panel>

          <Panel
            id="account-password"
            title={t(viaEmail ? "app.account.password.title" : "app.account.password.titleAdd")}
            description={t(
              viaEmail ? "app.account.password.lead" : "app.account.password.leadProvider",
              { provider: t(`app.account.provider.${profile.provider}`) },
            )}
          >
            <PasswordChangeForm />
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          <Panel
            id="account-orgs"
            title={t("app.org.yours")}
            description={t("app.account.orgs.lead")}
            action={
              <Link href="/dashboard?semua=1" className={panelLinkClass}>
                {t("app.account.orgs.all")}
                <ChevronRight aria-hidden="true" />
              </Link>
            }
            flush
          >
            {organizations.length > 0 ? (
              <ul className="divide-y divide-line border-t border-line">
                {organizations.map((org) => (
                  <li key={org.slug}>
                    <Link
                      href={orgHref(org.slug)}
                      className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface/70"
                    >
                      <OrgMark name={org.name} logoUrl={org.logoUrl} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                        {org.name}
                      </span>
                      <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-xs font-medium text-ink-soft">
                        {t(`app.role.${org.role}`)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 pb-5 text-sm text-ink-soft">{t("app.account.orgs.empty")}</p>
            )}
          </Panel>

          <Panel id="account-info" title={t("app.account.info.title")}>
            <dl className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <dt className="flex items-center gap-2 text-ink-soft">
                  <KeyRound className="size-4 shrink-0" aria-hidden="true" />
                  {t("app.account.info.method")}
                </dt>
                <dd className="min-w-0 font-semibold text-ink">
                  {t(`app.account.provider.${profile.provider}`)}
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <dt className="flex items-center gap-2 text-ink-soft">
                  <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                  {t("app.account.info.joined")}
                </dt>
                <dd className="min-w-0 font-semibold text-ink">{joined ?? "–"}</dd>
              </div>
            </dl>
            <div className="mt-5 border-t border-line pt-4">
              <SignOutButton label={t("app.account.info.signOut")} />
              <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                {t("app.account.info.signOutNote")}
              </p>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
