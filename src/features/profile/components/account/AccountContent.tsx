import Link from "next/link";
import { CalendarDays, ChevronRight, KeyRound } from "lucide-react";
import { AppPageHeader } from "@/components/app/AppPageHeader";
import { OrgMark } from "@/components/app/OrgMark";
import { Panel, panelLinkClass } from "@/components/app/Panel";
import { orgHref } from "@/components/app/nav";
import { getLanguage, getT } from "@/contexts/language/server";
import type { Organization } from "@/lib/auth/session-types";
import { formatDate } from "@/lib/i18n/format";
import { getUserTimeZone } from "@/lib/i18n/server";
import type { AccountProfile } from "../../server";
import { AvatarUploader } from "./AvatarUploader";
import { AccountDetailsForm } from "./AccountDetailsForm";
import { AccountTabs } from "./AccountTabs";
import { EmailChangeForm } from "./EmailChangeForm";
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
  const [t, language, timeZone] = await Promise.all([getT(), getLanguage(), getUserTimeZone()]);
  const name = profile.fullName || profile.email.split("@")[0];
  const joined = profile.createdAt
    ? formatDate(profile.createdAt, { language, timeZone, month: "long" })
    : null;
  const viaEmail = profile.provider === "email";

  return (
    <>
      <AppPageHeader title={t("app.account.title")} description={t("app.account.lead")} />

      {/* Compact summary header: avatar, info, change photo & sign out in one clean row */}
      <div className="mb-4 flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-paper px-4 py-3.5 sm:px-5 sm:py-4">
        <AvatarUploader profileId={profile.id} name={name} avatarUrl={profile.avatarUrl}>
          <p className="truncate text-base font-bold text-ink sm:text-lg">{name}</p>
          <p className="break-all text-sm text-ink-soft sm:truncate">
            {profile.username ? `@${profile.username} · ${profile.email}` : profile.email}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
            <span className="inline-flex items-center gap-1.5">
              <KeyRound className="size-3.5 shrink-0" aria-hidden="true" />
              {t(`app.account.provider.${profile.provider}`)}
            </span>
            {joined && (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="size-3.5 shrink-0" aria-hidden="true" />
                {t("app.account.info.joined")}: {joined}
              </span>
            )}
          </div>
        </AvatarUploader>
        <div className="w-full shrink-0 border-t border-line pt-3 sm:w-auto sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0 [&>button]:w-full sm:[&>button]:w-auto">
          <SignOutButton label={t("app.account.info.signOut")} />
        </div>
      </div>

      <AccountTabs
        labels={{
          profile: t("app.account.profile.title"),
          security: t("app.account.security.title"),
          orgs: t("app.org.yours"),
        }}
        profile={
          <Panel
            id="account-profile"
            title={t("app.account.profile.title")}
            description={t("app.account.profile.lead")}
          >
            <AccountDetailsForm
              fullName={profile.fullName}
              username={profile.username ?? ""}
            />
          </Panel>
        }
        security={
          <Panel
            id="account-security"
            title={t("app.account.security.title")}
            description={t(
              viaEmail ? "app.account.password.lead" : "app.account.password.leadProvider",
              { provider: t(`app.account.provider.${profile.provider}`) },
            )}
          >
            <div className="space-y-6">
              <div>
                <h3 className="mb-3 text-sm font-semibold text-ink">
                  {t("app.account.email.title")}
                </h3>
                <EmailChangeForm currentEmail={profile.email} />
              </div>

              <div className="border-t border-line pt-6">
                <h3 className="mb-3 text-sm font-semibold text-ink">
                  {t(viaEmail ? "app.account.password.title" : "app.account.password.titleAdd")}
                </h3>
                <PasswordChangeForm />
              </div>
            </div>
          </Panel>
        }
        orgs={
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
        }
      />
    </>
  );
}
