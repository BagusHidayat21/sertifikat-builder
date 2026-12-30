"use client";

import { Check, Minus } from "lucide-react";
import { useLanguage } from "@/contexts/language";
import type { TranslationKey } from "@/contexts/language/translations/id";
import type { OrgRole } from "@/lib/auth/session-types";
import { cn } from "@/lib/utils";
import { RoleChip } from "./RoleChip";

const ROLES: readonly OrgRole[] = ["owner", "manager", "staff"];

const MATRIX_ROWS: ReadonlyArray<{
  label: TranslationKey;
  owner: boolean;
  manager: boolean;
  staff: boolean;
}> = [
  { label: "app.team.matrix.issue", owner: true, manager: true, staff: true },
  { label: "app.team.matrix.recipients", owner: true, manager: true, staff: true },
  { label: "app.team.matrix.templates", owner: true, manager: true, staff: false },
  { label: "app.team.matrix.bulkPrint", owner: true, manager: true, staff: false },
  { label: "app.team.matrix.team", owner: true, manager: true, staff: false },
  { label: "app.team.matrix.billing", owner: true, manager: false, staff: false },
  { label: "app.team.matrix.settings", owner: true, manager: false, staff: false },
];

/** Clean 3-role comparison matrix highlighting the viewer's current role column. */
export function TeamRolesTab({ viewerRole }: { viewerRole: OrgRole }) {
  const { t } = useLanguage();

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[540px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line bg-surface/60 text-xs font-semibold text-ink-soft">
            <th scope="col" className="px-5 py-3 font-semibold">
              {t("app.team.matrix.capability")}
            </th>
            {ROLES.map((role) => (
              <th
                key={role}
                scope="col"
                className={cn(
                  "px-4 py-3 text-center font-semibold",
                  role === viewerRole && "bg-brand/[0.06]",
                )}
              >
                <div className="inline-flex flex-col items-center gap-1">
                  <RoleChip role={role} label={t(`app.role.${role}`)} />
                  {role === viewerRole && (
                    <span className="text-[0.625rem] font-semibold text-brand-strong">
                      {t("app.team.you")}
                    </span>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {MATRIX_ROWS.map((row) => (
            <tr key={row.label} className="hover:bg-surface/40">
              <td className="px-5 py-3 font-medium text-ink">{t(row.label)}</td>
              {ROLES.map((role) => {
                const allowed = row[role];
                return (
                  <td
                    key={role}
                    className={cn(
                      "px-4 py-3 text-center",
                      role === viewerRole && "bg-brand/[0.04]",
                    )}
                  >
                    {allowed ? (
                      <Check
                        className="mx-auto size-4 text-verified"
                        aria-label={t("app.helpCenter.yes")}
                      />
                    ) : (
                      <Minus
                        className="mx-auto size-4 text-ink-soft/45"
                        aria-label={t("app.helpCenter.no")}
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
